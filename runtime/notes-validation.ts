import { z } from "zod";
import { fieldsSchema } from "../app/note";

export const keySchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int().min(1),
});
export const createSchema = fieldsSchema.extend({ id: keySchema.shape.id, examId: keySchema.shape.id.optional() });
export const updateSchema = fieldsSchema.merge(keySchema);
