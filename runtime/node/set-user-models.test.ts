import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// 관리자 스크립트(scripts/set-user-models.mjs)는 DATABASE_URL이 잘못되거나 연결에 실패해도 비밀번호나 그 조각, 주소를 출력하지 않아야 한다(SPEC-ASSIST-003).
// 이 출력은 운영자의 터미널 기록과 kubectl 로그에 남는다. 이 파일의 시험은 DB 없이 돈다.
// 호스트를 얻지 못한 주소도 닫힌 포트로만 연결을 시도하게 해서, 어떤 서버에도 닿지 않는다.
const root = fileURLToPath(new URL("../../", import.meta.url));

// 실제로 쓰지 않는 가짜 비밀번호다. 주소를 잘못 해석하면 앞 글자가 잘리기도 해서 뒷부분(core)으로도 출력을 확인한다.
const core = "9f3c1d7a";
const secret = `FAKE-pw-${core}`;

// 연결하기 전의 실패는 이 한 줄만 보여 준다. 드라이버의 오류 문구에는 주소나 비밀번호 조각이 담길 수 있어, 오류 코드(코드가 없으면 이름)만 붙인다.
const failure = (code: string) =>
  `DB 작업에 실패했어요: DB에 연결하지 못했어요. DATABASE_URL(비밀번호의 특수 문자는 퍼센트 인코딩)과 DB 상태를 확인해 주세요. (오류 코드: ${code})`;

// 셸의 PG*·LITELLM_* 변수는 지우고 시험이 정한 값만 넣는다. 드라이버는 주소의 빈 값 대신 PG*를 쓰므로 PGHOST·PGPORT를 닫힌 포트로 정한다.
// 멈춘 자식 프로세스는 30초 뒤 강제로 끝낸다.
function run(args: string[], url: string) {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith("PG") || name.startsWith("LITELLM_")) delete env[name];
  const result = spawnSync(process.execPath, ["scripts/set-user-models.mjs", ...args], {
    cwd: root, env: Object.assign(env, { PGHOST: "127.0.0.1", PGPORT: "1", DATABASE_URL: url }), encoding: "utf8", timeout: 30_000, killSignal: "SIGKILL",
  });
  return { status: result.status, signal: result.signal, output: `${result.stdout}${result.stderr}` };
}

// 주소를 해석하지 못해 입력값이 오류에 담기는 모양, 비밀번호 조각이 호스트·DB 이름이 되는 모양, 약속 밖에서 오류가 던져지는 모양을 모두 담는다.
// codes는 허용하는 오류 코드다. 이름 해석은 환경에 따라 ENOTFOUND나 EAI_AGAIN으로 끝나고, 해석이 연결 제한 시간(10초)을 넘기면 CONNECT_TIMEOUT으로 끝난다.
const shapes = [
  { name: "닫히지 않은 호스트 대괄호", url: `postgresql://notebook:${secret}@[::1:5432/notebook`, codes: ["ERR_INVALID_URL"] },
  { name: "숫자가 아닌 포트", url: `postgresql://notebook:${secret}@db.invalid:abc/notebook`, codes: ["ERR_INVALID_URL"] },
  { name: "범위를 벗어난 포트", url: `postgresql://notebook:${secret}@127.0.0.1:70000/notebook`, codes: ["ERR_INVALID_URL"] },
  { name: "인코딩하지 않은 #가 든 비밀번호", url: `postgresql://notebook:${secret}#x@127.0.0.1:1/notebook`, codes: ["ERR_INVALID_URL"] },
  { name: "따옴표까지 넣은 값", url: `"postgresql://notebook:${secret}@127.0.0.1:1/notebook"`, codes: ["ERR_INVALID_URL"] },
  { name: "잘못된 퍼센트 인코딩(오류 코드 없이 이름만 있다)", url: `postgresql://notebook:${secret}@%zz/notebook`, codes: ["URIError"] },
  { name: "인코딩하지 않은 @와 /가 든 비밀번호(조각이 호스트 이름이 된다)", url: `postgresql://notebook:a@${secret}.invalid/x@127.0.0.1:1/notebook`, codes: ["ENOTFOUND", "EAI_AGAIN", "CONNECT_TIMEOUT"] },
  { name: "스킴이 없는 값", url: `notebook:${secret}@127.0.0.1:1/notebook`, codes: ["ECONNREFUSED"] },
  { name: "둘째 호스트의 포트가 잘못된 목록(오류가 await 밖에서 던져진다)", url: `postgresql://notebook:${secret}@127.0.0.1:1,127.0.0.1:abc/notebook`, codes: ["ERR_SOCKET_BAD_PORT"] },
  { name: "형식은 맞지만 연결할 수 없는 주소", url: `postgresql://notebook:${secret}@127.0.0.1:1/notebook`, codes: ["ECONNREFUSED"] },
];

describe("관리자 스크립트의 접속 실패 출력 (scripts/set-user-models.mjs)", { timeout: 40_000 }, () => {
  it.each(shapes)("$name: 비밀번호와 주소 없이 오류 코드만 남기고 종료 코드 1로 끝난다", ({ url, codes }) => {
    const result = run(["someone@example.test"], url);

    expect(result.signal).toBeNull();
    expect(result.status).toBe(1);
    // 비밀번호와 그 조각, 주소가 출력에 없다.
    for (const hidden of [core, secret, url]) expect(result.output).not.toContain(hidden);
    // 오류 객체나 스택을 그대로 찍지 않는다.
    expect(result.output).not.toMatch(/^\s+at |input:|node:internal|node:net/m);
    // 남는 것은 오류 코드를 붙인 안내 한 줄뿐이다.
    expect(codes.map(failure)).toContain(result.output.trim());
  });
});

// 접속 오류 처리를 바꿔도 DB에 닿기 전의 안내는 그대로여야 한다.
describe("접속 전 안내 (scripts/set-user-models.mjs)", { timeout: 40_000 }, () => {
  const valid = `postgresql://notebook:${secret}@127.0.0.1:1/notebook`;

  it("이메일이 없으면 사용법을 알리고 종료 코드 1로 끝난다", () => {
    const result = run([], valid);

    expect(result.status).toBe(1);
    expect(result.output).toContain("사용법: node scripts/set-user-models.mjs 이메일 [모델,모델,… | --reset]");
    expect(result.output).not.toContain("DB 작업에 실패했어요");
  });

  it("DATABASE_URL이 없으면 필요하다고 알리고 종료 코드 1로 끝난다", () => {
    const result = run(["someone@example.test"], "");

    expect(result.status).toBe(1);
    expect(result.output.trim()).toBe("DATABASE_URL이 필요해요.");
  });
});
