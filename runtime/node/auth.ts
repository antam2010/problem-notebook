import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "../../db/postgres";
import { sessions, users } from "../../db/postgres/schema";
import { isAdminEmail } from "../admin-emails";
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

// @MX:ANCHOR: [AUTO] 로그인한 계정과 관리자 여부를 정하는 유일한 곳이다. 세션 확인과 관리자 API 처리기 셋이 함께 쓴다.
// @MX:REASON: 판정을 빠뜨리거나 요청이 보낸 값으로 바꾸면 관리자가 아닌 계정이 모든 계정의 모델 설정을 읽고 바꾼다. 판정에는 세션 쿠키로 DB에서 읽은 이메일만 쓴다.
// @MX:SPEC: SPEC-ASSIST-004
// 로그인하지 않았으면 null이다. 반환값이 있다고 관리자가 아니다. admin을 확인해야 한다.
export async function getAdminUser() {
  const session = await currentSession();
  return session ? { ...session, admin: isAdminEmail(session.email, process.env.ADMIN_EMAILS) } : null;
}
