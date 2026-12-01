import { sql } from "drizzle-orm";
import { getDb } from "../../db/postgres";

export async function checkDatabase() {
  await getDb().execute(sql`select 1 from notes limit 0`);
}
