import { foreignKey, uniqueIndex, index, bigint, integer, jsonb, primaryKey, pgTable, text } from "drizzle-orm/pg-core";

export const notes = pgTable("notes", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  title: text("title").notNull().default(""),
  subject: text("subject").notNull().default(""),
  problem: text("problem").notNull(),
  solution: text("solution").notNull().default(""),
  answer: text("answer").notNull().default(""),
  blankAnswers: jsonb("blank_answers").$type<string[]>().notNull().default([]),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  index("notes_owner_updated").on(table.owner, table.updatedAt),
]);

export const courses = pgTable("courses", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  content: text("content").notNull().default("[]"),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
]);

export const exams = pgTable("exams", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  courseId: text("course_id"),
  title: text("title").notNull(),
  date: text("exam_date").notNull(),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  foreignKey({ columns: [table.owner, table.courseId], foreignColumns: [courses.owner, courses.id] }).onDelete("restrict"),
  index("exams_owner_date").on(table.owner, table.date),
  index("exams_owner_course").on(table.owner, table.courseId),
]);

export const examQuestions = pgTable("exam_questions", {
  owner: text("owner").notNull(),
  examId: text("exam_id").notNull(),
  noteId: text("note_id").notNull(),
  position: integer("position").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.examId, table.noteId] }),
  foreignKey({ columns: [table.owner, table.examId], foreignColumns: [exams.owner, exams.id] }).onDelete("cascade"),
  foreignKey({ columns: [table.owner, table.noteId], foreignColumns: [notes.owner, notes.id] }).onDelete("cascade"),
  uniqueIndex("exam_questions_position").on(table.owner, table.examId, table.position),
  index("exam_questions_note").on(table.owner, table.noteId),
]);

export const glossary = pgTable("glossary", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  word: text("word").notNull(),
  normalized: text("normalized").notNull(),
  definition: text("definition").notNull(),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  uniqueIndex("glossary_word_per_owner").on(table.owner, table.normalized),
]);

export const assistantDrafts = pgTable("assistant_drafts", {
  owner: text("owner").notNull(),
  id: text("id").notNull(),
  state: text("state").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull(),
  revision: integer("revision").notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  index("assistant_drafts_owner_updated").on(table.owner, table.updatedAt),
]);

// 계정마다 기본값에서 바꾼 AI 지시문만 둔다. 지시문은 AI를 쓰는 Node 런타임 전용이라 db/schema.ts(D1)에는 두지 않는다.
export const assistantPrompts = pgTable("assistant_prompts", {
  owner: text("owner").notNull(),
  moduleId: text("module_id").notNull(),
  prompt: text("prompt").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.moduleId] }),
]);

// 로그인 표는 Node 런타임 전용이다. Sites는 ChatGPT 인증을 쓰므로 db/schema.ts(D1)에는 두지 않는다.
// users.id가 데이터 표의 owner 값이 된다. 첫 계정의 id는 로그인 도입 전 값인 "owner"다.
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: bigint("locked_until", { mode: "number" }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
}, (table) => [
  index("sessions_user").on(table.userId),
]);

// 계정마다 관리자가 정한 허용 모델 목록(순서가 있고 첫 항목이 기본 선택)과 사용자가 고른 모델. 설정이 없는 계정은 행이 없다.
// 모델 선택은 AI를 쓰는 Node 런타임 전용이라 db/schema.ts(D1)에는 두지 않는다.
// 목록은 jsonb가 아니라 text[]다. 원시 SQL로 넣은 jsonb 배열은 jsonb 문자열로 저장될 수 있어(runtime/node/assistant.db.test.ts 머리 주석) 읽는 쪽마다 모양이 달라진다.
export const assistantModels = pgTable("assistant_models", {
  owner: text("owner").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  allowed: text("allowed").array().notNull(),
  selected: text("selected"),
});

export const lectureDrafts = pgTable("lecture_drafts", {
  owner: text("owner").notNull(),
  id: text("id").notNull(),
  slot: integer("slot").notNull(),
  version: integer("version").notNull(),
  revision: integer("revision"),
  updated: bigint("updated", { mode: "number" }).notNull(),
  title: text("title").notNull(),
  payload: text("payload").notNull(),
}, table => [primaryKey({ columns: [table.owner, table.id, table.slot] })]);
