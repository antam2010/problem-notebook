import { z } from "zod";

export const blankLimit = 100;

export function blankCount(problem: string) {
  return problem.split("()").length - 1;
}

export const fieldsSchema = z.object({
  problem: z.string().trim().min(1).max(20000).refine((problem) => blankCount(problem) <= blankLimit),
  answer: z.string().trim().max(30000),
  blankAnswers: z.array(z.string().trim().max(1000)).max(blankLimit),
});

export type Fields = z.infer<typeof fieldsSchema>;
export type Note = Fields & {
  id: string;
  title: string;
  solution: string;
  createdAt: number;
  updatedAt: number;
  revision: number;
};

export function validAnswers(fields: Fields) {
  const count = blankCount(fields.problem);
  return count ? !fields.answer && fields.blankAnswers.length === count : fields.blankAnswers.length === 0;
}

export function hasAnswer(note: Note) {
  const count = blankCount(note.problem);
  return count ? note.blankAnswers.some(Boolean) : Boolean(note.answer);
}

export function titleOf(note: Note) {
  const firstLine = note.problem.split("\n", 1)[0];
  return note.title || (firstLine.length > 55 ? firstLine.slice(0, 55) + "…" : firstLine);
}

export function parseProblemPaste(text: string): Fields | null {
  const match = /^\s*문제[ \t]*[:：][ \t]*([\s\S]+?)\r?\n[ \t]*(?:답|정답)[ \t]*[:：][ \t]*([\s\S]+)$/u.exec(text);
  if (!match) return null;
  const problem = match[1].trim();
  const answer = match[2].trim();
  if (!problem || !answer) return null;
  const count = blankCount(problem);
  if (!count) return { problem, answer, blankAnswers: [] };

  const numbered = answer.split(/\r?\n/).filter((line) => line.trim());
  if (numbered.length !== count) return null;
  const blankAnswers = numbered.map((line, index) => {
    const part = /^\s*(\d+)[.)번:]\s+(.+)$/u.exec(line);
    return part && Number(part[1]) === index + 1 ? part[2].trim() : "";
  });
  const result = { problem, answer: "", blankAnswers };
  return blankAnswers.every(Boolean) && fieldsSchema.safeParse(result).success ? result : null;
}
