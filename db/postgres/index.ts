import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

let connection: ReturnType<typeof postgres> | undefined;
let db: ReturnType<typeof drizzle> | undefined;

export function getConnection() {
  if (connection) return connection;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required.");
  connection = postgres(url, { max: 5, connect_timeout: 10 });
  return connection;
}

export function getDb() {
  return db ??= drizzle(getConnection());
}

export function hasPgCode(error: unknown, code: string, constraint?: string): boolean {
  if (!(error instanceof Error)) return false;
  const detail = error as Error & { code?: string; constraint_name?: string };
  return (detail.code === code && (!constraint || detail.constraint_name === constraint)) ||
    hasPgCode(error.cause, code, constraint);
}
