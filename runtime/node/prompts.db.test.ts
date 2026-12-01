import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft } from "../../app/assistant-model";
import { modules, promptLimit } from "../../app/assistant-modules";
import { getDb } from "../../db/postgres";
import { assistantPrompts, users } from "../../db/postgres/schema";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { POST as assistant } from "./assistant";
import { createSession } from "./auth";
import { DELETE, GET, PATCH } from "./prompts";

// 로그인은 진짜 세션을 쓰고 쿠키만 가짜로 넣는다.
const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }) }));
// after()는 요청 밖에서 쓸 수 없어, 초안 만들기를 바로 실행한다.
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => task() }));

function request(method: string, body: object) {
  return new Request("http://localhost/api/prompts", {
    method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
}

const save = (moduleId: string, prompt: string) => PATCH(request("PATCH", { moduleId, prompt }));
const reset = (moduleId: string) => DELETE(request("DELETE", { moduleId }));
const promptsOf = async (response: Response) => ((await response.json()) as { prompts: object }).prompts;
const read = async () => promptsOf(await GET());

async function account() {
  const id = newOwner("prompts");
  await getDb().insert(users).values({ id, email: `${id}@example.test`, passwordHash: "unused", createdAt: Date.now() });
  return { id, token: await createSession(id) };
}

describe.skipIf(!hasDatabase)("AI 지시문 설정 (PostgreSQL)", () => {
  let mine: Awaited<ReturnType<typeof account>>;
  let other: Awaited<ReturnType<typeof account>>;

  beforeEach(async () => {
    mine = await account();
    other = await account();
    jar.token = mine.token;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.LITELLM_BASE_URL;
    delete process.env.LITELLM_MODEL;
  });

  afterAll(closeDatabase);

  it("로그인하지 않으면 보기·저장·되돌리기가 모두 401이고 저장한 값은 그대로다", async () => {
    await save("term", "내 지시");

    for (const token of [undefined, "wrong-token"]) {
      jar.token = token;
      for (const response of [await GET(), await save("term", "남의 지시"), await reset("term")]) {
        expect(response.status).toBe(401);
      }
    }

    jar.token = mine.token;
    expect(await read()).toEqual({ term: "내 지시" });
  });

  it("저장한 지시문은 그 계정에만 보이고, 다른 계정이 저장하거나 되돌려도 바뀌지 않는다", async () => {
    expect(await promptsOf(await save("term", "  내 지시  "))).toEqual({ term: "내 지시" });

    jar.token = other.token;
    expect(await read()).toEqual({});
    // 요청에 남의 계정 번호를 끼워 넣어도 로그인한 계정에 저장한다.
    expect(await promptsOf(await PATCH(request("PATCH", { moduleId: "term", prompt: "다른 지시", owner: mine.id })))).toEqual({ term: "다른 지시" });
    expect(await promptsOf(await reset("term"))).toEqual({});

    jar.token = mine.token;
    expect(await read()).toEqual({ term: "내 지시" });
  });

  it("다시 저장하면 덮어쓰고, 기본값과 같은 글이나 되돌리기는 저장한 행을 없앤다", async () => {
    await save("term", "첫 지시");
    expect(await promptsOf(await save("term", "고친 지시"))).toEqual({ term: "고친 지시" });

    expect(await promptsOf(await save("term", ` ${modules.term.prompt} `))).toEqual({});
    expect(await getDb().select().from(assistantPrompts).where(eq(assistantPrompts.owner, mine.id))).toEqual([]);

    await save("exam", "시험 지시");
    await save("term", "용어 지시");
    expect(await promptsOf(await reset("exam"))).toEqual({ term: "용어 지시" });
  });

  it("빈 글, 너무 긴 글, 없는 기능 이름은 400이고 저장하지 않는다", async () => {
    for (const response of [
      await save("term", "   "), await save("term", "가".repeat(promptLimit + 1)), await save("common", "지시"), await reset("common"),
    ]) expect(response.status).toBe(400);

    expect(await read()).toEqual({});
    expect((await save("term", "가".repeat(promptLimit))).status).toBe(200);
  });

  it("양 도우미는 요청한 계정이 저장한 지시문만 모델에 보낸다", async () => {
    process.env.LITELLM_BASE_URL = "http://model.test";
    process.env.LITELLM_MODEL = "study-model";
    const systems: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      systems.push(JSON.parse(String(init.body)).messages[0].content);
      return Response.json({ choices: [{ message: { content: JSON.stringify({ reply: "정리했어요", proposal: { terms: [] } }) } }] });
    });
    const send = async () => {
      const { id, proposal } = emptyDraft(crypto.randomUUID());
      const response = await assistant(request("POST", { action: "send", id, revision: 0, source: "원문", image: null, proposal, command: "용어 정리" }));
      expect(response.status).toBe(200);
    };

    await save("term", "내 용어 지시");
    await send();
    jar.token = other.token;
    await send();

    expect(systems).toHaveLength(2);
    expect(systems[0].endsWith(" terms: 내 용어 지시")).toBe(true);
    expect(systems[1].endsWith(` terms: ${modules.term.prompt}`)).toBe(true);
  });
});
