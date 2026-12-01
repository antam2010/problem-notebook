import { z } from "zod";

export const termFields = z.object({
  word: z.string().trim().min(1).max(80).regex(/[^\s]/u).refine((word) => !/[\r\n]/u.test(word)),
  definition: z.string().trim().min(1).max(3000),
});

export type TermFields = z.infer<typeof termFields>;
export type Term = TermFields & { id: string; revision: number };

export function termKey(word: string) {
  return word.normalize("NFC").toLowerCase();
}
