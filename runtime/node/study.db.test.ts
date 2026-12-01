import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "../../db/postgres";
import { notes } from "../../db/postgres/schema";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { GET, PATCH, POST } from "./study";

// 지금 동작을 고정하는 테스트다. 시험 출제 번호 오름차순 검사(runtime/node/study.ts:84-85)를 PostgreSQL 18에서 확인한다.
// write()가 이 검사보다 먼저 getDb()를 부르므로 400 경로도 DATABASE_URL이 있어야 해서 이 파일에 둔다.
const auth = vi.hoisted(() => ({ user: null as { userId: string } | null }));
vi.mock("./auth", () => ({ getNotebookUser: async () => auth.user }));

const owner = newOwner("study");
const invalidError = "이름, 시험 날짜 또는 연결한 문제를 확인해 주세요.";

type SavedExam = {
  id: string;
  title: string;
  date: string;
  courseId: string | null;
  revision: number;
  noteIds: string[];
  questionNumbers: number[];
};

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/study", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function examBody(noteIds: string[], questionNumbers: number[], id: string = crypto.randomUUID()) {
  return { entity: "exam", id, title: "중간고사", date: "2026-12-15", courseId: null, noteIds, questionNumbers };
}

// 시험에 걸 노트를 owner 범위에 직접 만든다.
async function createNotes(count: number) {
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  await getDb().insert(notes).values(ids.map((id, index) => ({
    id, owner, problem: `시험 문제 ${index + 1}`, createdAt: 1, updatedAt: 1, revision: 1,
  })));
  return ids;
}

async function findExam(id: string): Promise<SavedExam | undefined> {
  const { exams } = (await (await GET(new Request("http://localhost/api/study"))).json()) as { exams: SavedExam[] };
  return exams.find((exam) => exam.id === id);
}

describe.skipIf(!hasDatabase)("시험 출제 번호 오름차순 검사 (PostgreSQL)", () => {
  beforeEach(() => {
    auth.user = { userId: owner };
  });

  afterAll(closeDatabase);

  it.each([[[2, 1]], [[1, 1]]])(
    "출제 번호가 %j이면 400이고 시험을 만들지 않는다",
    async (questionNumbers) => {
      const body = examBody(await createNotes(2), questionNumbers);

      const response = await POST(jsonRequest("POST", body));

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: invalidError });
      expect(await findExam(body.id)).toBeUndefined();
    },
  );

  it("문제 수와 출제 번호 수가 다르면 400이고 시험을 만들지 않는다", async () => {
    const body = examBody(await createNotes(2), [1]);

    const response = await POST(jsonRequest("POST", body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: invalidError });
    expect(await findExam(body.id)).toBeUndefined();
  });

  it("오름차순 번호와 있는 노트로 만든 시험은 201로 저장되고 번호 간격도 그대로 남는다", async () => {
    const noteIds = await createNotes(2);
    const body = examBody(noteIds, [1, 3]);
    const saved = { id: body.id, title: "중간고사", date: "2026-12-15", courseId: null, revision: 1, noteIds, questionNumbers: [1, 3] };

    const response = await POST(jsonRequest("POST", body));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ record: saved });
    expect(await findExam(body.id)).toEqual(saved);
  });

  it("PATCH도 같은 검사를 거쳐 [2, 1]이면 400이고 기존 시험을 바꾸지 않는다", async () => {
    const noteIds = await createNotes(2);
    const created = examBody([noteIds[0]], [1]);
    expect((await POST(jsonRequest("POST", created))).status).toBe(201);

    const response = await PATCH(jsonRequest("PATCH", { ...examBody(noteIds, [2, 1], created.id), revision: 1 }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: invalidError });
    expect(await findExam(created.id)).toMatchObject({ revision: 1, noteIds: [noteIds[0]], questionNumbers: [1] });
  });
});
