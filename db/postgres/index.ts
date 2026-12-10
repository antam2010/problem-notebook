import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

let connection: ReturnType<typeof postgres> | undefined;
let db: ReturnType<typeof drizzle> | undefined;

// 이 오류는 Next 서버 로그에 그대로 남는다. 주소와 그 조각은 문구에도, input·cause 속성에도 담지 않고
// 오류 코드나 검사한 항목의 이름만 밝힌다.
function invalidUrl(reason: string) {
  return new Error(
    `DATABASE_URL을 해석하지 못했어요(${reason}). postgresql://사용자:비밀번호@호스트:포트/DB이름 형식이어야 하고, ` +
      "사용자 이름과 비밀번호의 특수 문자(@ : / ? # % 등)는 퍼센트 인코딩해야 해요(@는 %40). 보안을 위해 주소는 로그에 남기지 않아요.",
  );
}

// 드라이버가 주소를 해석하다 던지는 오류(ERR_INVALID_URL)는 input 속성에 주소 전체를 담는다.
// 해석을 통과해도, 인코딩하지 않은 @ : / ? #가 든 비밀번호는 거기서 잘려 조각이 호스트·DB 이름·옵션이 되고, 이후 오류 문구에 나온다.
// 잘린 조각 뒤에는 비밀번호 다음의 진짜 @가 남으므로, 해석한 DB 이름이나 옵션에 @나 /가 있으면 잘린 것으로 본다.
// 비밀번호에 @와 쉼표가 함께 있으면 드라이버가 @ 뒤를 호스트 목록으로 읽어 조각이 호스트가 되므로, 호스트 이름 형식도 본다.
// #는 해석 결과에서 버려지므로 원래 문자열에서 찾는다. 연결은 첫 질의 때 만들어져서 여기서 검사해도 DB에 닿지 않는다.
// 호스트가 소켓 경로(PGHOST 환경 변수)면 이름 형식을 보지 않는다. 주소의 호스트에는 /가 들어갈 수 없어 잘린 조각일 수 없다.
function openConnection(url: string) {
  let sql: ReturnType<typeof postgres>;
  try {
    sql = postgres(url, { max: 5, connect_timeout: 10 });
  } catch (error) {
    const { code, name } = error as { code?: string; name?: string };
    throw invalidUrl(code ?? name ?? "unknown");
  }
  const { host, port, path, database, connection: parameters } = sql.options;
  const checks: [item: string, ok: boolean][] = [
    ["스킴", /^[a-z][a-z0-9+.-]*:\/\//i.test(url.trim())],
    ["# 문자", !url.includes("#")],
    ["호스트", Boolean(path) || host.every((name) => /^[\w.-]+$/.test(name))],
    ["포트", port.every((number) => Number.isInteger(number) && number > 0 && number < 65536)],
    ["DB 이름", !/[@/]/.test(database)],
    ["옵션", Object.entries(parameters).every(([key, value]) => /^[A-Za-z_][\w.]*$/.test(key) && !String(value).includes("@"))],
  ];
  const failed = checks.find(([, ok]) => !ok);
  if (failed) throw invalidUrl(failed[0]);
  return sql;
}

// @MX:ANCHOR: [AUTO] 앱의 모든 DB 접근이 거치는 연결 생성 지점이다(getDb, 양 도우미 저장, 테스트 도우미).
// @MX:REASON: DATABASE_URL을 해석하는 곳이 여기 하나뿐이라 여기서 던지는 오류가 그대로 서버 로그에 남는다. 주소나 비밀번호 조각을 담은 오류를 던지면 로그로 샌다.
export function getConnection() {
  if (connection) return connection;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required.");
  connection = openConnection(url);
  return connection;
}

export function getDb() {
  return db ??= drizzle(getConnection());
}

export function hasPgCode(error: unknown, code: string, constraint?: string): boolean {
  if (!(error instanceof Error)) return false;
  const detail = error as Error & { code?: string; constraint_name?: string };
  return (detail.code === code && (!constraint || detail.constraint_name === constraint)) ||
    hasPgCode(error.cause, code, constraint);
}
