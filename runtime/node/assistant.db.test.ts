import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getConnection } from "../../db/postgres";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { GET, POST } from "./assistant";

// 지금 동작을 고정하는 테스트다. 도우미 일괄 저장(runtime/assistant-store.ts commit)을 공개 POST(save → commit)로 PostgreSQL 18에서 확인한다.
// 행 확인은 owner 범위의 SQL로만 하고, 테스트마다 owner를 새로 만들어 행 수를 정확히 센다.
// notes.blank_answers의 저장 모양은 일부러 단언하지 않는다. 같은 프로세스에서 getDb()가 먼저 불렸는지에 따라
// jsonb 배열 또는 jsonb 문자열로 저장되는 것이 확인됐고, 고칠지는 사용자 결정으로 남겼다(SPEC-INFRA-001 progress.md §E.2 M1).
// @MX:NOTE: [AUTO] 정상 경로(새 시험 commit, 빈자리 있는 기존 시험 commit)를 먼저 확인하고 위치 999 시험의 409 가드는 그 뒤에 고정한다. 서비스가 모든 commit 실패를 409로 바꾸므로(runtime/assistant-service.ts:105-112) 순서를 바꾸면 SQL 고장이 정상 응답처럼 고정될 수 있다.
// @MX:SPEC: SPEC-INFRA-001
const auth = vi.hoisted(() => ({ user: null as { userId: string } | null }));
vi.mock("./auth", () => ({ getNotebookUser: async () => auth.user }));

const commitFailedError = "일괄 저장에 실패했어요. 시험 문제 수, 기존 문제 연결, 이미 있는 용어 또는 최신 초안을 확인해 주세요.";
const source = "세포 단원 메모";

let owner = "";
// 빈자리 있는 기존 시험 commit이 통과했는지 기록한다. 409 가드 테스트는 이 값이 참일 때만 의미가 있다.
let existingExamCommitWorks = false;

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function draftOf(response: Response) {
  return ((await response.json()) as { draft: unknown }).draft;
}

async function saveDraft(proposal: object) {
  const id = crypto.randomUUID();
  const response = await POST(jsonRequest({ action: "save", id, revision: 0, source, image: null, proposal }));
  expect(response.status).toBe(200);
  expect(await draftOf(response)).toMatchObject({ id, revision: 1, receipt: null, job: null });
  return id;
}

function commit(id: string, proposal: object) {
  return POST(jsonRequest({ action: "commit", id, revision: 1, source, image: null, proposal }));
}

async function readDraft(id: string) {
  return draftOf(await GET(new Request(`http://localhost/api/assistant?id=${id}`)));
}

async function rowCounts() {
  const [row] = await getConnection()`
    SELECT
      (SELECT count(*)::int FROM courses WHERE owner = ${owner}) AS courses,
      (SELECT count(*)::int FROM exams WHERE owner = ${owner}) AS exams,
      (SELECT count(*)::int FROM notes WHERE owner = ${owner}) AS notes,
      (SELECT count(*)::int FROM exam_questions WHERE owner = ${owner}) AS questions`;
  return row;
}

async function questionsOf(examId: string) {
  const rows = await getConnection()`
    SELECT n.problem, q.position FROM exam_questions q
    JOIN notes n ON n.owner = q.owner AND n.id = q.note_id
    WHERE q.owner = ${owner} AND q.exam_id = ${examId}
    ORDER BY q.position`;
  return rows.map(({ problem, position }) => ({ problem, position }));
}

async function examRevision(examId: string) {
  const [row] = await getConnection()`SELECT revision FROM exams WHERE owner = ${owner} AND id = ${examId}`;
  return row.revision;
}

// 기존 시험 하나와, 그 시험의 position 번에 이미 걸린 문제 하나를 SQL로 직접 만든다.
async function seedExam(position: number) {
  const sql = getConnection();
  const examId = crypto.randomUUID();
  const noteId = crypto.randomUUID();
  await sql`INSERT INTO notes (owner, id, problem, created_at, updated_at, revision) VALUES (${owner}, ${noteId}, '기존 문제', 1, 1, 1)`;
  await sql`INSERT INTO exams (owner, id, title, exam_date, revision) VALUES (${owner}, ${examId}, '기말고사', '2026-12-20', 1)`;
  await sql`INSERT INTO exam_questions (owner, exam_id, note_id, position) VALUES (${owner}, ${examId}, ${noteId}, ${position})`;
  return examId;
}

