import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { getDb } from "../../db/postgres";
import { sessions, users } from "../../db/postgres/schema";
import { hashPassword, verifyPassword } from "../../lib/password";
import { readBody, respond, unauthorized } from "../http";
import { createSession, deleteSession, getAdminUser } from "./auth";
import { cookieHeader, sessionCookie, sessionSeconds } from "./cookie";

export const maxAttempts = 5;
const lockMillis = 15 * 60 * 1000;

const credentials = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().min(1).max(200) });
// 없는 계정, 틀린 비밀번호, 잠긴 계정이 같은 응답을 받는다. 계정이 있는지 드러내지 않기 위해서다.
const rejected = () => respond({ error: "이메일 또는 비밀번호가 맞지 않아요. 여러 번 틀리면 15분 동안 잠겨요." }, 401);
let decoy: Promise<string> | undefined;

function withCookie(response: Response, cookie: string) {
  response.headers.append("Set-Cookie", cookie);
  return response;
}

// admin은 화면이 관리자 메뉴를 보일지 정하는 값이다. 권한은 관리자 API가 요청마다 다시 확인한다.
export async function GET() {
  const user = await getAdminUser();
  return user ? respond({ email: user.email, admin: user.admin }) : unauthorized();
}

export async function POST(request: Request) {
  const input = credentials.safeParse(await readBody(request, 2000));
  if (!input.success) return rejected();
  const { email, password } = input.data;
  const db = getDb();
  const now = Date.now();

  // 비밀번호를 확인하기 전에 시도 횟수를 먼저 올린다. 동시에 많이 보내도 잠기기 전에 확인되는 횟수는 maxAttempts를 넘지 않는다.
  const [account] = await db.update(users).set({
    failedAttempts: sql`case when ${users.lockedUntil} <= ${now} then 1 else ${users.failedAttempts} + 1 end`,
    lockedUntil: sql`case when ${users.lockedUntil} <= ${now} then null when ${users.failedAttempts} + 1 >= ${maxAttempts} then ${now + lockMillis}::bigint else null end`,
  }).where(and(eq(users.email, email), or(isNull(users.lockedUntil), lte(users.lockedUntil, now))))
    .returning({ id: users.id, passwordHash: users.passwordHash });

  if (!account) {
    // 계정이 없거나 잠긴 경우에도 같은 계산을 해서 응답 시간으로 구별되지 않게 한다.
    await verifyPassword(password, await (decoy ??= hashPassword("decoy-password")));
    return rejected();
  }
  if (!(await verifyPassword(password, account.passwordHash))) return rejected();

  await db.update(users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(users.id, account.id));
  await db.delete(sessions).where(and(eq(sessions.userId, account.id), lte(sessions.expiresAt, now)));
  return withCookie(respond({ ok: true }), cookieHeader(await createSession(account.id), sessionSeconds));
}

export async function DELETE() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (token) await deleteSession(token);
  return withCookie(respond({ ok: true }), cookieHeader("", 0));
}
