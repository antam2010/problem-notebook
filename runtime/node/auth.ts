import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../../db/postgres";
import { sessions, users } from "../../db/postgres/schema";
import { sessionCookie, sessionSeconds } from "./cookie";

// 토큰 원본은 브라우저 쿠키에만 있고, DB에는 SHA-256 값만 둔다.
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await getDb().insert(sessions).values({ tokenHash: digest(token), userId, expiresAt: Date.now() + sessionSeconds * 1000 });
  return token;
}

export async function deleteSession(token: string) {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, digest(token)));
}

export async function currentSession() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const [row] = await getDb().select({ userId: users.id, email: users.email }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, digest(token)), gt(sessions.expiresAt, Date.now())));
  return row ?? null;
}

export async function getNotebookUser() {
  const session = await currentSession();
  return session ? { userId: session.userId } : null;
}
