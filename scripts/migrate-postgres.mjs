import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

let connected = false;

// 이 출력은 컨테이너 로그에 남으므로 DATABASE_URL(비밀번호 포함)이 섞일 수 있는 것은 출력하지 않는다.
// 오류 객체는 통째로 출력하지 않는다. 주소를 해석하지 못한 오류는 input 속성에 주소 전체를 담는다.
// 연결하기 전에는 오류 문구도 숨긴다. 인코딩하지 않은 비밀번호는 호스트나 DB 이름으로 잘려 문구에 나온다.
// 연결한 뒤의 오류는 마이그레이션에서 나므로 원인을 찾을 수 있게 문구와 상세 정보를 남긴다.
function report(error) {
  if (!connected) {
    console.error(`Could not connect to the database (${error?.code ?? error?.name}). Check DATABASE_URL (percent-encode special characters in the password) and that the server is reachable. The driver message is hidden because it can contain the password.`);
  } else {
    console.error("Migration failed.");
    for (let current = error; current; current = current.cause) {
      for (const field of ["message", "code", "detail", "hint"]) if (current[field]) console.error(`${field}: ${current[field]}`);
    }
  }
  process.exit(1);
}

// postgres()의 동기 오류, 최상위 await의 거절, 드라이버가 await 밖에서 던지는 오류(예: 호스트 목록의 잘못된 포트)를 모두 여기서 받는다.
process.on("uncaughtException", report);

const connection = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10 });
try {
  await connection`select pg_advisory_lock(347611929, 1)`;
  connected = true;
  await migrate(drizzle(connection), { migrationsFolder: "./drizzle-postgres" });
} finally {
  await connection.end();
}
