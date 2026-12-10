import { execFile, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, emptyProposal, previewProposal, readEditableProposal, requestLabels, type Draft } from "../../app/assistant-model";
import { promptLimit } from "../../app/assistant-modules";
import { getConnection, getDb } from "../../db/postgres";
import { assistantModels, users } from "../../db/postgres/schema";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { GET as assistantGet, POST as assistantPost } from "./assistant";
import { createSession } from "./auth";
import { GET, PATCH } from "./prompts";

// 계정별 AI 모델(SPEC-ASSIST-003)의 설정 API, 생성 요청, 관리자 스크립트를 PostgreSQL 18에서 확인한다.
// 관리자 설정 행은 시험이 직접 넣거나 실제 스크립트를 실행해 만든다.
// 로그인은 진짜 세션을 쓰고 쿠키만 가짜로 넣는다. LiteLLM은 전역 fetch를 대신하는 대역이다.
const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }) }));
// after()는 요청 밖에서 쓸 수 없어, 초안 만들기를 바로 실행한다.
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => task() }));

const litellmKey = "test-litellm-key";
const source = "세포 단원 메모";
const photo = "data:image/png;base64,iVBORw0KGgo=";
const refused = { error: "고를 수 없는 모델이에요." };
const failureMessage = "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.";
// 정리하기에 대한 가짜 모델의 답이다. 강의 칸은 비워 서버가 원문으로 채우게 한다.
const answer = { reply: "정리했어요", proposal: { lecture: { title: "", description: "", body: "" }, problems: [], exam: null, terms: [] } };

function aiMode(model = "auto") {
  process.env.LITELLM_BASE_URL = "http://model.test";
  process.env.LITELLM_API_KEY = litellmKey;
  process.env.LITELLM_MODEL = model;
}

// 받은 주소와 요청 본문을 남기고 정해 둔 상태로 답하는 가짜 LiteLLM이다.
function fakeLiteLLM(status = 200) {
  const calls: { url: string; body: { model: string } }[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }, { status });
  });
  return { calls, models: () => calls.map((call) => call.body.model) };
}

// 새 계정과 로그인 세션을 만든다. setting이 있으면 관리자 설정 행도 직접 넣는다.
async function account(setting?: { allowed: string[]; selected?: string }) {
  const id = newOwner("models");
  const email = `${id}@example.test`;
  await getDb().insert(users).values({ id, email, passwordHash: "unused", createdAt: Date.now() });
  if (setting) await getDb().insert(assistantModels).values({ owner: id, ...setting });
  return { id, email, token: await createSession(id) };
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const scriptPath = "scripts/set-user-models.mjs";
const execute = promisify(execFile);

// 스크립트의 자식 환경. 시험 DB를 쓰고, LITELLM_*는 extra로 넘긴 것만 넣는다.
function childEnv(extra: Record<string, string>) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith("LITELLM_")) delete env[name];
  return Object.assign(env, { DATABASE_URL: process.env.TEST_DATABASE_URL }, extra);
}

// 실제 관리자 스크립트를 실행한다. 출력은 표준 출력과 표준 오류를 합친 것이다.
function script(args: string[], extra: Record<string, string> = {}) {
  const run = spawnSync(process.execPath, [scriptPath, ...args], { cwd: root, env: childEnv(extra), encoding: "utf8", timeout: 30_000 });
  return { status: run.status, output: run.stdout + run.stderr };
}

// 스크립트를 멈추지 않고 시작한다. 시험이 그동안 잠금을 풀거나 요청을 보낼 때 쓴다. 종료 코드가 0이 아니면 실패한다.
const startScript = (args: string[]) => execute(process.execPath, [scriptPath, ...args], { cwd: root, env: childEnv({}), timeout: 30_000 });

// 다른 연결이 계정의 설정 행을 잠근 동안 steps를 차례로 시작하고, 시작한 것마다 그 행을 기다리는지 확인한 뒤 잠금을 푼다.
// 먼저 기다린 쪽이 먼저 잠금을 받는다.
async function whileRowLocked(owner: string, steps: (() => void)[]) {
  const url = process.env.TEST_DATABASE_URL as string;
  const holder = postgres(url, { max: 1 });
  const watcher = postgres(url, { max: 1 });
  const waiting = async () => (await watcher`select count(*)::int as count from pg_stat_activity
    where datname = current_database() and wait_event_type = 'Lock' and query ilike '%assistant_models%'`)[0].count as number;
  try {
    await holder.begin(async (tx) => {
      await tx`select 1 from assistant_models where owner = ${owner} for update`;
      for (const [index, step] of steps.entries()) {
        step();
        await vi.waitFor(async () => expect(await waiting()).toBe(index + 1), { timeout: 10_000, interval: 50 });
      }
    });
  } finally {
    await holder.end();
    await watcher.end();
  }
}

