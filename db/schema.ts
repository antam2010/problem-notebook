import { foreignKey, uniqueIndex, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const notes = sqliteTable("notes", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  title: text("title").notNull(),
  subject: text("subject").notNull(),
  problem: text("problem").notNull(),
  solution: text("solution").notNull(),
  answer: text("answer").notNull().default(""),
  blankAnswers: text("blank_answers", { mode: "json" }).$type<string[]>().notNull().default([]),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  index("notes_owner_updated").on(table.owner, table.updatedAt),
]);

export const courses = sqliteTable("courses", {
  id: text("id").notNull(),
  owner: text("owner").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  content: text("content").notNull().default("[]"),
  revision: integer("revision").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
]);

export const exams = sqliteTable("exams", {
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

export const examQuestions = sqliteTable("exam_questions", {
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

export const glossary = sqliteTable("glossary", {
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

export const assistantDrafts = sqliteTable("assistant_drafts", {
  owner: text("owner").notNull(),
  id: text("id").notNull(),
  state: text("state").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull(),
  revision: integer("revision").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  index("assistant_drafts_owner_updated").on(table.owner, table.updatedAt),
]);

export const lectureDrafts = sqliteTable("lecture_drafts", {
  owner: text("owner").notNull(),
  id: text("id").notNull(),
  slot: integer("slot").notNull(),
  version: integer("version").notNull(),
  revision: integer("revision"),
  updated: integer("updated").notNull(),
  title: text("title").notNull(),
  payload: text("payload").notNull(),
}, table => [primaryKey({ columns: [table.owner, table.id, table.slot] })]);
