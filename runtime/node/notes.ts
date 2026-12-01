import { createSchema, keySchema, updateSchema } from "../notes-validation";
import { conflict, readBody, respond, unauthorized } from "../http";
import { and, desc, eq, max, count, sql } from "drizzle-orm";
import { getDb, hasPgCode } from "../../db/postgres";
import { exams, examQuestions, notes } from "../../db/postgres/schema";
import { getNotebookUser } from "./auth";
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
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const items = await getDb().select(columns).from(notes)
    .where(eq(notes.owner, user.userId)).orderBy(desc(notes.updatedAt));
  return respond({ notes: items });
}

class ExamFull extends Error {}

export async function POST(request: Request) {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const input = createSchema.safeParse(await readBody(request, 349999));
  if (!input.success || !validAnswers(input.data)) return invalid();

  const now = Date.now();
  const db = getDb();
  const owner = user.userId;
  const { examId, ...fields } = input.data;
  const values = { ...fields, owner, createdAt: now, updatedAt: now, revision: 1 };

  try {
    if (examId) {
      const outcome = await db.transaction(async (tx) => {
        const [exam] = await tx.select({ id: exams.id }).from(exams)
          .where(and(eq(exams.owner, owner), eq(exams.id, examId))).for("update");
        if (!exam) return { error: "연결할 시험을 찾을 수 없어요. 시험을 다시 선택해 주세요." };

        const [created] = await tx.insert(notes).values(values).onConflictDoNothing().returning(columns);
        if (!created) return {};
        const [positions] = await tx.select({ used: count(), last: max(examQuestions.position) }).from(examQuestions)
          .where(and(eq(examQuestions.owner, owner), eq(examQuestions.examId, examId)));
        if (positions.used >= 200 || (positions.last ?? 0) >= 999) throw new ExamFull();
        await tx.insert(examQuestions).values({ owner, examId, noteId: fields.id, position: (positions.last ?? 0) + 1 });
        await tx.update(exams).set({ revision: sql`${exams.revision} + 1` })
          .where(and(eq(exams.owner, owner), eq(exams.id, examId)));
        return { note: created };
      });
      if (outcome.error) return respond({ error: outcome.error }, 409);
      if (outcome.note) return respond({ note: outcome.note }, 201);
    } else {
      const [created] = await db.insert(notes).values(values).onConflictDoNothing().returning(columns);
      if (created) return respond({ note: created }, 201);
    }
  } catch (error) {
    if (error instanceof ExamFull) return respond({ error: "이 시험에 더 이상 문제를 추가할 수 없어요." }, 409);
    if (examId && hasPgCode(error, "23503")) return conflict();
    throw error;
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
  const user = await getNotebookUser();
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
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const input = keySchema.safeParse(await readBody(request, 349999));
  if (!input.success) return invalid();

  const { id, revision } = input.data;
  const [removed] = await getDb().delete(notes)
    .where(and(eq(notes.owner, user.userId), eq(notes.id, id), eq(notes.revision, revision)))
    .returning({ id: notes.id });
  return removed ? respond({ id: removed.id }) : conflict();
}