const rowOf = async (owner: string) => (await getDb().select().from(assistantModels).where(eq(assistantModels.owner, owner)))[0];

function jsonRequest(url: string, method: string, body: object) {
  return new Request(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

const patch = (body: object) => PATCH(jsonRequest("http://localhost/api/prompts", "PATCH", body));
const choose = (model: unknown, extra: object = {}) => patch({ model, ...extra });
const assistantRead = (query = "") => assistantGet(new Request("http://localhost/api/assistant" + query));

async function modelsOf(response: Response) {
  expect(response.status).toBe(200);
  return ((await response.json()) as { models: unknown }).models;
}

async function expectRefused(response: Response) {
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual(refused);
}

// 새 대화에서 정리하기를 보낸다. after()가 바로 실행돼 응답의 초안은 작업이 끝난 상태다.
async function organize(extra: object = {}) {
  const { id, proposal } = emptyDraft(crypto.randomUUID());
  const response = await assistantPost(jsonRequest("http://localhost/api/assistant", "POST",
    { action: "send", id, revision: 0, source, image: null, proposal, kind: "organize", ...extra }));
  expect(response.status).toBe(200);
  return ((await response.json()) as { draft: Draft }).draft;
}

function expectDone(draft: Draft) {
  expect(draft.job).toBeNull();
  expect(draft.messages.at(-1)).toEqual({ role: "assistant", content: answer.reply });
}

// 실패한 작업은 지금의 실패 안내로 끝나고, 초안은 작업 전 그대로다(기본 정리 모드 결과로 바뀌지 않는다).
function expectFailed(draft: Draft, image: string | null = null) {
  expect(draft.job).toMatchObject({ state: "failed", error: failureMessage });
  expect(draft).toMatchObject({ source, image, proposal: emptyProposal });
  expect(draft.messages).toEqual([{ role: "user", content: requestLabels.organize }]);
}

describe.skipIf(!hasDatabase)("계정별 AI 모델 (PostgreSQL)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const name of ["LITELLM_BASE_URL", "LITELLM_API_KEY", "LITELLM_MODEL", "LITELLM_VISION_MODEL"]) delete process.env[name];
  });

  afterAll(closeDatabase);

  describe("설정 API", () => {
    it("AC-001: 두 모델을 받은 계정은 목록 순서대로 보고, 고른 모델이 저장되어 생성 요청에 쓰인다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto", "strong"] });
      jar.token = mine.token;
      const litellm = fakeLiteLLM();

      const first = await GET();
      const text = await first.clone().text();
      expect(await modelsOf(first)).toEqual({ choices: ["auto", "strong"], selected: "auto" });
      expect(text).not.toContain(litellmKey);
      expect(text).not.toContain("model.test");

      expect(await modelsOf(await choose("strong"))).toEqual({ choices: ["auto", "strong"], selected: "strong" });
      expect(await modelsOf(await GET())).toEqual({ choices: ["auto", "strong"], selected: "strong" });
      expect(await rowOf(mine.id)).toMatchObject({ allowed: ["auto", "strong"], selected: "strong" });

      expectDone(await organize());
      expect(litellm.models()).toEqual(["strong"]);
    });

    it("AC-003: 설정이 없는 계정은 기본 모델을 보고 쓰며, LITELLM_MODEL이 바뀌면 다음 작업부터 따라간다", async () => {
      aiMode();
      const mine = await account();
      jar.token = mine.token;
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: ["auto"], selected: "auto" });
      expectDone(await organize());
      process.env.LITELLM_MODEL = "auto2";
      expectDone(await organize());

      expect(litellm.models()).toEqual(["auto", "auto2"]);
      expect(await rowOf(mine.id)).toBeUndefined();
    });

    it("AC-004: 모델 하나만 받은 계정은 그 모델만 보고 그 모델로 만든다", async () => {
      aiMode();
      jar.token = (await account({ allowed: ["strong"] })).token;
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: ["strong"], selected: "strong" });
      expectDone(await organize());
      expect(litellm.models()).toEqual(["strong"]);
    });

    it("AC-007: 허용 밖 모델과 설정 없는 계정의 저장은 400, 남의 계정은 그대로, 로그인 없이는 401, 도우미 본문의 model은 쓰지 않는다", async () => {
      aiMode();
      const a = await account({ allowed: ["auto", "strong"] });
      const b = await account();
      const litellm = fakeLiteLLM();

      jar.token = a.token;
      await expectRefused(await choose("evil"));
      expect(await rowOf(a.id)).toMatchObject({ allowed: ["auto", "strong"], selected: null });

      expect((await choose("strong", { owner: b.id })).status).toBe(200);
      expect(await rowOf(a.id)).toMatchObject({ selected: "strong" });
      expect(await rowOf(b.id)).toBeUndefined();

      jar.token = b.token;
      await expectRefused(await choose("auto"));
      expect(await rowOf(b.id)).toBeUndefined();

      jar.token = undefined;
      expect((await GET()).status).toBe(401);
      expect((await choose("auto")).status).toBe(401);

      jar.token = a.token;
      expectDone(await organize({ model: "evil" }));
      expect(litellm.models()).toEqual(["strong"]);
      expect(JSON.stringify(litellm.calls)).not.toContain("evil");
    });

    it("이름 규칙에 맞지 않는 모델 저장은 설정 표를 바꾸려 하지 않고 같은 400이다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto"] });
      jar.token = mine.token;
      const update = vi.spyOn(getDb(), "update");

      for (const model of ["bad name", "-x", "", "a".repeat(129), 5, null]) await expectRefused(await choose(model));

      expect(update).not.toHaveBeenCalled();
      expect(await rowOf(mine.id)).toMatchObject({ selected: null });
    });

    it("지시문 저장은 model 칸이 섞여도 지시문만 바꾸고, 응답에는 models도 담긴다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });
      jar.token = mine.token;

      const response = await patch({ moduleId: "term", prompt: "내 지시", model: "auto" });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ prompts: { term: "내 지시" }, models: { choices: ["auto", "strong"], selected: "strong" } });
      expect(await rowOf(mine.id)).toMatchObject({ selected: "strong" });
    });

    it("model 칸이 없는 틀린 저장 요청은 지금처럼 지시문 안내로 거절한다", async () => {
      jar.token = (await account()).token;

      const response = await patch({ moduleId: "term" });

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: `지시문을 1~${promptLimit}자로 입력해 주세요.` });
    });
  });

  describe("생성과 상태 확인의 모델", () => {
    it("AC-005: 고른 모델이 목록에 없으면 목록의 첫 항목으로 만들고, 그 이름은 LiteLLM에 가지 않는다", async () => {
      aiMode("base");
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });
      await getDb().update(assistantModels).set({ selected: "gone" }).where(eq(assistantModels.owner, mine.id));
      jar.token = mine.token;
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: ["auto", "strong"], selected: "auto" });
      expectDone(await organize());
      expect(litellm.models()).toEqual(["auto"]);
      expect(JSON.stringify(litellm.calls)).not.toContain("gone");
    });

    it("AC-010: 사진이 있는 작업은 고른 모델과 관계없이 공용 사진 모델로 만든다", async () => {
      aiMode();
      process.env.LITELLM_VISION_MODEL = "eye";
      jar.token = (await account({ allowed: ["auto", "strong"], selected: "strong" })).token;
      const litellm = fakeLiteLLM();

      expectDone(await organize({ image: photo }));
      expect(litellm.models()).toEqual(["eye"]);
    });

    it("사진 모델이 없으면 사진 작업도 계정의 모델로 만들고 사진은 보내지 않는다", async () => {
      aiMode();
      jar.token = (await account({ allowed: ["strong"] })).token;
      const litellm = fakeLiteLLM();

      expectDone(await organize({ image: photo }));
      expect(litellm.models()).toEqual(["strong"]);
      expect(JSON.stringify(litellm.calls)).not.toContain("image_url");
    });

    it.each(["LITELLM_MODEL", "LITELLM_BASE_URL"])("AC-011: %s가 비면 설정이 있어도 AI가 꺼진 환경이다", async (missing) => {
      aiMode();
      process.env[missing] = "";
      jar.token = (await account({ allowed: ["auto", "strong"] })).token;
      const send = vi.fn();
      vi.stubGlobal("fetch", send);

      expect(await modelsOf(await GET())).toEqual({ choices: [], selected: null });
      expect(await (await assistantRead()).json()).toMatchObject({ ai: false });
      const draft = await organize();
      const preview = previewProposal(source, requestLabels.organize, emptyProposal, "organize");
      expect(draft.job).toBeNull();
      expect(draft.proposal).toEqual(readEditableProposal(preview.proposal));
      expect(draft.messages.at(-1)).toEqual({ role: "assistant", content: preview.reply });
      expect(send).not.toHaveBeenCalled();
    });

    it("AC-013: LiteLLM이 거절하면 다른 모델로 다시 부르지 않고 실패 안내로 끝내며 초안은 그대로다", async () => {
      aiMode();
      vi.spyOn(console, "error").mockImplementation(() => {});
      jar.token = (await account({ allowed: ["auto", "strong"], selected: "strong" })).token;
      const litellm = fakeLiteLLM(400);

      expectFailed(await organize());
      expect(litellm.models()).toEqual(["strong"]);
    });

    it("AC-014: 정할 수 없는 계정은 빈 목록이고 사진 없는 작업은 모델 없이 실패하며, 사진 작업은 사진 모델, 섞인 목록은 맞는 이름이다", async () => {
      aiMode("base");
      process.env.LITELLM_VISION_MODEL = "eye";
      vi.spyOn(console, "error").mockImplementation(() => {});
      const empty = await account({ allowed: [] });
      const broken = await account({ allowed: ["bad name"] });
      const mixed = await account({ allowed: ["auto", "bad name"] });
      const litellm = fakeLiteLLM();

      for (const who of [empty, broken]) {
        jar.token = who.token;
        expect(await modelsOf(await GET())).toEqual({ choices: [], selected: null });
      }
      for (const who of [empty, broken]) {
        jar.token = who.token;
        expectFailed(await organize());
      }
      expect(litellm.calls).toEqual([]);

      jar.token = broken.token;
      expectDone(await organize({ image: photo }));
      expect(litellm.models()).toEqual(["eye"]);

      jar.token = mixed.token;
      expect(await modelsOf(await GET())).toEqual({ choices: ["auto"], selected: "auto" });
      expectDone(await organize());
      expect(litellm.models()).toEqual(["eye", "auto"]);
      expect(JSON.stringify(litellm.calls)).not.toContain("bad name");
    });

    it("사진 모델이 없으면 정할 수 없는 계정의 사진 작업도 모델을 부르지 않고 실패한다", async () => {
      aiMode();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      jar.token = (await account({ allowed: [] })).token;
      const litellm = fakeLiteLLM();

      expectFailed(await organize({ image: photo }), photo);
      expect(litellm.calls).toEqual([]);
      // 로그에는 오류 이름만 남는다.
      expect(logged).toHaveBeenCalledWith("Notebook assistant generation failed", "NoUsableModelError");
    });

    it("상태 확인은 DB에 저장된 계정 설정의 모델로 한다", async () => {
      aiMode();
      jar.token = (await account({ allowed: ["auto", "strong"], selected: "strong" })).token;
      const litellm = fakeLiteLLM();

      expect(await (await assistantRead("?status")).json()).toEqual({ ai: true, up: true });
      expect(litellm.models()).toEqual(["strong"]);
      jar.token = (await account({ allowed: [] })).token;
      expect(await (await assistantRead("?status")).json()).toEqual({ ai: true, up: false });
      expect(litellm.calls).toHaveLength(1);
    });
  });

  describe("관리자 스크립트 (scripts/set-user-models.mjs)", { timeout: 30_000 }, () => {
    // @MX:NOTE: [AUTO] 스크립트(postgres.js 원시 SQL)가 쓰고 앱(drizzle)이 읽는 경계를 확인한다. 목록이 text[] 배열로 남지 않으면 여기서 드러난다.
    // @MX:SPEC: SPEC-ASSIST-003
    it("AC-001 전체 흐름: 스크립트가 정한 목록을 앱이 읽고, 고른 모델로 만든다", async () => {
      aiMode();
      const mine = await account();

      const set = script([mine.email, "auto,strong"]);

      expect(set.status, set.output).toBe(0);
      expect(set.output).toContain("auto,strong");
      expect(set.output).toContain("지금 쓰일 모델: auto");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto", "strong"], selected: null });
      jar.token = mine.token;
      const first = await GET();
      const text = await first.clone().text();
      expect(await modelsOf(first)).toEqual({ choices: ["auto", "strong"], selected: "auto" });
      expect(text).not.toContain(litellmKey);
      expect(text).not.toContain("model.test");
      expect((await choose("strong")).status).toBe(200);
      expect(await modelsOf(await GET())).toEqual({ choices: ["auto", "strong"], selected: "strong" });
      const litellm = fakeLiteLLM();
      expectDone(await organize());
      expect(litellm.models()).toEqual(["strong"]);
    });

    it("AC-002: 보기는 아무것도 바꾸지 않고, --reset은 설정을 지워 앱과 보기 모두 기본 모델로 돌아간다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });

      const view = script([mine.email], { LITELLM_MODEL: "auto" });
      expect(view.status, view.output).toBe(0);
      expect(view.output).toContain("허용 모델: auto,strong");
      expect(view.output).toContain("고른 모델: strong");
      expect(view.output).toContain("지금 쓰일 모델: strong");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto", "strong"], selected: "strong" });

      const reset = script([mine.email, "--reset"], { LITELLM_MODEL: "auto" });
      expect(reset.status, reset.output).toBe(0);
      expect(await rowOf(mine.id)).toBeUndefined();

      const again = script([mine.email], { LITELLM_MODEL: "auto" });
      expect(again.status, again.output).toBe(0);
      expect(again.output).toContain("기본 모델");
      expect(again.output).toContain("지금 쓰일 모델: auto");

      jar.token = mine.token;
      const litellm = fakeLiteLLM();
      expect(await modelsOf(await GET())).toEqual({ choices: ["auto"], selected: "auto" });
      expectDone(await organize());
      expect(litellm.models()).toEqual(["auto"]);

      const bare = script([mine.email]);
      expect(bare.status, bare.output).toBe(0);
      expect(bare.output).toContain("기본 모델");
      expect(bare.output).toContain("알 수 없어요");
      expect(bare.output).not.toContain("undefined");
    });

    it("AC-005 1번: 다시 지정하면 새 목록에 없는 고른 모델을 지우고, 다음 생성은 새 첫 항목을 쓴다", async () => {
      aiMode("base");
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });

      const again = script([mine.email, " auto , other , auto ,"]);

      expect(again.status, again.output).toBe(0);
      expect(again.output).toContain("고른 모델을 지웠어요");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto", "other"], selected: null });
      jar.token = mine.token;
      const litellm = fakeLiteLLM();
      expectDone(await organize());
      expect(litellm.models()).toEqual(["auto"]);
    });

    it("새 목록에 있는 고른 모델은 남기고, 새 목록이 전부다", async () => {
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });

      const again = script([mine.email, "other,strong"]);

      expect(again.status, again.output).toBe(0);
      expect(again.output).not.toContain("고른 모델을 지웠어요");
      expect(again.output).toContain("지금 쓰일 모델: strong");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["other", "strong"], selected: "strong" });
    });

    it("AC-006: 가입되지 않은 이메일은 거절하고 설정 행을 만들지 않는다", async () => {
      // 다른 시험 파일이 같은 표에 동시에 줄을 넣으므로 전체 줄 수 대신, 이 실행에서만 쓰는 이름이 들어간 줄이 없는지 본다.
      const model = newOwner("ghost");

      const run = script(["ghost@example.com", model]);

      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain("가입된 계정이 없어요");
      const rows = await getDb().select({ allowed: assistantModels.allowed }).from(assistantModels);
      expect(rows.filter((row) => row.allowed.includes(model))).toEqual([]);
    });

    const twentyOne = Array.from({ length: 21 }, (_, index) => "model-" + index).join(",");
    const badInputs: [string, (email: string) => string[], string[]][] = [
      ["인자 없음", () => [], ["사용법"]],
      ["틀린 이메일", () => ["not-an-email", "auto"], ["이메일 형식"]],
      ["빈 목록", (email) => [email, ","], ["모델 이름이 없어요"]],
      ["공백이 든 이름", (email) => [email, "bad name"], ["쓸 수 없는 모델 이름", "bad name"]],
      ["-로 시작하는 이름", (email) => [email, "-x"], ["쓸 수 없는 모델 이름", "-x"]],
      ["목록과 --reset을 함께", (email) => [email, "auto", "--reset"], ["사용법"]],
      ["이름 21개", (email) => [email, twentyOne], ["20개"]],
      ["129자 이름", (email) => [email, "a".repeat(129)], ["128자"]],
    ];

    it.each(badInputs)("AC-008 %s: 이유를 알리고 목록을 바꾸지 않는다", async (_label, args, expected) => {
      const mine = await account({ allowed: ["auto"] });

      const run = script(args(mine.email));

      expect(run.status, run.output).toBe(1);
      for (const text of expected) expect(run.output).toContain(text);
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto"], selected: null });
    });

    it("인자·이메일·목록 검사는 DATABASE_URL 확인과 DB 연결보다 먼저다", () => {
      for (const args of [[], ["not-an-email"], ["someone@example.test", "bad name"]]) {
        const run = script(args, { DATABASE_URL: "" });
        expect(run.status, run.output).toBe(1);
        expect(run.output).not.toContain("DATABASE_URL이 필요해요");
      }
      const run = script(["someone@example.test"], { DATABASE_URL: "" });
      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain("DATABASE_URL이 필요해요");
    });

    it("이메일은 앞뒤 공백을 지우고 소문자로 바꿔 찾는다", async () => {
      const mine = await account({ allowed: ["auto"] });

      const run = script([`  ${mine.email.toUpperCase()}  `]);

      expect(run.status, run.output).toBe(0);
      expect(run.output).toContain("허용 모델: auto");
    });

    it("보기: 쓸 수 있는 이름이 없는 설정은 지금 쓰일 모델을 정할 수 없다고 알린다", async () => {
      const mine = await account({ allowed: ["bad name"] });

      const run = script([mine.email], { LITELLM_MODEL: "auto" });

      expect(run.status, run.output).toBe(0);
      expect(run.output).toContain("지금 쓰일 모델: 정할 수 없어요");
    });

    it("AC-009 f: LiteLLM에 닿지 않으면 확인하지 못했다고 경고한 뒤 저장하고, 키와 DB 주소를 출력하지 않는다", async () => {
      const mine = await account();

      const run = script([mine.email, "auto,strong"], { LITELLM_BASE_URL: "http://127.0.0.1:9", LITELLM_API_KEY: litellmKey });

      const database = process.env.TEST_DATABASE_URL as string;
      expect(run.status, run.output).toBe(0);
      expect(run.output).toContain("확인하지 못했어요");
      expect(run.output).not.toContain(litellmKey);
      expect(run.output).not.toContain(database);
      expect(run.output).not.toContain(new URL(database).password);
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto", "strong"], selected: null });
    });

    it("LiteLLM 목록에 없는 이름은 경고하고 저장하며, 앱과 같은 키로 한 번 조회한다", async () => {
      const seen: string[] = [];
      const server = createServer((request, response) => {
        seen.push(`${request.method} ${request.url} ${request.headers.authorization}`);
        response.end(JSON.stringify({ data: [{ id: "auto" }] }));
      });
      await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
      try {
        const mine = await account();
        const { port } = server.address() as AddressInfo;
        // 같은 프로세스의 서버가 답해야 하므로 spawnSync로 막지 않고 실행한다.
        const run = await execute(process.execPath, [scriptPath, mine.email, "auto,strong"], {
          cwd: root, timeout: 30_000, env: childEnv({ LITELLM_BASE_URL: `http://127.0.0.1:${port}/v1`, LITELLM_API_KEY: litellmKey }),
        });
        const output = run.stdout + run.stderr;

        expect(output.match(/경고:.*/g)).toEqual([expect.stringContaining("strong")]);
        expect(output).not.toContain(litellmKey);
        expect(seen).toEqual([`GET /v1/models Bearer ${litellmKey}`]);
        expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto", "strong"], selected: null });
      } finally {
        server.close();
      }
    });

    it("DATABASE_URL이 잘못돼도 주소와 비밀번호를 출력하지 않는다", () => {
      const run = script(["someone@example.test"], { DATABASE_URL: "postgres://user:pn-secret-password@[bad" });

      expect(run.status).toBe(1);
      expect(run.output).toContain("DB 작업에 실패했어요");
      expect(run.output).not.toContain("pn-secret-password");
    });

    // 형식이 틀린 주소의 여러 모양은 DB 없이 runtime/node/set-user-models.test.ts에서 확인한다. 이 시험은 서버가 답하는 경우만 맡는다.
    it("스킴이 없는 주소: 서버가 DB 이름으로 돌려주는 문구에도 비밀번호 조각이 없다", () => {
      // 스킴이 없으면 드라이버는 비밀번호부터 DB 이름으로 읽고, 서버는 "database ... does not exist"로 그 이름을 되돌려 준다.
      // 호스트·사용자·비밀번호는 PG* 변수로 정해 서버에 닿게 한다.
      const database = new URL(process.env.TEST_DATABASE_URL as string);
      const fake = "FAKE-pw-9f3c1d7a";
      const url = `notebook:${fake}@${database.host}${database.pathname}`;

      const run = script(["someone@example.test"], {
        DATABASE_URL: url, PGHOST: database.hostname, PGPORT: database.port, PGUSER: database.username, PGPASSWORD: database.password,
      });

      expect(run.status, run.output).toBe(1);
      for (const hidden of [fake, "9f3c1d7a", url, database.password]) expect(run.output).not.toContain(hidden);
      expect(run.output).toContain("(오류 코드: 3D000)");
    });

    it("연결한 뒤의 SQL 오류는 서버가 알려 주는 문구를 그대로 보여 준다", async () => {
      const mine = await account({ allowed: ["auto"] });
      // 읽기 전용으로 연결하면 서버가 지우기를 거절한다. 이미 연결된 뒤의 오류라 문구에 주소나 비밀번호가 담기지 않는다.
      const url = `${process.env.TEST_DATABASE_URL}?default_transaction_read_only=on`;

      const run = script([mine.email, "--reset"], { DATABASE_URL: url });

      expect(run.status, run.output).toBe(1);
      expect(run.output.trim()).toBe("DB 작업에 실패했어요: cannot execute DELETE in a read-only transaction");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto"], selected: null });
    });

    it("AC-013 2번: 목록을 줄인 뒤 실패한 작업을 다시 시도하면 새 목록의 모델로 한 번만 부른다", async () => {
      aiMode();
      vi.spyOn(console, "error").mockImplementation(() => {});
      const mine = await account({ allowed: ["auto", "strong"], selected: "strong" });
      jar.token = mine.token;
      const litellm = fakeLiteLLM(400);
      const failed = await organize();
      expectFailed(failed);

      const narrowed = script([mine.email, "auto"]);
      expect(narrowed.status, narrowed.output).toBe(0);
      const retried = await assistantPost(jsonRequest("http://localhost/api/assistant", "POST", { action: "resume", id: failed.id }));

      expect(retried.status).toBe(200);
      expectFailed(((await retried.json()) as { draft: Draft }).draft);
      expect(litellm.models()).toEqual(["strong", "auto"]);
      expect(JSON.stringify(litellm.calls.slice(1))).not.toContain("strong");
    });

    it("사용자의 저장이 관리자의 목록 축소를 기다리면, 새 목록으로 다시 검사해 400이고 목록 밖의 값이 남지 않는다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto", "strong"] });
      jar.token = mine.token;
      let narrowing: ReturnType<typeof startScript> | undefined;
      let saving: Promise<Response> | undefined;

      await whileRowLocked(mine.id, [() => { narrowing = startScript([mine.email, "auto"]); }, () => { saving = choose("strong"); }]);

      expect((await narrowing!).stdout).toContain("허용 모델: auto");
      await expectRefused(await saving!);
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto"], selected: null });
    });

    it("사용자의 저장이 목록 축소 직전에 들어가면, 스크립트가 그 고른 모델을 지우고 알린다", async () => {
      aiMode();
      const mine = await account({ allowed: ["auto", "strong"] });
      jar.token = mine.token;
      let saving: Promise<Response> | undefined;
      let narrowing: ReturnType<typeof startScript> | undefined;

      await whileRowLocked(mine.id, [() => { saving = choose("strong"); }, () => { narrowing = startScript([mine.email, "auto"]); }]);

      expect((await saving!).status).toBe(200);
      expect((await narrowing!).stdout).toContain("고른 모델을 지웠어요: strong");
      expect(await rowOf(mine.id)).toEqual({ owner: mine.id, allowed: ["auto"], selected: null });
    });

    it("설정이 없는 계정의 --reset은 지울 것이 없다고 알리고 아무 행도 만들지 않는다", async () => {
      const mine = await account();

      const run = script([mine.email, "--reset"], { LITELLM_MODEL: " auto " });

      expect(run.status, run.output).toBe(0);
      expect(run.output).toContain("지울 관리자 설정이 없어요");
      expect(run.output).toContain("이제 기본 모델(LITELLM_MODEL)을 써요: auto");
      expect(await rowOf(mine.id)).toBeUndefined();
    });

    it("LITELLM_MODEL 없이 --reset하면 설정을 지우고 기본 모델 이름은 알 수 없다고 알린다", async () => {
      const mine = await account({ allowed: ["auto"] });

      const run = script([mine.email, "--reset"]);

      expect(run.status, run.output).toBe(0);
      expect(run.output).toContain("관리자 설정을 지웠어요");
      expect(run.output).toContain("알 수 없어요");
      expect(run.output).not.toContain("undefined");
      expect(await rowOf(mine.id)).toBeUndefined();
    });

    it("계정을 지우면 그 계정의 설정도 함께 지워진다", async () => {
      const mine = await account({ allowed: ["auto"] });

      await getDb().delete(users).where(eq(users.id, mine.id));

      expect(await rowOf(mine.id)).toBeUndefined();
    });
  });

  describe("손으로 쓴 SQL의 NULL 원소와 다차원 배열", { timeout: 30_000 }, () => {
    // 드라이버는 text[]의 SQL NULL 원소를 글 "NULL"로 읽는다. 앱과 스크립트는 SQL에서 지우고 읽어야 한다.
    async function accountWithList(list: string) {
      const mine = await account();
      await getConnection().unsafe(`insert into assistant_models (owner, allowed) values ($1, ${list}::text[])`, [mine.id]);
      jar.token = mine.token;
      return mine;
    }

    it("NULL만 든 목록은 쓸 수 있는 모델이 없다", async () => {
      aiMode("base");
      vi.spyOn(console, "error").mockImplementation(() => {});
      const mine = await accountWithList("array[null]");
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: [], selected: null });
      await expectRefused(await choose("NULL"));
      expect(await (await assistantRead("?status")).json()).toEqual({ ai: true, up: false });
      expectFailed(await organize());
      expect(litellm.calls).toEqual([]);
      const view = script([mine.email]);
      expect(view.output).toMatch(/^허용 모델: 없음$/m);
      expect(view.output).toContain("지금 쓰일 모델: 정할 수 없어요");
    });

    it("NULL이 섞인 목록은 나머지 이름만 본다", async () => {
      aiMode("base");
      const mine = await accountWithList("array[null, 'auto']");
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: ["auto"], selected: "auto" });
      await expectRefused(await choose("NULL"));
      expectDone(await organize());
      expect(litellm.models()).toEqual(["auto"]);
      const view = script([mine.email]);
      expect(view.output).toMatch(/^허용 모델: auto$/m);
      expect(view.output).toMatch(/^지금 쓰일 모델: auto$/m);
    });

    it("이름이 글 NULL인 모델은 그대로 모델이다", async () => {
      aiMode("base");
      const mine = await accountWithList("array['NULL']");

      expect(await modelsOf(await GET())).toEqual({ choices: ["NULL"], selected: "NULL" });
      expect(script([mine.email]).output).toMatch(/^지금 쓰일 모델: NULL$/m);
    });

    // array_remove는 다차원 배열에서 오류를 낸다. 읽기는 오류 없이 지나가고 쓸 수 있는 모델이 없어야 한다.
    it.each(["array[array['auto'], array['strong']]", "array[array['auto'], array[null]]"])("다차원 목록 %s은 오류 없이 쓸 수 있는 모델이 없다", async (list) => {
      aiMode("base");
      vi.spyOn(console, "error").mockImplementation(() => {});
      const mine = await accountWithList(list);
      const litellm = fakeLiteLLM();

      expect(await modelsOf(await GET())).toEqual({ choices: [], selected: null });
      expect(await modelsOf(await patch({ moduleId: "exam", prompt: "새 지시" }))).toEqual({ choices: [], selected: null });
      expect(await (await assistantRead("?status")).json()).toEqual({ ai: true, up: false });
      expectFailed(await organize());
      expect(litellm.calls).toEqual([]);
      const view = script([mine.email]);
      expect(view.status).toBe(0);
      expect(view.output).toMatch(/^허용 모델: 없음$/m);
      expect(view.output).toContain("지금 쓰일 모델: 정할 수 없어요");
    });
  });
});
