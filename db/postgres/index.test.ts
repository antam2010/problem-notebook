// getConnection()은 DATABASE_URL이 잘못됐거나 비밀번호가 잘려도, 주소나 비밀번호 조각을 담은 오류를 던지면 안 된다.
// 이 오류는 Next 서버 로그에 그대로 남는다. DB 없이 돌며, 연결은 첫 질의 전까지 만들어지지 않는다.
import { inspect } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectWith, restoreDatabaseUrl } from "../../test/connection";

// 실제로 쓰지 않는 가짜 비밀번호다. 잘리면 앞 글자가 빠지기도 해서 뒷부분(core)으로 확인한다.
const core = "3a6e9b1c";
const secret = `FAKE-pw-${core}`;

afterEach(() => {
  restoreDatabaseUrl();
  vi.unstubAllEnvs();
});

async function failure(url: string) {
  try {
    await (await connectWith(url)).end({ timeout: 1 });
  } catch (error) {
    return error as Error & { cause?: unknown };
  }
  throw new Error("거절되지 않고 연결 객체가 만들어졌다");
}

// 해석에서 바로 거절되는 모양과, 해석은 통과하지만 비밀번호가 잘려 조각이 호스트·DB 이름·옵션 이름으로 가는 모양이다.
const rejected = [
  { name: "닫히지 않은 호스트 대괄호", url: `postgresql://notebook:${secret}@[::1:5432/notebook` },
  { name: "숫자가 아닌 포트", url: `postgresql://notebook:${secret}@db.invalid:abc/notebook` },
  { name: "범위를 벗어난 포트", url: `postgresql://notebook:${secret}@127.0.0.1:70000/notebook` },
  { name: "인코딩하지 않은 #가 든 비밀번호", url: `postgresql://notebook:${secret}#x@127.0.0.1:1/notebook` },
  { name: "따옴표까지 넣은 값", url: `"postgresql://notebook:${secret}@127.0.0.1:1/notebook"` },
  { name: "빈 호스트", url: `postgresql://notebook:${secret}@:5432/notebook` },
  { name: "잘못된 퍼센트 인코딩", url: `postgresql://notebook:${secret}@%zz/notebook` },
  { name: "인코딩하지 않은 @와 /가 든 비밀번호(조각이 호스트가 됨)", url: `postgresql://notebook:a@${secret}.invalid/x@127.0.0.1:1/notebook` },
  { name: "스킴이 없는 값(조각이 DB 이름이 됨)", url: `notebook:${secret}@127.0.0.1:1/notebook` },
  { name: "스킴이 없고 @도 없는 값", url: `notebook:${secret}` },
  { name: "숫자로 시작하는 비밀번호가 /에서 잘림(조각이 DB 이름이 됨)", url: `postgresql://notebook:12345/${secret}@127.0.0.1:1/notebook` },
  { name: "숫자로 시작하는 비밀번호가 ?에서 잘림(조각이 옵션 이름이 됨)", url: `postgresql://notebook:12345?${secret}@127.0.0.1:1/notebook` },
  { name: "숫자로 시작하는 비밀번호가 ?와 =에서 잘림(조각이 옵션 값이 됨)", url: `postgresql://notebook:12345?a=${secret}@127.0.0.1:1/notebook` },
  { name: "숫자로 시작하는 비밀번호가 #에서 잘림(조각이 버려짐)", url: `postgresql://notebook:12345#${secret}@127.0.0.1:1/notebook` },
  { name: "@ 뒤에서 ?로 잘린 비밀번호(조각이 호스트와 옵션 이름이 됨)", url: `postgresql://notebook:a@${secret}.invalid?x@127.0.0.1:1/notebook` },
  { name: "@ 뒤에 쉼표가 든 비밀번호(조각이 여러 호스트 목록의 첫 호스트가 됨)", url: `postgresql://notebook:a@${secret},x@127.0.0.1:1/notebook` },
  { name: "@ 뒤에 쉼표와 /가 든 비밀번호(조각이 호스트 목록과 DB 이름이 됨)", url: `postgresql://notebook:a@${secret},x/rest@127.0.0.1:1/notebook` },
  { name: "둘째 호스트의 포트가 잘못된 목록", url: `postgresql://notebook:${secret}@127.0.0.1:1,127.0.0.1:abc/notebook` },
  { name: "둘째 호스트의 포트가 범위를 벗어난 목록", url: `postgresql://notebook:${secret}@127.0.0.1:1,127.0.0.1:70000/notebook` },
];

