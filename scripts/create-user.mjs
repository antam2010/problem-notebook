// 계정을 만들거나, 이미 있는 이메일이면 비밀번호를 다시 정한다(잠금 해제, 기존 로그인 해제).
//   서버:  kubectl -n problem-notebook exec -it deploy/problem-notebook -c notebook -- node scripts/create-user.mjs 이메일
//   로컬:  docker compose exec notebook node scripts/create-user.mjs 이메일
// 첫 계정은 로그인 도입 전에 저장한 데이터(owner = "owner")를 이어받는다.
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { hashPassword } from "../lib/password.ts";

const minimumLength = 10;

function fail(message) {
  console.error(message);
  process.exit(1);
}

// 터미널에서는 입력을 화면에 보이지 않게 받는다. 파이프로 넘기면 첫 줄을 쓴다.
async function readPassword() {
  if (!process.stdin.isTTY) {
    let text = "";
    for await (const chunk of process.stdin) text += chunk;
    return text.split("\n")[0].replace(/\r$/, "");
  }
  const ask = (label) => new Promise((resolve) => {
    let value = "";
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === "\r" || character === "\n") {
          process.stdin.off("data", onData);
          process.stdin.pause();
          process.stdout.write("\r\n");
          resolve(value);
          return;
        }
        if (character === "\u0003") process.exit(130);
        value = character === "\u007f" || character === "\b" ? value.slice(0, -1) : value + character;
      }
    };
    process.stdin.on("data", onData);
    process.stdin.resume();
    process.stdout.write(label);
  });
  // 안내문을 보여주기 전에 화면 표시를 끄고, 두 번 모두 받은 뒤에 되돌린다.
  process.stdin.setEncoding("utf8");
  process.stdin.setRawMode(true);
  const first = await ask(`비밀번호(${minimumLength}자 이상): `);
  const second = await ask("한 번 더: ");
  process.stdin.setRawMode(false);
  if (first !== second) fail("두 비밀번호가 달라요.");
  return first;
}

const email = process.argv[2]?.trim().toLowerCase();
if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) fail("사용법: node scripts/create-user.mjs 이메일");
if (!process.env.DATABASE_URL) fail("DATABASE_URL이 필요해요.");

const password = await readPassword();
if (password.length < minimumLength || password.length > 200) fail(`비밀번호는 ${minimumLength}자 이상 200자 이하로 정해 주세요.`);

// 접속·저장 오류의 객체와 문구에는 DATABASE_URL(비밀번호 포함)이나 그 조각이 담길 수 있어 오류 코드만 보여 준다.
// postgres()의 동기 오류, 최상위 await의 거절, 드라이버가 await 밖에서 던지는 오류를 모두 여기서 받는다.
process.on("uncaughtException", (error) => fail(`계정을 저장하지 못했어요. DATABASE_URL(비밀번호의 특수 문자는 퍼센트 인코딩)과 DB 상태를 확인해 주세요. (오류 코드: ${error?.code ?? error?.name})`));

const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10 });
try {
  const passwordHash = await hashPassword(password);
  const outcome = await sql.begin(async (tx) => {
    await tx`lock table users in exclusive mode`;
    const [existing] = await tx`
      update users set password_hash = ${passwordHash}, failed_attempts = 0, locked_until = null
      where email = ${email} returning id`;
    if (existing) {
      await tx`delete from sessions where user_id = ${existing.id}`;
      return "비밀번호를 다시 정했어요. 이 계정의 기존 로그인은 해제했어요.";
    }
    const [{ count }] = await tx`select count(*)::int as count from users`;
    const id = count === 0 ? "owner" : randomUUID();
    await tx`insert into users (id, email, password_hash, created_at) values (${id}, ${email}, ${passwordHash}, ${Date.now()})`;
    return count === 0 ? "첫 계정을 만들었어요." : "계정을 만들었어요.";
  });
  console.log(`${outcome} (${email})`);
} finally {
  await sql.end();
}
