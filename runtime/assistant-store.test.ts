import { afterEach, describe, expect, it, vi } from "vitest";
import type { Draft } from "../app/assistant-model";
import { assistantStore, type Batch, type Query, type Statement } from "./assistant-store";

// 지금 동작을 고정하는 테스트다. DB 없이 commit이 batch에 넘기는 문장 목록과 순서, 인자를 확인한다.
// SQL의 줄바꿈과 들여쓰기는 동작과 무관하므로 공백을 하나로 줄여 비교한다.
const owner = "owner-store";
const updatedAt = 1764547200000;

const sql = {
  draft: "UPDATE assistant_drafts SET state = CASE WHEN revision = ? THEN ? ELSE NULL END, title = ?, revision = ?, updated_at = ?, status = ? WHERE owner = ? AND id = ?",
  course: "INSERT INTO courses (owner, id, title, description, content, revision) VALUES (?, ?, ?, ?, ?, 1)",
  newExam: "INSERT INTO exams (owner, id, title, exam_date, course_id, revision) VALUES (?, ?, ?, ?, NULLIF(?, ''), 1)",
  existingExam: "UPDATE exams SET revision = revision + 1 WHERE owner = ? AND id = ?",
  note: "INSERT INTO notes (owner, id, title, subject, problem, solution, answer, blank_answers, created_at, updated_at, revision) VALUES (?, ?, '', '', ?, '', ?, CAST(? AS jsonb), ?, ?, 1)",
  noteWithoutCast: "INSERT INTO notes (owner, id, title, subject, problem, solution, answer, blank_answers, created_at, updated_at, revision) VALUES (?, ?, '', '', ?, '', ?, ?, ?, ?, 1)",
  question: "INSERT INTO exam_questions (owner, exam_id, note_id, position) SELECT ?, ?, ?, (SELECT CASE WHEN COUNT(*) < 200 AND COALESCE(MAX(position), 0) < 999 THEN COALESCE(MAX(position), 0) + 1 END FROM exam_questions WHERE owner = ? AND exam_id = ?) WHERE NOT EXISTS (SELECT 1 FROM exam_questions WHERE owner = ? AND exam_id = ? AND note_id = ?)",
  term: "INSERT INTO glossary (owner, id, word, normalized, definition, revision) VALUES (?, ?, ?, ?, ?, 1)",
};

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// crypto.randomUUID를 호출 순서대로 uuid(1), uuid(2), …를 돌려주게 고정한다.
function stubUuids() {
  let count = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => uuid(++count) as ReturnType<typeof crypto.randomUUID>);
}

function draftWith(proposal: Omit<Draft["proposal"], "terms">, terms: Draft["proposal"]["terms"] = []): Draft {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    revision: 2,
    updatedAt,
    messages: [],
    source: "세포 단원 메모",
    image: null,
    proposal: { ...proposal, terms },
    job: null,
    receipt: null,
  };
}

function fakeStore(postgres: boolean) {
  const query = vi.fn<Query>(async () => []);
  const batch = vi.fn<Batch>(async () => {});
  return { query, batch, store: assistantStore(query, batch, postgres) };
}

