import { key, writeInput } from "../study-validation";
import { conflict, readBody, respond, unauthorized } from "../http";
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb } from "../../db";
import { courses, exams, examQuestions } from "../../db/schema";
import { getChatGPTUser } from "../../app/chatgpt-auth";
import { idSchema } from "../../app/study-model";

import { decodeBlocks, documentBytes } from "../../app/lecture-model";

const courseColumns = { id: courses.id, title: courses.title, description: courses.description, revision: courses.revision };
const examColumns = { id: exams.id, title: exams.title, date: exams.date, courseId: exams.courseId, revision: exams.revision };

const invalid = () => respond({ error: "이름, 시험 날짜 또는 연결한 문제를 확인해 주세요." }, 400);
const changedLinks = () => respond({ error: "연결한 강의나 문제를 찾을 수 없어요. 목록을 확인해 주세요." }, 409);

function containsError(error: unknown, message: string): boolean {
  return error instanceof Error && (
    error.message.includes(message) || containsError(error.cause, message)
  );
}

export async function GET(request?: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const owner = user.userId;
  const db = getDb();
  const courseId = request && new URL(request.url).searchParams.get("lecture");
  if (courseId != null) {
    if (!idSchema.safeParse(courseId).success) return invalid();
    const [record] = await db.select({ ...courseColumns, content: courses.content })
      .from(courses).where(and(eq(courses.owner, owner), eq(courses.id, courseId)));
    if (!record) return respond({ error: "강의 기록을 찾을 수 없어요." }, 404);
    const { content, ...course } = record;
    return respond({ record: { ...course, blocks: decodeBlocks(content) } });
  }
  const [courseList, examList, links] = await db.batch([
    db.select(courseColumns).from(courses).where(eq(courses.owner, owner)).orderBy(asc(courses.title)),
    db.select(examColumns).from(exams).where(eq(exams.owner, owner)).orderBy(desc(exams.date), asc(exams.title)),
    db.select({ examId: examQuestions.examId, noteId: examQuestions.noteId, position: examQuestions.position }).from(examQuestions)
      .where(eq(examQuestions.owner, owner)).orderBy(asc(examQuestions.position)),
  ]);
  const linksByExam = new Map<string, { noteIds: string[]; questionNumbers: number[] }>();
  for (const { examId, noteId, position } of links) {
    const examLinks = linksByExam.get(examId) ?? { noteIds: [], questionNumbers: [] };
    examLinks.noteIds.push(noteId);
    examLinks.questionNumbers.push(position);
    linksByExam.set(examId, examLinks);
  }
  return respond({
    courses: courseList,
    exams: examList.map((exam) => ({ ...exam, ...(linksByExam.get(exam.id) ?? { noteIds: [], questionNumbers: [] }) })),
  });
}

function selectQuestions(owner: string, examId: string, links: [string, number][], condition: SQL) {
  return sql`SELECT ${owner}, ${examId}, json_extract(value, '$[0]'), json_extract(value, '$[1]')
    FROM json_each(${JSON.stringify(links)}) WHERE ${condition}`;
}

