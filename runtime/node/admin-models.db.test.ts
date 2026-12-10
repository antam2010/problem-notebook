// 관리자 API(SPEC-ASSIST-004). 로그인은 진짜 세션을 쓰고 쿠키만 가짜로 넣으며, LiteLLM은 전역 fetch를 바꿔 흉내 낸다.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "../../db/postgres";
import { assistantModels, users } from "../../db/postgres/schema";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import * as sites from "../sites/admin-models";
import { DELETE, GET, PUT } from "./admin-models";
import { createSession } from "./auth";
import { GET as settings } from "./prompts";

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }) }));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => task() }));

const root = fileURLToPath(new URL("../../", import.meta.url));
const server = { url: "http://litellm.test:4000", key: "test-litellm-key" };
// 응답 어디에도 나오면 안 되는 값이다.
const passwordHash = "test-password-hash-9f3c1d7a";
const adminPath = "http://localhost/api/admin/models";

type Account = { id: string; email: string; configured: boolean; allowed: string[]; selected: string | null; model: string | null };
type Listing = { accounts: Account[]; candidates: string[] | null };
type Saved = { account: Account; warnings: string[] };

function send(method: "PUT" | "DELETE", body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) {
  const handler = method === "PUT" ? PUT : DELETE;
  return handler(new Request(adminPath, { method, headers, body: JSON.stringify(body) }));
}

const save = (userId: string, models: unknown) => send("PUT", { userId, models });
const reset = (userId: string) => send("DELETE", { userId });
const listing = async () => (await (await GET()).json()) as Listing;
const saved = async (response: Response) => (await response.json()) as Saved;

const modelList = (...ids: string[]) => () => Response.json({ object: "list", data: ids.map((id) => ({ id, object: "model" })) });

// 받은 주소와 요청 설정을 남기고 정해 둔 응답이나 오류를 돌려주는 가짜 LiteLLM이다.
function fakeLiteLLM(answer: () => Response = modelList("auto", "strong", "other")) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return answer();
  });
  return calls;
}

async function account(label: string) {
  const id = newOwner("admin-" + label);
  const email = `${id}@example.test`;
  await getDb().insert(users).values({ id, email, passwordHash, createdAt: Date.now() });
  return { id, email, token: await createSession(id) };
}

const configure = (owner: string, allowed: string[], selected: string | null = null) =>
  getDb().insert(assistantModels).values({ owner, allowed, selected });

const rowOf = async (owner: string) => (await getDb().select({ allowed: assistantModels.allowed, selected: assistantModels.selected })
  .from(assistantModels).where(eq(assistantModels.owner, owner)))[0];

// DB 시험 파일이 함께 돌아 다른 파일이 행을 바꾸므로, 표 전체 대신 이 시험이 만든 계정의 행만 비교한다.
const rowsOf = (...owners: string[]) => Promise.all(owners.map(rowOf));

