import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

const connection = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10 });
try {
  await connection`select pg_advisory_lock(347611929, 1)`;
  await migrate(drizzle(connection), { migrationsFolder: "./drizzle-postgres" });
} finally {
  await connection.end();
}