describe("getConnection(): 해석하지 못하는 DATABASE_URL", { timeout: 30_000 }, () => {
  it.each(rejected)("$name: 주소와 비밀번호 조각 없이, 퍼센트 인코딩을 안내하는 오류를 던진다", async ({ url }) => {
    const error = await failure(url);

    // 오류 객체를 깊이 끝까지(숨은 속성, cause, input 포함) 펼친 모양이 Node가 로그에 찍는 내용이다.
    const printed = inspect(error, { depth: 10, showHidden: true });
    expect(printed).not.toContain(core);
    expect(printed).not.toContain(url);
    expect("input" in error).toBe(false);
    expect(error.cause).toBeUndefined();
    expect(error.message).toContain("DATABASE_URL");
    expect(error.message).toContain("퍼센트 인코딩");
  });

  it("실패한 연결은 저장하지 않아서, 주소를 고치면 다음 호출부터 다시 연결한다", async () => {
    vi.resetModules();
    const { getConnection } = await import("./index");
    process.env.DATABASE_URL = rejected[0].url;
    expect(() => getConnection()).toThrow("DATABASE_URL");
    process.env.DATABASE_URL = "postgresql://notebook:pw@127.0.0.1:1/notebook";
    const sql = getConnection();
    expect(sql.options.host).toEqual(["127.0.0.1"]);
    await sql.end({ timeout: 1 });
  });

  it("DATABASE_URL이 비어 있으면 이전과 같은 문구로 알린다", async () => {
    await expect(connectWith("")).rejects.toThrow("DATABASE_URL is required.");
  });
});

// 정상으로 쓰던 주소는 그대로 연결 객체가 만들어져야 한다. 연결은 첫 질의 때 만들어지므로 여기서는 해석 결과만 본다.
const accepted = [
  { name: "기본 모양", url: "postgresql://notebook:pw123@db:5432/notebook", host: ["db"], port: [5432], database: "notebook", pass: "pw123" },
  { name: "postgres:// 스킴", url: "postgres://notebook:pw123@db/notebook", host: ["db"], port: [5432], database: "notebook", pass: "pw123" },
  { name: "포트를 생략한 호스트 이름", url: "postgresql://notebook:pw123@host.docker.internal/problem_notebook_dev", host: ["host.docker.internal"], port: [5432], database: "problem_notebook_dev", pass: "pw123" },
  { name: "밑줄과 하이픈이 든 호스트", url: "postgresql://notebook:pw123@my_db-1.default.svc:5432/notebook", host: ["my_db-1.default.svc"], port: [5432], database: "notebook", pass: "pw123" },
  { name: "퍼센트 인코딩한 비밀번호", url: "postgresql://notebook:p%40ss%3Aw%2Ford%3F%23%25@db:5432/notebook", host: ["db"], port: [5432], database: "notebook", pass: "p@ss:w/ord?#%" },
  { name: "인코딩하지 않은 @가 든 비밀번호", url: "postgresql://notebook:p@ss@db:5432/notebook", host: ["db"], port: [5432], database: "notebook", pass: "p@ss" },
  { name: "여러 호스트", url: "postgresql://notebook:pw123@db1:5432,db2:5433/notebook", host: ["db1", "db2"], port: [5432, 5433], database: "notebook", pass: "pw123" },
  { name: "포트를 생략한 여러 호스트", url: "postgresql://notebook:pw123@db1,db2/notebook", host: ["db1", "db2"], port: [5432, 5432], database: "notebook", pass: "pw123" },
  { name: "sslmode와 옵션이 붙은 주소", url: "postgresql://notebook:pw123@db:5432/notebook?sslmode=require&application_name=notebook&options=-c%20search_path%3Dpublic", host: ["db"], port: [5432], database: "notebook", pass: "pw123" },
  { name: "끝의 줄바꿈과 앞의 공백", url: " postgresql://notebook:pw123@db:5432/notebook\n", host: ["db"], port: [5432], database: "notebook", pass: "pw123" },
  { name: "비밀번호가 없는 주소", url: "postgresql://notebook@db/notebook", host: ["db"], port: [5432], database: "notebook", pass: "" },
];

describe("getConnection(): 정상 DATABASE_URL", { timeout: 30_000 }, () => {
  it.each(accepted)("$name: 해석 결과가 그대로다", async ({ url, host, port, database, pass }) => {
    const sql = await connectWith(url);
    try {
      expect(sql.options).toMatchObject({ host, port, database, user: "notebook", pass });
    } finally {
      await sql.end({ timeout: 1 });
    }
  });

  it("호스트가 PGHOST의 소켓 경로이면 호스트 이름 형식을 보지 않는다", async () => {
    vi.stubEnv("PGHOST", "/var/run/postgresql");
    const sql = await connectWith("postgresql:///notebook");
    try {
      expect(sql.options).toMatchObject({ database: "notebook", path: "/var/run/postgresql/.s.PGSQL.5432" });
    } finally {
      await sql.end({ timeout: 1 });
    }
  });

  it("형식은 맞지만 연결할 수 없는 주소는 거절하지 않고, 질의 때 연결 거부로 실패한다", async () => {
    const sql = await connectWith(`postgresql://notebook:${secret}@127.0.0.1:1/notebook`);
    try {
      const error = await sql`select 1`.then(() => undefined, (reason: unknown) => reason as Error & { code?: string });
      expect(error?.code).toBe("ECONNREFUSED");
      expect(inspect(error, { depth: 10, showHidden: true })).not.toContain(core);
    } finally {
      await sql.end({ timeout: 1 });
    }
  });
});
