import { createSchema, keySchema, updateSchema } from "../notes-validation";
import { conflict, readBody, respond, unauthorized } from "../http";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../../db";
import { exams, examQuestions, notes } from "../../db/schema";
import { getChatGPTUser } from "../../app/chatgpt-auth";
import { validAnswers } from "../../app/note";

const columns = {
  id: notes.id,
  title: notes.title,
  problem: notes.problem,
  solution: notes.solution,
  answer: notes.answer,
  blankAnswers: notes.blankAnswers,
  createdAt: notes.createdAt,
  updatedAt: notes.updatedAt,
  revision: notes.revision,
};

const invalid = () => respond({ error: "입력 내용과 글자 수를 확인해 주세요." }, 400);

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const items = await getDb().select(columns).from(notes)
    .where(eq(notes.owner, user.userId)).orderBy(desc(notes.updatedAt));
  return respond({ notes: items });
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = createSchema.safeParse(await readBody(request, 349999));
  if (!input.success || !validAnswers(input.data)) return invalid();

  const now = Date.now();
  const db = getDb();
  const owner = user.userId;
  const { examId, ...fields } = input.data;
  const values = { title: "", subject: "", solution: "", ...fields, owner, createdAt: now, updatedAt: now, revision: 1 };

  try {
    if (examId) {
      const [[created]] = await db.batch([
        db.insert(notes).values(values).returning(columns),
        db.insert(examQuestions).select(sql`SELECT ${owner}, ${examId}, ${fields.id},
            CASE WHEN COUNT(*) < 200 AND COALESCE(MAX(position), 0) < 999
              THEN COALESCE(MAX(position), 0) + 1 END
          FROM exam_questions WHERE owner = ${owner} AND exam_id = ${examId}`),
        db.update(exams).set({ revision: sql`${exams.revision} + 1` })
          .where(and(eq(exams.owner, owner), eq(exams.id, examId))),
      ]);
      return respond({ note: created }, 201);
    }

    const [created] = await db.insert(notes).values(values).onConflictDoNothing().returning(columns);
    if (created) return respond({ note: created }, 201);
  } catch (error) {
    if (!examId) throw error;
    const diagnostic = error instanceof Error ? [error.message, error.cause instanceof Error ? error.cause.message : ""].join(" ") : "";
    if (diagnostic.includes("FOREIGN KEY constraint failed")) {
      return respond({ error: "연결할 시험을 찾을 수 없어요. 시험을 다시 선택해 주세요." }, 409);
    }
    if (diagnostic.includes("NOT NULL constraint failed: exam_questions.position")) {
      return respond({ error: "이 시험에 더 이상 문제를 추가할 수 없어요." }, 409);
    }
    if (!diagnostic.includes("UNIQUE constraint failed: notes.owner, notes.id")) throw error;
  }

  const [previous] = await db.select(columns).from(notes).where(and(
    eq(notes.owner, user.userId), eq(notes.id, input.data.id),
  ));
  if (previous?.revision === 1 && previous.problem === fields.problem && previous.answer === fields.answer &&
      JSON.stringify(previous.blankAnswers) === JSON.stringify(fields.blankAnswers)) {
    if (examId) {
      const [link] = await db.select({ examId: examQuestions.examId }).from(examQuestions).where(and(
        eq(examQuestions.owner, owner), eq(examQuestions.noteId, fields.id), eq(examQuestions.examId, examId),
      ));
      if (!link) return conflict();
    }
    return respond({ note: previous });
  }
  return conflict();
}

export async function PATCH(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = updateSchema.safeParse(await readBody(request, 349999));
  if (!input.success || !validAnswers(input.data)) return invalid();

  const { id, revision, ...fields } = input.data;
  const [note] = await getDb().update(notes).set({
    ...fields, updatedAt: Date.now(), revision: revision + 1,
  }).where(and(eq(notes.owner, user.userId), eq(notes.id, id), eq(notes.revision, revision)))
    .returning(columns);
  return note ? respond({ note }) : conflict();
}

export async function DELETE(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = keySchema.safeParse(await readBody(request, 349999));
  if (!input.success) return invalid();

  const { id, revision } = input.data;
  const [removed] = await getDb().delete(notes)
    .where(and(eq(notes.owner, user.userId), eq(notes.id, id), eq(notes.revision, revision)))
    .returning({ id: notes.id });
  return removed ? respond({ id: removed.id }) : conflict();
}
