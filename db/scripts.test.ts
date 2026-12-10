// 서버 스크립트는 DATABASE_URL이 잘못되거나 연결에 실패해도 비밀번호와 주소를 출력하지 않아야 한다.
// 컨테이너가 시작할 때 migrate-postgres.mjs의 출력이 그대로 운영 로그에 남는다.
import { describe, expect, it } from "vitest";
import { createUserScript, expectSafeFailure, migrateScript, runScript } from "../test/run-script";

// 실제로 쓰지 않는 가짜 비밀번호다. 주소를 잘못 해석하면 앞 글자가 잘리기도 해서 뒷부분(core)으로도 확인한다.
const core = "9f3c1d7a";
const secret = `FAKE-pw-${core}`;

// 주소에서 호스트를 얻지 못해 드라이버가 PG* 기본값을 쓰더라도 닫힌 포트로만 연결하게 한다.
const closed = { PGHOST: "127.0.0.1", PGPORT: "1" };

const shapes = [
  { name: "닫히지 않은 호스트 대괄호", url: `postgresql://notebook:${secret}@[::1:5432/notebook`, code: /ERR_INVALID_URL/ },
  { name: "숫자가 아닌 포트", url: `postgresql://notebook:${secret}@db.invalid:abc/notebook`, code: /ERR_INVALID_URL/ },
  { name: "범위를 벗어난 포트", url: `postgresql://notebook:${secret}@127.0.0.1:70000/notebook`, code: /ERR_INVALID_URL/ },
  { name: "인코딩하지 않은 #가 든 비밀번호", url: `postgresql://notebook:${secret}#x@127.0.0.1:1/notebook`, code: /ERR_INVALID_URL/ },
  { name: "따옴표까지 넣은 값", url: `"postgresql://notebook:${secret}@127.0.0.1:1/notebook"`, code: /ERR_INVALID_URL/ },
  { name: "잘못된 퍼센트 인코딩", url: `postgresql://notebook:${secret}@%zz/notebook`, code: /URIError/ },
  // 아래 셋은 주소 해석을 통과한 뒤에 드러난다. 비밀번호 조각이 호스트 이름이나 DB 이름이 되거나, 약속 밖에서 오류가 던져진다.
  { name: "인코딩하지 않은 @와 /가 든 비밀번호", url: `postgresql://notebook:a@${secret}.invalid/x@127.0.0.1:1/notebook`, code: /ENOTFOUND|EAI_AGAIN/ },
  { name: "스킴이 없는 값", url: `notebook:${secret}@127.0.0.1:1/notebook`, code: /ECONNREFUSED/ },
  { name: "둘째 호스트의 포트가 잘못된 목록", url: `postgresql://notebook:${secret}@127.0.0.1:1,127.0.0.1:abc/notebook`, code: /ERR_SOCKET_BAD_PORT/ },
  { name: "형식은 맞지만 연결할 수 없는 주소", url: `postgresql://notebook:${secret}@127.0.0.1:1/notebook`, code: /ECONNREFUSED/ },
];

describe.each([
  { script: "migrate-postgres.mjs", args: migrateScript },
  { script: "create-user.mjs", args: createUserScript },
])("$script 접속 실패 출력", { timeout: 40_000 }, ({ args }) => {
  it.each(shapes)("$name: 비밀번호와 주소 없이 오류 코드만 남기고 실패한다", ({ url, code }) => {
    expectSafeFailure(runScript(args, { ...closed, DATABASE_URL: url }), [core, url], code);
  });
});

// 접속 오류 처리를 바꿔도 그 앞의 안내는 그대로여야 한다.
describe("접속 전 안내", { timeout: 40_000 }, () => {
  const valid = `postgresql://notebook:${secret}@127.0.0.1:1/notebook`;

  it.each([
    { name: "이메일이 없으면 사용법", args: ["scripts/create-user.mjs"], url: valid, input: undefined, message: "사용법: node scripts/create-user.mjs 이메일" },
    { name: "DATABASE_URL이 없으면 create-user의 이유", args: createUserScript, url: "", input: undefined, message: "DATABASE_URL이 필요해요." },
    { name: "짧은 비밀번호는 길이 안내", args: createUserScript, url: valid, input: "short\n", message: "비밀번호는 10자 이상 200자 이하로 정해 주세요." },
    { name: "DATABASE_URL이 없으면 migrate의 이유", args: migrateScript, url: "", input: undefined, message: "DATABASE_URL is required." },
  ])("$name", ({ args, url, input, message }) => {
    const run = runScript(args, { ...closed, DATABASE_URL: url }, input);
    expect(run.status).toBeGreaterThan(0);
    expect(run.output).toContain(message);
    expect(run.output).not.toContain(core);
  });
});
