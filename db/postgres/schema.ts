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
