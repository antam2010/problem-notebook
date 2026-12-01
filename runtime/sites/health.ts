import { sql } from "drizzle-orm";
import { getDb } from "../../db";

export async function checkDatabase() {
  await getDb().run(sql`select 1 from notes limit 0`);
}
