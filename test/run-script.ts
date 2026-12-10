// 서버 스크립트(scripts/*.mjs)를 자식 프로세스로 돌리고, 실패 출력에 비밀값이 없는지 확인하는 도우미다.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));

export const migrateScript = ["scripts/migrate-postgres.mjs"];
export const createUserScript = ["scripts/create-user.mjs", "person@example.test"];

// 셸의 PG* 변수는 드라이버가 주소의 빈 값 대신 쓰므로 지우고, 테스트가 정한 값만 넣는다.
// create-user.mjs가 읽는 비밀번호는 stdin으로 넘긴다. 멈춘 자식 프로세스는 30초 뒤 강제로 끝낸다.
export function runScript(args: string[], env: Record<string, string>, input = "script-test-password\n") {
  const inherited = { ...process.env };
  for (const name of Object.keys(inherited)) if (name.startsWith("PG")) delete inherited[name];
  const result = spawnSync(process.execPath, args, {
    cwd: root, env: { ...inherited, ...env }, input, encoding: "utf8", timeout: 30_000, killSignal: "SIGKILL",
  });
  return { status: result.status, signal: result.signal, output: `${result.stdout}${result.stderr}` };
}

// 실패 종료이고, 비밀값과 오류 객체·스택이 출력에 없고, 원인을 가릴 오류 코드는 남아 있어야 한다.
export function expectSafeFailure(run: ReturnType<typeof runScript>, secrets: string[], code: RegExp) {
  expect(run.signal).toBeNull();
  expect(run.status).toBeGreaterThan(0);
  for (const secret of secrets) expect(run.output).not.toContain(secret);
  expect(run.output).not.toMatch(/^\s+at |input:|node:internal/m);
  expect(run.output).toContain("DATABASE_URL");
  expect(run.output).toMatch(code);
}
