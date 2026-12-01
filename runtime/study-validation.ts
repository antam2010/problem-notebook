import { z } from "zod";
import { courseFields, examFields, idSchema, revisionSchema } from "../app/study-model";
import { blocksSchema } from "../app/lecture-model";

export const entity = z.enum(["course", "exam"]);
export const key = z.object({ entity, id: idSchema, revision: revisionSchema });
export const courseWrite = courseFields.extend({
  entity: z.literal("course"), id: idSchema, revision: revisionSchema.optional(), blocks: blocksSchema.optional(),
});
export const examWrite = examFields.extend({ entity: z.literal("exam"), id: idSchema, revision: revisionSchema.optional() });
export const writeInput = z.discriminatedUnion("entity", [courseWrite, examWrite]);
