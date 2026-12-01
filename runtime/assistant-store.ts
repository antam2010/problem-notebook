import { draftTitle, type Draft, type DraftSummary } from "../app/assistant-model";
import { termKey } from "../app/glossary-model";

export type Statement = { sql: string; args: (string | number)[] };
export type Query = (statement: Statement) => Promise<Record<string, unknown>[]>;
export type Batch = (statements: Statement[]) => Promise<void>;
export type Store = ReturnType<typeof assistantStore>;
export const statement = (sql: string, ...args: Statement["args"]): Statement => ({ sql, args });

function lectureContent(body: string) {
  const blocks: { id: string; kind: "text" | "heading"; text: string }[] = [];
  let lines: string[] = [];
  const append = (kind: "text" | "heading", text: string) => {
    if (text) blocks.push({ id: crypto.randomUUID(), kind, text });
  };
  for (const line of body.split("\n")) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line.trim());
    if (heading && blocks.length < 155) {
      append("text", lines.join("\n").trim());
      lines = [];
      append("heading", heading[1].trim());
    } else lines.push(line);
  }
  append("text", lines.join("\n").trim());
  return JSON.stringify(blocks);
}

export function assistantStore(query: Query, batch: Batch, postgres = false) {
  const decode = (row: Record<string, unknown>): Draft => {
    const draft: Draft = JSON.parse(String(row.state));
    // 용어 칸이 생기기 전에 저장한 초안은 빈 목록으로 읽는다.
    draft.proposal.terms ??= [];
    return draft;
  };

  async function get(owner: string, id: string) {
    const [row] = await query(statement("SELECT state FROM assistant_drafts WHERE owner = ? AND id = ?", owner, id));
    return row ? decode(row) : null;
  }

  async function list(owner: string): Promise<DraftSummary[]> {
    const rows = await query(statement(
      "SELECT id, title, revision, updated_at, status FROM assistant_drafts WHERE owner = ? ORDER BY updated_at DESC LIMIT 50", owner,
    ));
    return rows.map((row) => ({
      id: String(row.id), title: String(row.title), revision: Number(row.revision), updatedAt: Number(row.updated_at), status: String(row.status),
    }));
  }

  // 대화(초안)만 지운다. 일괄 저장으로 이미 만든 강의·문제·시험·용어는 건드리지 않는다.
  async function remove(owner: string, id: string) {
    const rows = await query(statement("DELETE FROM assistant_drafts WHERE owner = ? AND id = ? RETURNING id", owner, id));
    return rows.length > 0;
  }

  function values(draft: Draft) {
    return [JSON.stringify(draft), draftTitle(draft), draft.revision, draft.updatedAt,
      draft.receipt ? "저장 완료" : draft.job?.state === "queued" || draft.job?.state === "running" ? "초안 만드는 중" : "작성 중"];
  }

  async function save(owner: string, draft: Draft) {
    const row = draft.revision === 1 ? await query(statement(
      "INSERT INTO assistant_drafts (state, title, revision, updated_at, status, owner, id) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id",
      ...values(draft), owner, draft.id,
    )) : await query(statement(
      "UPDATE assistant_drafts SET state = ?, title = ?, revision = ?, updated_at = ?, status = ? WHERE owner = ? AND id = ? AND revision = ? RETURNING id",
      ...values(draft), owner, draft.id, draft.revision - 1,
    ));
    return row.length > 0;
  }

  async function commit(owner: string, draft: Draft) {
    const { proposal } = draft;
    const problems = proposal.problems.filter((problem) => problem.selected);
    const lecture = proposal.lecture?.selected ? proposal.lecture : null;
    const exam = proposal.exam;
    const examId = exam?.existingId || (exam && crypto.randomUUID());
    const lectureId = lecture && crypto.randomUUID();
    const terms = proposal.terms.filter((term) => term.selected);
    const found = terms.length ? await query(statement(
      `SELECT normalized FROM glossary WHERE owner = ? AND normalized IN (${terms.map(() => "?").join(", ")})`,
      owner, ...terms.map((term) => termKey(term.word)),
    )) : [];
    const existing = new Set(found.map((row) => String(row.normalized)));
    // 이미 있는 용어는 덮어쓰지 않고 건너뛴다.
    const added = terms.filter((term) => !existing.has(termKey(term.word)));
    const next: Draft = { ...draft, receipt: { lecture: !!lecture, problems: problems.length, exams: !!exam,
      ...(terms.length ? { terms: added.length, skippedTerms: terms.length - added.length } : {}) } };
    const steps = [statement(
      "UPDATE assistant_drafts SET state = CASE WHEN revision = ? THEN ? ELSE NULL END, title = ?, revision = ?, updated_at = ?, status = ? WHERE owner = ? AND id = ?",
      draft.revision - 1, ...values(next), owner, draft.id,
    )];
    if (lecture && lectureId) steps.push(statement(
      "INSERT INTO courses (owner, id, title, description, content, revision) VALUES (?, ?, ?, ?, ?, 1)",
      owner, lectureId, lecture.title, lecture.description, lectureContent(lecture.body),
    ));
    if (exam && examId) {
      if (exam.existingId) {
        steps.push(statement("UPDATE exams SET revision = revision + 1 WHERE owner = ? AND id = ?", owner, examId));
      } else {
        steps.push(statement("INSERT INTO exams (owner, id, title, exam_date, course_id, revision) VALUES (?, ?, ?, ?, NULLIF(?, ''), 1)",
          owner, examId, exam.title, exam.date, lectureId || ""));
      }
    }
    for (const problem of problems) {
      const noteId = problem.existingId ?? crypto.randomUUID();
      if (!problem.existingId) steps.push(statement(
        `INSERT INTO notes (owner, id, title, subject, problem, solution, answer, blank_answers, created_at, updated_at, revision)
         VALUES (?, ?, '', '', ?, '', ?, ${postgres ? "CAST(? AS jsonb)" : "?"}, ?, ?, 1)`,
        owner, noteId, problem.problem, problem.answer, JSON.stringify(problem.blankAnswers), draft.updatedAt, draft.updatedAt,
      ));
      if (examId) steps.push(statement(
        `INSERT INTO exam_questions (owner, exam_id, note_id, position)
         SELECT ?, ?, ?, (SELECT CASE WHEN COUNT(*) < 200 AND COALESCE(MAX(position), 0) < 999
             THEN COALESCE(MAX(position), 0) + 1 END FROM exam_questions WHERE owner = ? AND exam_id = ?)
         WHERE NOT EXISTS (SELECT 1 FROM exam_questions WHERE owner = ? AND exam_id = ? AND note_id = ?)`,
        owner, examId, noteId, owner, examId, owner, examId, noteId,
      ));
    }
    // @MX:NOTE: [AUTO] ON CONFLICT를 붙이지 않는다. 확인과 저장 사이에 같은 용어가 들어오면 전체를 되돌려야 receipt의 숫자가 실제로 쓴 것과 맞는다.
    for (const term of added) steps.push(statement(
      "INSERT INTO glossary (owner, id, word, normalized, definition, revision) VALUES (?, ?, ?, ?, ?, 1)",
      owner, crypto.randomUUID(), term.word, termKey(term.word), term.definition,
    ));
    await batch(steps);
    return next;
  }

  return { get, list, save, commit, remove };
}
