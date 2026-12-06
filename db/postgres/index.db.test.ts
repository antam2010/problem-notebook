// 실제 PostgreSQL에서 getConnection()이 정상 주소로 연결하는지 확인한다. 주소를 검사해도 퍼센트 인코딩한 비밀번호와 여러 호스트 목록은 그대로 쓸 수 있어야 한다.
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { connectWith, restoreDatabaseUrl } from "../../test/connection";
import { hasDatabase } from "../../test/db";

const suffix = randomUUID().slice(0, 8);
const role = `pn_enc_${suffix}`;
// 주소에서 인코딩이 필요한 문자(@ : / ? # %)를 모두 넣은 일회용 비밀번호다.
const password = `p@ss:w/ord?#%x${suffix}`;

async function admin(run: (sql: ReturnType<typeof postgres>) => Promise<unknown>) {
  const sql = postgres(process.env.TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    await run(sql);
  } finally {
    await sql.end();
  }
}

describe.skipIf(!hasDatabase)("getConnection() (PostgreSQL)", { timeout: 60_000 }, () => {
  beforeAll(() => admin((sql) => sql.unsafe(`create role ${role} login password '${password}'`)));
  afterAll(() => admin((sql) => sql.unsafe(`drop role if exists ${role}`)));
  afterEach(restoreDatabaseUrl);

  it("퍼센트 인코딩한 비밀번호로 로그인한다", async () => {
    const server = new URL(process.env.TEST_DATABASE_URL!);
    const sql = await connectWith(`postgresql://${role}:${encodeURIComponent(password)}@${server.host}${server.pathname}`);
    try {
      expect(await sql`select current_user as name`).toEqual([{ name: role }]);
    } finally {
      await sql.end();
    }
  });

  it("여러 호스트 목록은 앞 호스트에 연결하지 못하면 다음 호스트에 연결한다", async () => {
    const server = new URL(process.env.TEST_DATABASE_URL!);
    const sql = await connectWith(`postgresql://${server.username}:${server.password}@127.0.0.1:1,${server.host}${server.pathname}`);
    try {
      expect(await sql`select 1 as one`).toEqual([{ one: 1 }]);
    } finally {
      await sql.end();
    }
  });

  it("TEST_DATABASE_URL 그대로도 연결한다", async () => {
    const sql = await connectWith(process.env.TEST_DATABASE_URL!);
    try {
      expect(await sql`select 1 as one`).toEqual([{ one: 1 }]);
    } finally {
      await sql.end();
    }
  });
});
