import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { DELETE, GET, PATCH, POST } from "./notes";

// 지금 동작을 고정하는 테스트다. 문제 수정·삭제의 revision 불일치 409 흐름을 PostgreSQL 18에서 확인한다.
const auth = vi.hoisted(() => ({ user: null as { userId: string } | null }));
vi.mock("./auth", () => ({ getNotebookUser: async () => auth.user }));

const owner = newOwner("notes");
const conflictError = "다른 화면에서 기록이 변경됐어요. 최신 내용을 확인해 주세요.";
const invalidError = "입력 내용과 글자 수를 확인해 주세요.";
const unauthorizedError = "다시 로그인한 뒤 이용해 주세요.";

type SavedNote = { id: string; problem: string; answer: string; blankAnswers: string[]; revision: number };

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/notes", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function noteOf(response: Response) {
  return ((await response.json()) as { note: SavedNote }).note;
}

async function createNote(): Promise<SavedNote> {
  const id = crypto.randomUUID();
  const response = await POST(jsonRequest("POST", { id, problem: "광합성은 ()에서 일어난다.", answer: "", blankAnswers: ["엽록체"] }));
  expect(response.status).toBe(201);
  return noteOf(response);
}

async function findNote(id: string): Promise<SavedNote | undefined> {
  const { notes } = (await (await GET()).json()) as { notes: SavedNote[] };
  return notes.find((note) => note.id === id);
}

describe.skipIf(!hasDatabase)("notes PATCH·DELETE revision 흐름 (PostgreSQL)", () => {
  beforeEach(() => {
    auth.user = { userId: owner };
  });

  afterAll(closeDatabase);

  it("최신 revision으로 PATCH하면 200과 revision이 1 오른 노트를 돌려준다", async () => {
    const note = await createNote();

    const response = await PATCH(jsonRequest("PATCH", {
      id: note.id, revision: 1, problem: "광합성은 ()에서 일어난다.", answer: "", blankAnswers: ["엽록체의 틸라코이드"],
    }));

    expect(response.status).toBe(200);
    expect(await noteOf(response)).toMatchObject({ id: note.id, revision: 2, blankAnswers: ["엽록체의 틸라코이드"] });
    expect(await findNote(note.id)).toMatchObject({ revision: 2, blankAnswers: ["엽록체의 틸라코이드"] });
  });

  it("낡은 revision으로 PATCH하면 409와 충돌 문구를 돌려주고 노트를 바꾸지 않는다", async () => {
    const note = await createNote();
    const latest = await PATCH(jsonRequest("PATCH", { id: note.id, revision: 1, problem: "최신 내용 ()", answer: "", blankAnswers: ["가"] }));
    expect(latest.status).toBe(200);

    const response = await PATCH(jsonRequest("PATCH", { id: note.id, revision: 1, problem: "낡은 내용 ()", answer: "", blankAnswers: ["나"] }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: conflictError });
    expect(await findNote(note.id)).toMatchObject({ revision: 2, problem: "최신 내용 ()", blankAnswers: ["가"] });
  });

  it("없는 id로 PATCH하면 같은 409 충돌 문구를 돌려준다", async () => {
    const response = await PATCH(jsonRequest("PATCH", { id: crypto.randomUUID(), revision: 1, problem: "없는 노트", answer: "참", blankAnswers: [] }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: conflictError });
  });

  it("최신 revision으로 DELETE하면 200과 {id}를 돌려주고 노트를 지운다", async () => {
    const note = await createNote();

    const response = await DELETE(jsonRequest("DELETE", { id: note.id, revision: 1 }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: note.id });
    expect(await findNote(note.id)).toBeUndefined();
  });

  it("낡은 revision으로 DELETE하면 409를 돌려주고 노트를 남긴다", async () => {
    const note = await createNote();
    const latest = await PATCH(jsonRequest("PATCH", { id: note.id, revision: 1, problem: "고친 내용 ()", answer: "", blankAnswers: ["가"] }));
    expect(latest.status).toBe(200);

    const response = await DELETE(jsonRequest("DELETE", { id: note.id, revision: 1 }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: conflictError });
    expect(await findNote(note.id)).toMatchObject({ revision: 2 });
  });

  it("JSON이 아닌 본문이면 400을 돌려준다", async () => {
    const brokenJson = (method: string) => new Request("http://localhost/api/notes", {
      method, headers: { "content-type": "application/json" }, body: "{not json",
    });
    const plainText = new Request("http://localhost/api/notes", {
      method: "PATCH", headers: { "content-type": "text/plain" }, body: JSON.stringify({ id: crypto.randomUUID(), revision: 1 }),
    });

    for (const response of [await PATCH(brokenJson("PATCH")), await DELETE(brokenJson("DELETE")), await PATCH(plainText)]) {
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: invalidError });
    }
  });

  it("빈칸 수와 빈칸 답 수가 맞지 않는 PATCH는 400을 돌려준다", async () => {
    const note = await createNote();

    const response = await PATCH(jsonRequest("PATCH", { id: note.id, revision: 1, problem: "() 와 ()", answer: "", blankAnswers: ["가"] }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: invalidError });
    expect(await findNote(note.id)).toMatchObject({ revision: 1 });
  });

  it("인증이 없으면 PATCH와 DELETE 모두 401을 돌려준다", async () => {
    auth.user = null;

    for (const response of [
      await PATCH(jsonRequest("PATCH", { id: crypto.randomUUID(), revision: 1, problem: "문제", answer: "답", blankAnswers: [] })),
      await DELETE(jsonRequest("DELETE", { id: crypto.randomUUID(), revision: 1 })),
    ]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: unauthorizedError });
    }
  });
});