describe.skipIf(!hasDatabase)("도우미 일괄 저장 (PostgreSQL)", () => {
  beforeEach(() => {
    owner = newOwner("assistant");
    auth.user = { userId: owner };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(closeDatabase);

  it("정상 초안: save 뒤 commit하면 200과 receipt를 돌려주고 강의·시험·문제 행을 만들며 시험 문항 번호는 1부터 차례로 붙는다", async () => {
    const proposal = {
      lecture: { title: "세포 생물학", description: "1주차 필기", body: "# 세포\n세포는 생명의 단위다.", selected: true },
      problems: [
        { problem: "세포의 에너지 공장은 ()이다.", answer: "", blankAnswers: ["미토콘드리아"], selected: true },
        { problem: "세포막의 주성분은?", answer: "인지질", blankAnswers: [], selected: true },
      ],
      exam: { title: "중간고사", date: "2026-12-15" },
    };
    const id = await saveDraft(proposal);

    const response = await commit(id, proposal);

    expect(response.status).toBe(200);
    expect(await draftOf(response)).toMatchObject({ id, revision: 2, receipt: { lecture: true, problems: 2, exams: true } });
    expect(await rowCounts()).toEqual({ courses: 1, exams: 1, notes: 2, questions: 2 });

    const [exam] = await getConnection()`
      SELECT e.id, e.title, e.exam_date, e.revision, e.course_id = c.id AS linked_to_course, c.title AS course_title, c.content
      FROM exams e JOIN courses c ON c.owner = e.owner
      WHERE e.owner = ${owner}`;
    expect(exam).toMatchObject({ title: "중간고사", exam_date: "2026-12-15", revision: 1, linked_to_course: true, course_title: "세포 생물학" });
    expect(JSON.parse(exam.content).map(({ kind, text }: { kind: string; text: string }) => ({ kind, text }))).toEqual([
      { kind: "heading", text: "세포" },
      { kind: "text", text: "세포는 생명의 단위다." },
    ]);
    expect(await questionsOf(exam.id)).toEqual([
      { problem: "세포의 에너지 공장은 ()이다.", position: 1 },
      { problem: "세포막의 주성분은?", position: 2 },
    ]);

    expect(await readDraft(id)).toMatchObject({ revision: 2, receipt: { lecture: true, problems: 2, exams: true } });
    const list = await (await GET(new Request("http://localhost/api/assistant"))).json();
    expect(list).toEqual({
      drafts: [{ id, title: "중간고사", revision: 2, updatedAt: expect.any(Number), status: "저장 완료" }],
      ai: false,
      vision: false,
    });
  });

  it("기존 시험에 빈자리가 있으면 commit한 문제는 기존 최대 번호 다음에 붙고 시험 revision이 오른다", async () => {
    const examId = await seedExam(5);
    const proposal = {
      lecture: null,
      problems: [{ problem: "새 문제는 ()이다.", answer: "", blankAnswers: ["추가"], selected: true }],
      exam: { title: "기말고사", date: "2026-12-20", existingId: examId },
    };
    const id = await saveDraft(proposal);

    const response = await commit(id, proposal);

    expect(response.status).toBe(200);
    expect(await draftOf(response)).toMatchObject({ receipt: { lecture: false, problems: 1, exams: true } });
    expect(await questionsOf(examId)).toEqual([
      { problem: "기존 문제", position: 5 },
      { problem: "새 문제는 ()이다.", position: 6 },
    ]);
    expect(await examRevision(examId)).toBe(2);
    expect(await rowCounts()).toEqual({ courses: 0, exams: 1, notes: 2, questions: 2 });
    existingExamCommitWorks = true;
  });

  it("위치 999 문항이 있는 시험에 commit하면 409이고 새 행을 하나도 만들지 않으며 초안에 receipt가 붙지 않는다", async () => {
    // 앞의 정상 경로가 통과해야 이 409가 SQL 고장이 아니라 위치 가드에서 왔다고 말할 수 있다.
    expect(existingExamCommitWorks, "the existing-exam commit path must pass before the position-999 guard is pinned").toBe(true);
    const examId = await seedExam(999);
    const proposal = {
      lecture: null,
      problems: [{ problem: "넘치는 문제는 ()이다.", answer: "", blankAnswers: ["거절"], selected: true }],
      exam: { title: "기말고사", date: "2026-12-20", existingId: examId },
    };
    const id = await saveDraft(proposal);
    const before = await rowCounts();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await commit(id, proposal);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: commitFailedError });
    expect(log).toHaveBeenCalledWith("Notebook assistant commit failed", "PostgresError");
    expect(before).toEqual({ courses: 0, exams: 1, notes: 1, questions: 1 });
    expect(await rowCounts()).toEqual(before);
    expect(await questionsOf(examId)).toEqual([{ problem: "기존 문제", position: 999 }]);
    expect(await examRevision(examId)).toBe(1);
    expect(await readDraft(id)).toMatchObject({ revision: 1, receipt: null });
  });
});
