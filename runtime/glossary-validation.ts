import { z } from "zod";
import { termFields } from "../app/glossary-model";
import { idSchema, revisionSchema } from "../app/study-model";

export const key = z.object({ id: idSchema, revision: revisionSchema });
export const createFields = termFields.extend({ id: idSchema });
export const updateFields = termFields.merge(key);
