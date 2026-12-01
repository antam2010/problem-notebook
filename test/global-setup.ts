import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const root = fileURLToPath(new URL("../", import.meta.url));
const attempts = 10;

// 오류 문구에 비밀번호가 찍히지 않도록 주소의 비밀번호를 가린다.
function redact(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.password) parsed.password = "***";
    return parsed.toString();
  } catch {
    return "unparseable URL";
  }
}

// 서비스 컨테이너가 연결을 받기 전에 테스트가 시작될 수 있어 짧게 재시도한다.
async function waitForDatabase(url: string) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const sql = postgres(url, { max: 1, connect_timeout: 2, onnotice: () => {} });
    try {
      await sql`select 1`;
      return;
    } catch (error) {
      lastError = error;
    } finally {
      await sql.end({ timeout: 1 });
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Cannot connect to TEST_DATABASE_URL (${redact(url)}) after ${attempts} attempts: ${reason}`);
}

// @MX:NOTE: [AUTO] TEST_DATABASE_URL이 없으면 CI=true일 때 실패하고, 로컬에서는 경고 한 번 뒤 DB 테스트만 건너뛴다(REQ-INFRA-006). 마이그레이션 주소는 자식 프로세스 환경으로 넘긴다(Vitest의 test.env는 globalSetup에 전달되지 않는다).
// @MX:SPEC: SPEC-INFRA-001
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    if (process.env.CI === "true") {
      throw new Error(
        "TEST_DATABASE_URL is required when CI=true: point it at a disposable PostgreSQL 18 database so the database tests (*.db.test.ts) run.",
      );
    }
    console.warn(
      "TEST_DATABASE_URL is not set: skipping the database tests (*.db.test.ts). Run `npm run test:db` to run them against a disposable PostgreSQL 18 container.",
    );
    return;
  }

  await waitForDatabase(url);
  // 마이그레이션 스크립트는 불러오는 순간 실행되고 ./drizzle-postgres를 cwd 기준으로 찾으므로, 저장소 루트에서 자식 프로세스로 돌린다.
  const migration = spawnSync(process.execPath, ["scripts/migrate-postgres.mjs"], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: url },
    encoding: "utf8",
  });
  if (migration.status !== 0) {
    const output = migration.error?.message ?? (migration.stderr || migration.stdout);
    throw new Error(`PostgreSQL migration failed for TEST_DATABASE_URL (${redact(url)}), exit ${migration.status}:\n${output}`);
  }
}
