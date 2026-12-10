// 실제 PostgreSQL에서만 볼 수 있는 경우를 확인한다. 서버가 오류 문구에 주소 조각을 되돌려 주는 경우,
// 연결한 뒤의 마이그레이션 실패가 원인을 알 수 있게 남는지, 마이그레이션과 계정 만들기가 그대로 되는지다.
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDatabase } from "../test/db";
import { createUserScript, expectSafeFailure, migrateScript, runScript } from "../test/run-script";

// 실제로 쓰지 않는 가짜 비밀번호다.
const core = "5b2e8c4d";
const secret = `FAKE-pw-${core}`;

const suffix = randomUUID().slice(0, 8);
const fresh = `pn_script_fresh_${suffix}`;
const conflicting = `pn_script_conflict_${suffix}`;

// TEST_DATABASE_URL에서 DB 이름만 바꾼 주소다.
function urlFor(database: string) {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname = `/${database}`;
  return url.toString();
}

const passwordOf = (url: string) => decodeURIComponent(new URL(url).password);

async function query<T>(url: string, run: (sql: ReturnType<typeof postgres>) => Promise<T>) {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    return await run(sql);
  } finally {
    await sql.end();
  }
}

describe.skipIf(!hasDatabase)("서버 스크립트 (PostgreSQL)", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    await query(process.env.TEST_DATABASE_URL!, async (sql) => {
      await sql.unsafe(`create database ${fresh}`);
      await sql.unsafe(`create database ${conflicting}`);
    });
    // 첫 마이그레이션이 만드는 표를 미리 만들어, 연결에는 성공하고 마이그레이션은 실패하게 한다.
    await query(urlFor(conflicting), (sql) => sql`create table courses (placeholder integer)`);
  });

  afterAll(async () => {
    await query(process.env.TEST_DATABASE_URL!, async (sql) => {
      await sql.unsafe(`drop database if exists ${fresh} with (force)`);
      await sql.unsafe(`drop database if exists ${conflicting} with (force)`);
    });
  });

  // 스킴이 없으면 드라이버가 비밀번호를 DB 이름으로 읽고, 서버는 `database "..." does not exist`로 되돌려 준다.
  it.each([
    { script: "migrate-postgres.mjs", args: migrateScript },
    { script: "create-user.mjs", args: createUserScript },
  ])("$script: 서버 오류 문구에 비밀번호가 섞여 와도 남기지 않는다", ({ args }) => {
    const server = new URL(process.env.TEST_DATABASE_URL!);
    const password = passwordOf(server.toString());
    const run = runScript(args, {
      DATABASE_URL: `notebook:${secret}@db`,
      PGHOST: server.hostname, PGPORT: server.port || "5432",
      PGUSER: decodeURIComponent(server.username), PGPASSWORD: password,
    });
    expectSafeFailure(run, [core, ...(password ? [password] : [])], /3D000/);
  });

  it("연결한 뒤의 마이그레이션 실패는 원인을 보여 주고 주소와 비밀번호는 남기지 않는다", () => {
    const url = urlFor(conflicting);
    const run = runScript(migrateScript, { DATABASE_URL: url });

    expect(run.status).toBeGreaterThan(0);
    expect(run.output).toContain('CREATE TABLE "courses"');
    expect(run.output).toContain('relation "courses" already exists');
    expect(run.output).toContain("42P07");
    expect(run.output).not.toContain(url);
    if (passwordOf(url)) expect(run.output).not.toContain(passwordOf(url));
  });

  it("마이그레이션하지 않은 DB에서는 create-user가 오류 코드만 알리고 실패한다", () => {
    const url = urlFor(conflicting);
    expectSafeFailure(runScript(createUserScript, { DATABASE_URL: url }), [url], /42P01/);
  });

  it("빈 DB를 마이그레이션하고 계정을 만든 뒤, 같은 이메일은 비밀번호를 다시 정한다", async () => {
    const env = { DATABASE_URL: urlFor(fresh) };
    expect(runScript(migrateScript, env)).toMatchObject({ status: 0 });

    const created = runScript(createUserScript, env);
    expect(created.output).toContain("첫 계정을 만들었어요. (person@example.test)");
    expect(created.status).toBe(0);
    const reset = runScript(createUserScript, env);
    expect(reset.output).toContain("비밀번호를 다시 정했어요. 이 계정의 기존 로그인은 해제했어요. (person@example.test)");
    expect(reset.status).toBe(0);

    const rows = await query(env.DATABASE_URL, (sql) => sql`select id, email from users`);
    expect([...rows]).toEqual([{ id: "owner", email: "person@example.test" }]);
  });
});
