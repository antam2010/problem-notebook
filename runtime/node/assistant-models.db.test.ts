import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, emptyProposal, previewProposal, readEditableProposal, requestLabels, type Draft } from "../../app/assistant-model";
import { promptLimit } from "../../app/assistant-modules";
import { getDb } from "../../db/postgres";
import { assistantModels, users } from "../../db/postgres/schema";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { GET as assistantGet, POST as assistantPost } from "./assistant";
import { createSession } from "./auth";
import { GET, PATCH } from "./prompts";

// 계정별 AI 모델(SPEC-ASSIST-003)의 설정 API와 생성 요청을 PostgreSQL 18에서 확인한다. 관리자 설정 행은 시험이 직접 넣는다.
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
  await getDb().insert(users).values({ id, email: `${id}@example.test`, passwordHash: "unused", createdAt: Date.now() });
  if (setting) await getDb().insert(assistantModels).values({ owner: id, ...setting });
  return { id, token: await createSession(id) };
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
});
