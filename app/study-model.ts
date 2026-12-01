import { z } from "zod";

// guid()는 버전 비트를 따지지 않는 8-4-4-4-12 형식 검사다. zod 3의 uuid()와 같은 범위를 유지한다.
export const idSchema = z.guid();
export const revisionSchema = z.number().int().positive();
const title = z.string().trim().min(1).max(120);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    && value >= "1900-01-01" && value <= "9999-12-31";
});

export const courseFields = z.object({
  title,
  description: z.string().trim().max(2000),
});

export const examFields = z.object({
  title,
  date,
  courseId: idSchema.nullable(),
  noteIds: z.array(idSchema).max(200).refine((ids) => new Set(ids).size === ids.length),
  questionNumbers: z.array(z.number().int().min(1).max(999)).max(200),

});

export type CourseFields = z.infer<typeof courseFields>;
export type ExamFields = z.infer<typeof examFields>;
export type Course = CourseFields & { id: string; revision: number };
export type Exam = ExamFields & { id: string; revision: number };
export type Study = { courses: Course[]; exams: Exam[] };

export function examDate(date: string) {
  return date.replaceAll("-", ". ") + ".";
}