describe.skipIf(!hasDatabase)("계정 AI 모델 관리자 API (PostgreSQL)", () => {
  let admin: Awaited<ReturnType<typeof account>>;
  let user: Awaited<ReturnType<typeof account>>;
  let bare: Awaited<ReturnType<typeof account>>;

  beforeEach(async () => {
    admin = await account("m");
    user = await account("u");
    bare = await account("b");
    jar.token = admin.token;
    process.env.ADMIN_EMAILS = admin.email;
    process.env.LITELLM_BASE_URL = server.url;
    process.env.LITELLM_API_KEY = server.key;
    process.env.LITELLM_MODEL = "auto";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const name of ["ADMIN_EMAILS", "LITELLM_BASE_URL", "LITELLM_API_KEY", "LITELLM_MODEL"]) delete process.env[name];
  });

  afterAll(closeDatabase);

  describe("권한", () => {
    const calls = () => [() => GET(), () => save(bare.id, ["auto"]), () => reset(user.id)];

    beforeEach(async () => {
      await configure(user.id, ["auto", "strong"], "strong");
    });

    async function expectRefused(status: number) {
      const sent = fakeLiteLLM();
      const before = await rowsOf(admin.id, user.id, bare.id);

      for (const call of calls()) {
        const response = await call();
        expect(response.status).toBe(status);
        const text = await response.text();
        for (const email of [admin.email, user.email, bare.email]) expect(text).not.toContain(email);
      }

      expect(await rowsOf(admin.id, user.id, bare.id)).toEqual(before);
      expect(sent).toHaveLength(0);
    }

    it("로그인하지 않거나 세션이 없는 쿠키면 읽기·저장·되돌리기가 모두 401이다", async () => {
      for (const token of [undefined, "wrong-token"]) {
        jar.token = token;
        await expectRefused(401);
      }
    });

    it("관리자가 아닌 계정은 모두 403이고 DB를 바꾸거나 LiteLLM을 부르지 않는다", async () => {
      jar.token = user.token;

      await expectRefused(403);
      expect(await (await GET()).json()).toEqual({ error: "관리자만 쓸 수 있어요." });
    });

    it.each([undefined, "", " , "])("ADMIN_EMAILS가 %j이면 관리자였던 계정도 모두 403이다", async (value) => {
      if (value === undefined) delete process.env.ADMIN_EMAILS;
      else process.env.ADMIN_EMAILS = value;

      await expectRefused(403);
    });

    it("본문·머리글·쿼리에 담긴 관리자 신원은 믿지 않는다", async () => {
      jar.token = user.token;
      const sent = fakeLiteLLM();
      const before = await rowsOf(user.id, bare.id);
      const forged = { "content-type": "application/json", "x-user-email": admin.email };

      const written = await send("PUT", { admin: true, email: admin.email, userId: bare.id, models: ["auto"] }, forged);
      const removed = await send("DELETE", { admin: true, email: admin.email, userId: user.id }, forged);
      // 읽기 처리기는 요청을 받지 않는다. 라우터가 요청을 넘겨도 쓰지 않는지 보려고 형을 바꿔 넘긴다.
      const read = await (GET as (request: Request) => Promise<Response>)(
        new Request(`${adminPath}?email=${encodeURIComponent(admin.email)}&admin=true`, { headers: forged }),
      );

      expect([written.status, removed.status, read.status]).toEqual([403, 403, 403]);
      expect(await rowsOf(user.id, bare.id)).toEqual(before);
      expect(sent).toHaveLength(0);
    });

    it("JSON이 아닌 저장과 되돌리기는 400이고 DB는 그대로다", async () => {
      fakeLiteLLM();
      const plain = { "content-type": "text/plain" };

      const written = await send("PUT", { userId: user.id, models: ["other"] }, plain);
      const removed = await send("DELETE", { userId: user.id }, plain);

      expect([written.status, removed.status]).toEqual([400, 400]);
      expect(await rowOf(user.id)).toEqual({ allowed: ["auto", "strong"], selected: "strong" });
    });
  });

  describe("계정 목록 읽기", () => {
    it("모든 계정의 설정과 지금 쓰일 모델, 모델 후보를 돌려주고 비밀값은 담지 않는다", async () => {
      const dirty = await account("d");
      await configure(user.id, ["auto", "strong"], "strong");
      await configure(dirty.id, ["auto", "bad name"]);
      const sent = fakeLiteLLM();

      const response = await GET();
      const text = await response.text();
      const { accounts, candidates } = JSON.parse(text) as Listing;
      const of = (id: string) => accounts.find((item) => item.id === id);

      expect(response.status).toBe(200);
      expect(of(user.id)).toEqual({ id: user.id, email: user.email, configured: true, allowed: ["auto", "strong"], selected: "strong", model: "strong" });
      expect(of(bare.id)).toEqual({ id: bare.id, email: bare.email, configured: false, allowed: [], selected: null, model: "auto" });
      expect(of(dirty.id)?.allowed).toEqual(["auto"]);
      expect(of(admin.id)?.email).toBe(admin.email);
      expect(candidates).toEqual(["auto", "strong", "other"]);
      expect(sent.map((call) => call.url)).toEqual([`${server.url}/v1/models`]);
      expect(new Headers(sent[0].init?.headers).get("Authorization")).toBe("Bearer " + server.key);
      for (const hidden of ["bad name", server.key, server.url, "litellm.test", passwordHash]) expect(text).not.toContain(hidden);

      delete process.env.LITELLM_MODEL;
      const off = await listing();
      const offOf = (id: string) => off.accounts.find((item) => item.id === id);
      expect(off.accounts.map((item) => item.model).filter((model) => model !== null)).toEqual([]);
      expect(offOf(user.id)?.allowed).toEqual(["auto", "strong"]);
      expect(offOf(bare.id)?.allowed).toEqual([]);
    });

    it("손으로 쓴 SQL의 NULL 원소와 다차원 배열은 모델 이름이 되지 않는다", async () => {
      fakeLiteLLM();
      await getDb().execute(sql`insert into assistant_models (owner, allowed) values (${user.id}, array[null, 'strong']::text[])`);
      await getDb().execute(sql`insert into assistant_models (owner, allowed) values (${bare.id}, array[array['auto']]::text[])`);

      const { accounts } = await listing();

      expect(accounts.find((item) => item.id === user.id)).toMatchObject({ allowed: ["strong"], model: "strong" });
      expect(accounts.find((item) => item.id === bare.id)).toMatchObject({ configured: true, allowed: [], model: null });
    });
  });

  describe("LiteLLM 모델 목록을 읽지 못할 때", () => {
    const failures: { name: string; answer?: () => Response; url?: string }[] = [
      { name: "연결 실패", answer: () => { throw new TypeError("fetch failed: connect ECONNREFUSED litellm.test:4000"); } },
      { name: "시간 초과", answer: () => { throw new DOMException("The operation timed out litellm.test", "TimeoutError"); } },
      { name: "HTTP 500", answer: () => new Response("internal litellm.test failure", { status: 500 }) },
      { name: "형식이 다른 응답", answer: () => Response.json({ models: [] }) },
      { name: "LITELLM_BASE_URL 없음", url: "" },
    ];

    it.each(failures)("$name: 목록은 그대로 주고 후보는 없으며, 저장과 되돌리기를 막지 않는다", async ({ answer, url }) => {
      await configure(user.id, ["auto", "strong"]);
      if (url !== undefined) delete process.env.LITELLM_BASE_URL;
      const sent = fakeLiteLLM(answer);

      const response = await GET();
      const text = await response.text();
      const { accounts, candidates } = JSON.parse(text) as Listing;

      expect(response.status).toBe(200);
      expect(candidates).toBeNull();
      expect(accounts.find((item) => item.id === user.id)).toMatchObject({ allowed: ["auto", "strong"], configured: true });
      expect(text).not.toContain("litellm.test");
      if (url === undefined) {
        expect(sent[0].init?.signal).toBeInstanceOf(AbortSignal);
      } else {
        expect(sent).toHaveLength(0);
        expect(accounts.every((item) => item.model === null)).toBe(true);
      }

      const written = await save(user.id, ["strong", "other"]);
      const { account: changed, warnings } = await saved(written);
      expect(written.status).toBe(200);
      expect(changed.allowed).toEqual(["strong", "other"]);
      if (url === undefined) {
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toContain("확인하지 못했어요");
      } else {
        expect(warnings).toEqual([]);
        expect(sent).toHaveLength(0);
      }
      expect(await rowOf(user.id)).toEqual({ allowed: ["strong", "other"], selected: null });

      expect((await reset(user.id)).status).toBe(200);
      expect(await rowOf(user.id)).toBeUndefined();
    });
  });

  describe("허용 모델 저장", () => {
    // 웹에서 저장한 행을 관리자 스크립트의 보기 명령이 같은 값으로 읽는지 실제 스크립트로 확인한다.
    function show(email: string) {
      const env = { ...process.env };
      for (const name of Object.keys(env)) if (name.startsWith("PG") || name.startsWith("LITELLM_")) delete env[name];
      const result = spawnSync(process.execPath, ["scripts/set-user-models.mjs", email], {
        cwd: root, env: { ...env, LITELLM_MODEL: "auto" }, encoding: "utf8", timeout: 30_000, killSignal: "SIGKILL",
      });
      expect(result.status, result.stderr).toBe(0);
      return result.stdout;
    }

    async function expectStored(target: { id: string; email: string }, allowed: string[], selected: string | null, model: string) {
      expect(await rowOf(target.id)).toEqual({ allowed, selected });
      const output = show(target.email);
      expect(output).toContain(`허용 모델: ${allowed.join(",")}\n`);
      expect(output).toContain(`지금 쓰일 모델: ${model}`);
    }

    beforeEach(async () => {
      fakeLiteLLM();
      await configure(user.id, ["auto", "strong"], "strong");
    });

    it("설정이 없던 계정에 첫 항목을 기본 모델로 저장하고, 그 계정의 설정 응답에도 보인다", { timeout: 40_000 }, async () => {
      const response = await save(bare.id, ["strong", "auto"]);
      const { account: changed, warnings } = await saved(response);

      expect(response.status).toBe(200);
      expect(changed).toEqual({ id: bare.id, email: bare.email, configured: true, allowed: ["strong", "auto"], selected: null, model: "strong" });
      expect(warnings).toEqual([]);
      await expectStored(bare, ["strong", "auto"], null, "strong");
      jar.token = bare.token;
      expect(((await (await settings()).json()) as { models: object }).models).toEqual({ choices: ["strong", "auto"], selected: "strong" });
    });

    it("사용자가 고른 모델이 새 목록에 있으면 두고, 없으면 지운다", { timeout: 40_000 }, async () => {
      const kept = await saved(await save(user.id, ["other", "strong"]));
      expect(kept).toMatchObject({ account: { selected: "strong", model: "strong" }, warnings: [] });
      await expectStored(user, ["other", "strong"], "strong", "strong");

      const cleared = await saved(await save(user.id, ["auto", "other"]));
      expect(cleared).toMatchObject({ account: { selected: null, model: "auto" }, warnings: [] });
      await expectStored(user, ["auto", "other"], null, "auto");
    });

    it("LiteLLM 목록에 없는 이름도 저장하고 이름마다 경고한다", { timeout: 40_000 }, async () => {
      const response = await save(user.id, ["auto", "ghost"]);
      const { account: changed, warnings } = await saved(response);

      expect(response.status).toBe(200);
      expect(changed.allowed).toEqual(["auto", "ghost"]);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("ghost");
      await expectStored(user, ["auto", "ghost"], null, "auto");
    });
  });

  describe("잘못된 저장", () => {
    beforeEach(async () => {
      fakeLiteLLM();
      await configure(user.id, ["auto"]);
    });

    it.each([
      { name: "빈 목록", models: [], message: "모델" },
      { name: "공백과 빈 글뿐", models: [" ", ""], message: "모델" },
      { name: "21개", models: Array.from({ length: 21 }, (_, index) => "model-" + index), message: "20개" },
      { name: "공백이 든 이름", models: ["bad name"], message: "bad name" },
      { name: "기호로 시작", models: ["-x"], message: "-x" },
      { name: "항목 하나에 쉼표", models: ["auto,strong"], message: "auto,strong" },
      { name: "배열이 아닌 값", models: "auto", message: "모델" },
      { name: "글이 아닌 항목", models: [1], message: "모델" },
    ])("$name: 400이고 행은 그대로다", async ({ models, message }) => {
      const response = await save(user.id, models);

      expect(response.status).toBe(400);
      expect(((await response.json()) as { error: string }).error).toContain(message);
      expect(await rowOf(user.id)).toEqual({ allowed: ["auto"], selected: null });
    });

    it("없는 계정은 404이고 행을 만들지 않는다", async () => {
      const ghost = newOwner("admin-ghost");

      expect((await save(ghost, ["auto"])).status).toBe(404);
      expect((await reset(ghost)).status).toBe(404);
      expect(await rowOf(ghost)).toBeUndefined();
      expect(await rowOf(user.id)).toEqual({ allowed: ["auto"], selected: null });
    });

    it("계정 id가 없거나 글이 아니면 400이다", async () => {
      expect((await send("PUT", { models: ["auto"] })).status).toBe(400);
      expect((await send("DELETE", {})).status).toBe(400);
      expect((await send("PUT", { userId: 1, models: ["auto"] })).status).toBe(400);
    });

    it("앞뒤 공백과 중복은 버리고 저장한다", async () => {
      expect((await save(user.id, [" strong ", "strong", "auto"])).status).toBe(200);
      expect(await rowOf(user.id)).toEqual({ allowed: ["strong", "auto"], selected: null });
    });

    it("20개까지는 저장한다", async () => {
      const names = Array.from({ length: 20 }, (_, index) => "model-" + index);

      expect((await save(user.id, [...names, names[0]])).status).toBe(200);
      expect((await rowOf(user.id))?.allowed).toEqual(names);
    });
  });

  describe("기본 모델로 되돌리기", () => {
    it("그 계정의 설정만 지우고, 설정이 없는 계정도 행을 만들지 않고 성공한다", async () => {
      const sent = fakeLiteLLM();
      await configure(user.id, ["strong"], "strong");
      await configure(admin.id, ["strong"]);

      const removed = await reset(user.id);
      const untouched = await reset(bare.id);

      expect([removed.status, untouched.status]).toEqual([200, 200]);
      expect(await removed.json()).toEqual({ account: { id: user.id, email: user.email, configured: false, allowed: [], selected: null, model: "auto" } });
      expect(await rowsOf(user.id, bare.id, admin.id)).toEqual([undefined, undefined, { allowed: ["strong"], selected: null }]);
      expect(sent).toHaveLength(0);
    });
  });
});

describe("Sites의 관리자 API", () => {
  it("읽기·저장·되돌리기가 모두 404다", async () => {
    for (const handler of [sites.GET, sites.PUT, sites.DELETE]) expect((await handler()).status).toBe(404);
  });
});
