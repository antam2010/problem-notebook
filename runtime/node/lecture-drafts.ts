import { and, desc, eq, isNotNull, isNull, or } from "drizzle-orm";
import { getDb } from "../../db/postgres";
import { courses, lectureDrafts as d } from "../../db/postgres/schema";
import { getNotebookUser } from "./auth";
import { draftHandlers } from "../lecture-drafts";

export const handlers = draftHandlers(getNotebookUser, {
  recent(owner) {
    return getDb().select({ id: d.id, title: d.title, existing: courses.id }).from(d)
      .leftJoin(courses, and(eq(courses.owner, d.owner), eq(courses.id, d.id)))
      .where(and(eq(d.owner, owner), eq(d.slot, 0), or(isNull(d.revision), isNotNull(courses.id))))
      .orderBy(desc(d.updated)).limit(1);
  },
  rows(owner, id) {
    return getDb().select().from(d).where(and(eq(d.owner, owner), eq(d.id, id))).orderBy(desc(d.updated));
  },
  async save(row, expected) {
    const db = getDb();
    const result = expected === 0
      ? await db.insert(d).values(row).onConflictDoNothing().returning({ version: d.version })
      : await db.update(d).set(row).where(and(eq(d.owner, row.owner), eq(d.id, row.id),
        eq(d.slot, 0), eq(d.version, expected))).returning({ version: d.version });
    return result.length === 1;
  },
});
