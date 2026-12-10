import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "../../db/postgres";
import { sessions, users } from "../../db/postgres/schema";
import { hashPassword } from "../../lib/password";
import { closeDatabase, hasDatabase } from "../../test/db";
import { getNotebookUser } from "./auth";
import { DELETE, GET, maxAttempts, POST } from "./session";

const jar = vi.hoisted(() => ({ token: undefined as string | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (jar.token ? { value: jar.token } : undefined) }) }));

// 테스트 DB에서만 쓰는 값이라 실행할 때마다 새로 만든다.
const password = `test-${randomUUID()}`;
const rejectedError = "이메일 또는 비밀번호가 맞지 않아요. 여러 번 틀리면 15분 동안 잠겨요.";

function login(email: string, secret: string) {
  return POST(new Request("http://localhost/api/session", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: secret }),
  }));
}

const tokenOf = (response: Response) => /nb_session=([^;]*)/.exec(response.headers.get("set-cookie") ?? "")?.[1];

async function account() {
  const id = `test-session-${randomUUID()}`;
  const email = `${id}@example.test`;
  await getDb().insert(users).values({ id, email, passwordHash: await hashPassword(password), createdAt: Date.now() });
  return { id, email };
}

async function signedIn() {
  const user = await account();
  jar.token = tokenOf(await login(user.email, password));
  return user;
}

describe.skipIf(!hasDatabase)("로그인과 세션 (PostgreSQL)", () => {
  beforeEach(() => {
    jar.token = undefined;
    delete process.env.ADMIN_EMAILS;
  });

  afterEach(() => {
    delete process.env.ADMIN_EMAILS;
  });

  afterAll(closeDatabase);

  it("맞는 비밀번호면 HttpOnly·Secure 쿠키를 주고, 그 쿠키의 사용자를 돌려준다", async () => {
    const { id, email } = await account();

    const response = await login(email.toUpperCase(), password);

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Path=/; HttpOnly; Secure; SameSite=Lax");
    jar.token = tokenOf(response);
    expect(await getNotebookUser()).toEqual({ userId: id });
    expect(await (await GET()).json()).toEqual({ email, admin: false });
    const [row] = await getDb().select().from(sessions).where(eq(sessions.userId, id));
    expect(row.tokenHash).not.toBe(jar.token);
  });

  it("세션 확인은 ADMIN_EMAILS에 적힌 계정만 admin: true로 알린다", async () => {
    const admin = await signedIn();
    const adminToken = jar.token;
    const other = await signedIn();
    process.env.ADMIN_EMAILS = ` ${admin.email.toUpperCase()} , `;

    expect(await (await GET()).json()).toEqual({ email: other.email, admin: false });
    jar.token = adminToken;
    expect(await (await GET()).json()).toEqual({ email: admin.email, admin: true });

    for (const value of ["", " , "]) {
      process.env.ADMIN_EMAILS = value;
      expect(await (await GET()).json()).toEqual({ email: admin.email, admin: false });
    }
  });

  it("틀린 비밀번호와 없는 계정은 같은 401을 받고 쿠키를 받지 않는다", async () => {
    const { email } = await account();

    for (const response of [await login(email, "wrong password"), await login("nobody@example.test", password)]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: rejectedError });
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("정해진 횟수만큼 틀리면 맞는 비밀번호도 거절하고, 잠금 시간이 지나면 다시 받는다", async () => {
    const { id, email } = await account();
    for (let attempt = 0; attempt < maxAttempts; attempt++) expect((await login(email, "wrong password")).status).toBe(401);

    expect((await login(email, password)).status).toBe(401);

    await getDb().update(users).set({ lockedUntil: Date.now() - 1 }).where(eq(users.id, id));
    expect((await login(email, password)).status).toBe(200);
  });

  it("로그아웃하면 세션을 지우고 쿠키를 비운다", async () => {
    await signedIn();

    const response = await DELETE();

    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(await getNotebookUser()).toBeNull();
  });

  it("만료된 세션은 받지 않는다", async () => {
    const { id } = await signedIn();
    await getDb().update(sessions).set({ expiresAt: Date.now() - 1 }).where(eq(sessions.userId, id));

    expect(await getNotebookUser()).toBeNull();
    expect((await GET()).status).toBe(401);
  });
});