function oneLine(steps: Statement[]) {
  return steps.map(({ sql: text, args }) => ({ sql: text.replace(/\s+/g, " "), args }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("assistantStore commit (DB 없음)", () => {
  it("초안 갱신 → 강의 → 새 시험 → 문제마다 노트·시험 문항 순서로 문장을 만들고 receipt에 고른 항목 수를 적는다", async () => {
    stubUuids();
    const draft = draftWith({
      lecture: { title: "세포 생물학", description: "1주차", body: "# 1장\n세포는 생명의 단위다.", selected: true },
      problems: [
        { problem: "세포의 에너지 공장은 ()이다.", answer: "", blankAnswers: ["미토콘드리아"], aiAnswer: false, aiBlankAnswers: [false], selected: true },
        { problem: "세포막의 주성분은?", answer: "인지질", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      ],
      exam: { title: "중간고사", date: "2026-12-15" },
    });
    const receipt = { lecture: true, problems: 2, exams: true };
    const { query, batch, store } = fakeStore(true);

    const result = await store.commit(owner, draft);

    // uuid(1) 시험, uuid(2) 강의, uuid(3)·uuid(4) 강의 블록, uuid(5)·uuid(6) 노트 순서로 만들어진다.
    const content = JSON.stringify([
      { id: uuid(3), kind: "heading", text: "1장" },
      { id: uuid(4), kind: "text", text: "세포는 생명의 단위다." },
    ]);
    expect(result).toEqual({ ...draft, receipt });
    expect(query).not.toHaveBeenCalled();
    expect(batch).toHaveBeenCalledTimes(1);
    expect(oneLine(batch.mock.calls[0][0])).toEqual([
      { sql: sql.draft, args: [1, JSON.stringify({ ...draft, receipt }), "중간고사", 2, updatedAt, "저장 완료", owner, draft.id] },
      { sql: sql.course, args: [owner, uuid(2), "세포 생물학", "1주차", content] },
      { sql: sql.newExam, args: [owner, uuid(1), "중간고사", "2026-12-15", uuid(2)] },
      { sql: sql.note, args: [owner, uuid(5), "세포의 에너지 공장은 ()이다.", "", "[\"미토콘드리아\"]", updatedAt, updatedAt] },
      { sql: sql.question, args: [owner, uuid(1), uuid(5), owner, uuid(1), owner, uuid(1), uuid(5)] },
      { sql: sql.note, args: [owner, uuid(6), "세포막의 주성분은?", "인지질", "[]", updatedAt, updatedAt] },
      { sql: sql.question, args: [owner, uuid(1), uuid(6), owner, uuid(1), owner, uuid(1), uuid(6)] },
    ]);
  });

  it("고르지 않은 문제와 강의는 문장에서 빠지고, 시험이 없으면 시험 문항도 만들지 않는다", async () => {
    stubUuids();
    const draft = draftWith({
      lecture: { title: "고르지 않은 강의", description: "", body: "본문", selected: false },
      problems: [
        { problem: "첫 문제", answer: "가", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
        { problem: "고르지 않은 문제", answer: "나", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: false },
        { problem: "셋째 문제", answer: "다", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      ],
      exam: null,
    });
    const receipt = { lecture: false, problems: 2, exams: false };
    const { batch, store } = fakeStore(true);

    const result = await store.commit(owner, draft);

    // 초안 제목은 고르지 않은 강의의 제목에서 온다(draftTitle은 선택 여부를 보지 않는다).
    expect(result.receipt).toEqual(receipt);
    expect(oneLine(batch.mock.calls[0][0])).toEqual([
      { sql: sql.draft, args: [1, JSON.stringify({ ...draft, receipt }), "고르지 않은 강의", 2, updatedAt, "저장 완료", owner, draft.id] },
      { sql: sql.note, args: [owner, uuid(1), "첫 문제", "가", "[]", updatedAt, updatedAt] },
      { sql: sql.note, args: [owner, uuid(2), "셋째 문제", "다", "[]", updatedAt, updatedAt] },
    ]);
  });

  it("기존 시험은 revision만 올리고, 기존 문제는 노트를 만들지 않고 시험 문항만 잇는다", async () => {
    stubUuids();
    const examId = "22222222-2222-4222-8222-222222222222";
    const noteId = "33333333-3333-4333-8333-333333333333";
    const draft = draftWith({
      lecture: null,
      problems: [
        { problem: "기존 문제", answer: "가", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], existingId: noteId, selected: true },
        { problem: "새 문제", answer: "나", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      ],
      exam: { title: "기말고사", date: "2026-12-20", existingId: examId },
    });
    const receipt = { lecture: false, problems: 2, exams: true };
    const { batch, store } = fakeStore(true);

    const result = await store.commit(owner, draft);

    expect(result.receipt).toEqual(receipt);
    expect(oneLine(batch.mock.calls[0][0])).toEqual([
      { sql: sql.draft, args: [1, JSON.stringify({ ...draft, receipt }), "기말고사", 2, updatedAt, "저장 완료", owner, draft.id] },
      { sql: sql.existingExam, args: [owner, examId] },
      { sql: sql.question, args: [owner, examId, noteId, owner, examId, owner, examId, noteId] },
      { sql: sql.note, args: [owner, uuid(1), "새 문제", "나", "[]", updatedAt, updatedAt] },
      { sql: sql.question, args: [owner, examId, uuid(1), owner, examId, owner, examId, uuid(1)] },
    ]);
  });

  it("postgres가 false면 노트의 blank_answers 자리는 CAST 없이 ? 하나다", async () => {
    stubUuids();
    const draft = draftWith({ lecture: null, problems: [{ problem: "()는 둥글다", answer: "", blankAnswers: ["지구"], aiAnswer: false, aiBlankAnswers: [false], selected: true }], exam: null });
    const { batch, store } = fakeStore(false);

    await store.commit(owner, draft);

    expect(oneLine(batch.mock.calls[0][0])[1]).toEqual({
      sql: sql.noteWithoutCast,
      args: [owner, uuid(1), "()는 둥글다", "", "[\"지구\"]", updatedAt, updatedAt],
    });
  });

  // 덮어쓰기(ON CONFLICT)가 없어야 확인과 저장 사이에 같은 용어가 들어온 경우 전체가 되돌아간다.
  it("용어: 내 사전에 있는 낱말만 확인해 건너뛰고, 새 용어만 덮어쓰기 없이 넣는다", async () => {
    stubUuids();
    const draft = draftWith({ lecture: null, problems: [], exam: null }, [
      { word: "DNA", definition: "유전 물질", aiDefinition: false, selected: true },
      { word: "세포", definition: "기본 단위", aiDefinition: false, selected: true },
      { word: "고르지 않음", definition: "x", aiDefinition: false, selected: false },
    ]);
    const { query, batch, store } = fakeStore(true);
    query.mockResolvedValueOnce([{ normalized: "세포" }]);

    const result = await store.commit(owner, draft);

    expect(oneLine(query.mock.calls.map(([step]) => step))).toEqual([
      { sql: "SELECT normalized FROM glossary WHERE owner = ? AND normalized IN (?, ?)", args: [owner, "dna", "세포"] },
    ]);
    expect(result.receipt).toEqual({ lecture: false, problems: 0, exams: false, terms: 1, skippedTerms: 1 });
    // 첫 문장은 초안 갱신이다.
    expect(oneLine(batch.mock.calls[0][0]).slice(1)).toEqual([{ sql: sql.term, args: [owner, uuid(1), "DNA", "dna", "유전 물질"] }]);
  });

  it("강의 본문의 `#` 제목 줄은 155블록까지만 제목 블록이 되고, 나머지 줄은 마지막 본문 블록에 남는다", async () => {
    stubUuids();
    const body = Array.from({ length: 160 }, (_, index) => `# 제목 ${index + 1}`).join("\n");
    const draft = draftWith({ lecture: { title: "긴 강의", description: "", body, selected: true }, problems: [], exam: null });
    const { batch, store } = fakeStore(true);

    await store.commit(owner, draft);

    const course = batch.mock.calls[0][0][1];
    const blocks = JSON.parse(String(course.args[4])) as { id: string; kind: string; text: string }[];
    expect(blocks).toHaveLength(156);
    expect(blocks[0]).toEqual({ id: uuid(2), kind: "heading", text: "제목 1" });
    expect(blocks[154]).toEqual({ id: uuid(156), kind: "heading", text: "제목 155" });
    expect(blocks[155]).toEqual({ id: uuid(157), kind: "text", text: "# 제목 156\n# 제목 157\n# 제목 158\n# 제목 159\n# 제목 160" });
  });
});

// SPEC-ASSIST-002: 채움 표시는 초안(assistant_drafts.state)에만 남고, 일괄 저장이 쓰는 표에는 들어가지 않는다.
describe("assistantStore commit: 채움 표시는 초안 상태에만 남는다", () => {
  const marked = () => draftWith({
    lecture: { title: "세포 생물학", description: "1주차", body: "# 1장\n세포는 생명의 단위다.", selected: true },
    problems: [
      { problem: "세포의 에너지 공장은 ()이다.", answer: "", blankAnswers: ["미토콘드리아"], aiAnswer: false, aiBlankAnswers: [true], selected: true },
      { problem: "세포막의 주성분은?", answer: "인지질", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [], selected: true },
    ],
    exam: { title: "중간고사", date: "2026-12-15" },
  }, [{ word: "세포", definition: "기본 단위", aiDefinition: true, selected: true }]);

  const unmarked = (draft: Draft): Draft => ({
    ...draft,
    proposal: {
      ...draft.proposal,
      problems: draft.proposal.problems.map((problem) => ({ ...problem, aiAnswer: false, aiBlankAnswers: problem.blankAnswers.map(() => false) })),
      terms: draft.proposal.terms.map((term) => ({ ...term, aiDefinition: false })),
    },
  });

  async function statementsOf(draft: Draft) {
    stubUuids();
    const { batch, store } = fakeStore(true);
    await store.commit(owner, draft);
    vi.restoreAllMocks();
    return oneLine(batch.mock.calls[0][0]);
  }

  it("강의·시험·노트·시험 문항·용어사전 문장은 표시가 없는 초안과 똑같고, 표시 이름은 어느 문장에도 없다", async () => {
    const [first, ...rest] = await statementsOf(marked());
    const plain = await statementsOf(unmarked(marked()));

    expect(first.sql).toBe(sql.draft);
    expect(rest.map((step) => step.sql)).toEqual([sql.course, sql.newExam, sql.note, sql.question, sql.note, sql.question, sql.term]);
    expect(rest).toEqual(plain.slice(1));
    for (const step of rest) expect(JSON.stringify(step)).not.toMatch(/aiAnswer|aiBlankAnswers|aiDefinition/);
  });

  it("초안 상태(assistant_drafts)에는 표시가 그대로 남는다", async () => {
    const [first] = await statementsOf(marked());

    const state = JSON.parse(String(first.args[1])) as Draft;
    expect(state.proposal.problems.map((problem) => [problem.aiAnswer, problem.aiBlankAnswers])).toEqual([[false, [true]], [true, []]]);
    expect(state.proposal.terms.map((term) => term.aiDefinition)).toEqual([true]);
  });
});

// 채움 표시가 생기기 전에 저장한 초안(DB의 JSON)은 모든 값을 AI가 채우지 않은 것으로 읽는다.
describe("assistantStore get (이전 초안 읽기)", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const legacy = {
    id, revision: 2, updatedAt, messages: [], source: "세포 단원 메모", image: null, job: null, receipt: null,
    proposal: {
      lecture: null,
      exam: null,
      problems: [
        { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], selected: true },
        { problem: "수도는?", answer: "서울", blankAnswers: [], selected: false },
      ],
    },
  };

  it("용어 칸과 채움 표시가 없던 때 저장한 초안도 오류 없이 읽고, 표시는 모두 꺼진 값으로 채운다", async () => {
    const { query, store } = fakeStore(true);
    query.mockResolvedValueOnce([{ state: JSON.stringify(legacy) }]);

    const draft = await store.get(owner, id);

    expect(draft?.proposal.terms).toEqual([]);
    expect(draft?.proposal.problems).toEqual([
      { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, false], selected: true },
      { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: false },
    ]);
  });

  it("표시를 갖춘 초안은 표시를 그대로 읽는다", async () => {
    const stored = draftWith({
      lecture: null,
      problems: [{ problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"], aiAnswer: false, aiBlankAnswers: [true], selected: true }],
      exam: null,
    }, [{ word: "세포", definition: "기본 단위", aiDefinition: true, selected: true }]);
    const { query, store } = fakeStore(true);
    query.mockResolvedValueOnce([{ state: JSON.stringify(stored) }]);

    expect(await store.get(owner, stored.id)).toEqual(stored);
  });

  it("초안이 없으면 null이다", async () => {
    const { store } = fakeStore(true);

    expect(await store.get(owner, id)).toBeNull();
  });
});