async function write(request: Request, update: boolean) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = writeInput.safeParse(await readBody(request, documentBytes + 16000));
  if (!input.success || update !== (input.data.revision !== undefined)) return invalid();

  const db = getDb();
  const owner = user.userId;
  const { id, revision } = input.data;
  if (input.data.entity === "course") {
    const { title, description, blocks } = input.data;
    const content = blocks === undefined ? undefined : JSON.stringify(blocks);
    if (content && new TextEncoder().encode(content).length > documentBytes) {
      return respond({ error: "강의 노트가 너무 길어요. 일부를 다른 강의 노트로 옮겨 주세요." }, 413);
    }
    const values = { title, description, ...(content !== undefined && { content }) };
    if (revision === undefined) {
      const [inserted] = await db.insert(courses).values({ id, owner, ...values, revision: 1 })
        .onConflictDoNothing().returning(courseColumns);
      if (inserted) return respond({ record: inserted }, 201);
      const [existing] = await db.select({ ...courseColumns, content: courses.content }).from(courses)
        .where(and(eq(courses.owner, owner), eq(courses.id, id)));
      if (!existing) return conflict();
      const { content: savedContent, ...record } = existing;
      return record.revision === 1 && record.title === title && record.description === description &&
        (content === undefined || savedContent === content) ? respond({ record }) : conflict();
    }
    const [record] = await db.update(courses).set({ ...values, revision: revision + 1 })
      .where(and(eq(courses.owner, owner), eq(courses.id, id), eq(courses.revision, revision)))
      .returning(courseColumns);
    return record ? respond({ record }) : conflict();
  }

  const { title, date, courseId, noteIds, questionNumbers } = input.data;
  if (noteIds.length !== questionNumbers.length ||
      questionNumbers.some((number, index) => index > 0 && number <= questionNumbers[index - 1])) return invalid();
  const selections = { noteIds, questionNumbers };
  const positions = noteIds.map((noteId, index): [string, number] => [noteId, questionNumbers[index]]);
  const fields = { title, date, courseId };
  try {
    if (revision === undefined) {
      const [[record]] = await db.batch([
        db.insert(exams).values({ id, owner, ...fields, revision: 1 }).returning(examColumns),
        db.insert(examQuestions).select(selectQuestions(owner, id, positions, sql`1 = 1`)),
      ]);
      return respond({ record: { ...record, ...selections } }, 201);
    }

    const matchesRevision = sql`EXISTS (SELECT 1 FROM exams
      WHERE owner = ${owner} AND id = ${id} AND revision = ${revision})`;
    const [, , [record]] = await db.batch([
      db.delete(examQuestions).where(and(
        eq(examQuestions.owner, owner), eq(examQuestions.examId, id), matchesRevision,
      )),
      db.insert(examQuestions).select(selectQuestions(owner, id, positions, matchesRevision)),
      db.update(exams).set({ ...fields, revision: revision + 1 })
        .where(and(eq(exams.owner, owner), eq(exams.id, id), eq(exams.revision, revision)))
        .returning(examColumns),
    ]);
    return record ? respond({ record: { ...record, ...selections } }) : conflict();
  } catch (error) {
    if (containsError(error, "FOREIGN KEY constraint failed")) return changedLinks();
    if (revision === undefined && containsError(error, "UNIQUE constraint failed: exams.owner, exams.id")) {
      const [[existing], links] = await db.batch([
        db.select(examColumns).from(exams).where(and(eq(exams.owner, owner), eq(exams.id, id))),
        db.select({ noteId: examQuestions.noteId, position: examQuestions.position }).from(examQuestions)
          .where(and(eq(examQuestions.owner, owner), eq(examQuestions.examId, id)))
          .orderBy(asc(examQuestions.position)),
      ]);
      return existing?.revision === 1 && existing.title === title && existing.date === date &&
        existing.courseId === courseId && links.length === noteIds.length &&
        links.every((link, index) => link.noteId === noteIds[index] && link.position === questionNumbers[index])
        ? respond({ record: { ...existing, ...selections } }) : conflict();
    }
    throw error;
  }
}

export function POST(request: Request) {
  return write(request, false);
}

export function PATCH(request: Request) {
  return write(request, true);
}

export async function DELETE(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return unauthorized();
  const input = key.safeParse(await readBody(request, documentBytes + 16000));
  if (!input.success) return invalid();
  const { entity: type, id, revision } = input.data;
  const owner = user.userId;
  const table = type === "course" ? courses : exams;
  try {
    const [removed] = await getDb().delete(table)
      .where(and(eq(table.owner, owner), eq(table.id, id), eq(table.revision, revision)))
      .returning({ id: table.id });
    return removed ? respond({ id }) : conflict();
  } catch (error) {
    if (type === "course" && containsError(error, "FOREIGN KEY constraint failed")) {
      return respond({ error: "이 강의에 연결된 시험이 있어요. 시험에서 강의 연결을 먼저 해제해 주세요." }, 409);
    }
    throw error;
  }
}
