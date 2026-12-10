// 계정마다 쓸 수 있는 AI 모델을 관리자가 정하고, 보고, 지운다. 서버(컨테이너) 안에서 실행한다.
//   서버:  kubectl -n problem-notebook exec -it deploy/problem-notebook -c notebook -- node scripts/set-user-models.mjs 이메일 [모델,모델,… | --reset]
//   로컬:  docker compose exec notebook node scripts/set-user-models.mjs 이메일 [모델,모델,… | --reset]
// 이메일만 주면 지금 설정을 보여 준다. 모델 목록을 주면 허용 목록을 통째로 바꾸고(첫 항목이 기본 선택),
// --reset은 설정을 지워 기본 모델(LITELLM_MODEL)로 되돌린다. LITELLM_BASE_URL이 있으면 저장하기 전에
// LiteLLM 모델 목록과 대조해 경고만 한다. LiteLLM 키와 DATABASE_URL은 출력하지 않는다.
import postgres from "postgres";
import { modelWarnings, parseModelList, resolveModel } from "../runtime/assistant-models.ts";

const usage = `사용법: node scripts/set-user-models.mjs 이메일 [모델,모델,… | --reset]
  이메일만         지금 설정 보기
  모델,모델,…      허용 모델 목록 바꾸기(첫 항목이 기본 선택)
  --reset          설정을 지워 기본 모델로 되돌리기`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

// 인자 검사는 DB에 연결하기 전에 모두 끝낸다.
const args = process.argv.slice(2);
if (args.length < 1 || args.length > 2) fail(usage);
const [input, change] = args;
const email = input.trim().toLowerCase();
if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) fail(`이메일 형식이 아니에요: ${input}\n${usage}`);
const reset = change === "--reset";
const list = change === undefined || reset ? undefined : parseModelList(change);
if (list && "error" in list) fail(list.error);
if (!process.env.DATABASE_URL) fail("DATABASE_URL이 필요해요.");

// 설정이 없는 계정이 쓰는 기본 모델. 이 스크립트의 환경에 없으면 이름을 알 수 없다.
const fallback = process.env.LITELLM_MODEL?.trim();
const unknownName = "알 수 없어요";

// 대조는 트랜잭션 밖에서 먼저 한다. LiteLLM을 기다리는 동안 행을 잠그지 않는다.
if (list) {
  const warnings = await modelWarnings(list.models, { url: process.env.LITELLM_BASE_URL, key: process.env.LITELLM_API_KEY });
  for (const warning of warnings) console.error("경고: " + warning);
}

async function show(tx, owner) {
  // 손으로 쓴 SQL의 NULL 원소는 드라이버가 글 "NULL"로 읽으므로 SQL에서 지운다. array_remove가 오류를 내는 다차원 배열은
  // null로 읽어 쓸 모델이 없게 한다(runtime/node/prompts.ts의 modelSetting과 같다).
  const [row] = await tx`select case when coalesce(array_ndims(allowed), 1) = 1 then array_remove(allowed, null) end as allowed, selected
    from assistant_models where owner = ${owner}`;
  const { choices, model } = resolveModel(row, fallback);
  if (!row) return ["관리자 설정이 없어 기본 모델(LITELLM_MODEL)을 써요.", `지금 쓰일 모델: ${model ?? unknownName}`];
  return [
    `허용 모델: ${choices.join(",") || "없음"}`,
    `고른 모델: ${row.selected ?? "없음"}`,
    `지금 쓰일 모델: ${model ?? "정할 수 없어요. 쓸 수 있는 이름이 없으니 다시 지정하거나 --reset 하세요."}`,
  ];
}

// @MX:WARN: [AUTO] 계정의 허용 목록을 통째로 바꾸고, 새 목록에 없는 고른 모델을 지운다.
// @MX:REASON: 오타는 LiteLLM 대조가 경고만 하고 그대로 저장되며, 그 계정의 작업은 다시 지정할 때까지 실패한다.
// @MX:SPEC: SPEC-ASSIST-003
async function assign(tx, owner, models) {
  // 바꾸기 전의 고른 모델을 잠근 채 읽어 지웠는지 정확히 알린다. 그동안 사용자의 저장은 기다렸다가 새 목록으로 다시 검사된다.
  const [before] = await tx`select selected from assistant_models where owner = ${owner} for update`;
  // 목록을 바꾸는 같은 문장에서 새 목록에 없는 고른 모델을 지운다.
  const [row] = await tx`
    insert into assistant_models (owner, allowed) values (${owner}, ${models})
    on conflict (owner) do update set allowed = excluded.allowed,
      selected = case when assistant_models.selected = any(excluded.allowed) then assistant_models.selected end
    returning allowed, selected`;
  const { choices, model } = resolveModel(row, fallback);
  return [
    "허용 모델을 저장했어요.",
    `허용 모델: ${choices.join(",")}`,
    ...(before?.selected && !row.selected ? [`고른 모델을 지웠어요: ${before.selected}(새 목록에 없어요)`] : []),
    `지금 쓰일 모델: ${model}`,
  ];
}

async function clear(tx, owner) {
  const removed = await tx`delete from assistant_models where owner = ${owner} returning owner`;
  return [removed.length ? "관리자 설정을 지웠어요." : "지울 관리자 설정이 없어요.", `이제 기본 모델(LITELLM_MODEL)을 써요: ${fallback || unknownName}`];
}

// DB 오류를 보여 주는 한 곳이다. 이 출력은 운영자의 터미널 기록과 kubectl 로그에 남는다.
// @MX:NOTE: [AUTO] 연결하기 전의 오류는 문구를 숨기고 오류 코드(없으면 이름)만 보여 준다. DATABASE_URL의 조각이 드라이버·서버 문구에 담기기 때문이다.
// @MX:SPEC: SPEC-ASSIST-003
// 인코딩하지 않은 비밀번호는 호스트나 DB 이름으로 잘린다. 그 조각이 드라이버의 문구(getaddrinfo ENOTFOUND …)와
// 서버의 문구(database "…" does not exist)에 나온다. 주소를 해석하지 못한 오류는 input 속성에 주소 전체를 담으므로 오류 객체도 통째로 찍지 않는다.
// 연결한 뒤의 SQL 오류 문구에는 주소가 담기지 않으므로 그대로 보여 준다.
let connected = false;

function reason(error) {
  if (connected) return error instanceof Error ? error.message : "알 수 없는 오류";
  return `DB에 연결하지 못했어요. DATABASE_URL(비밀번호의 특수 문자는 퍼센트 인코딩)과 DB 상태를 확인해 주세요. (오류 코드: ${error?.code ?? error?.name ?? "알 수 없음"})`;
}

// postgres()의 동기 오류와 await의 거절은 아래 catch가 받는다. 드라이버가 await 밖에서 던지는 오류(예: 호스트 목록의 잘못된 포트)는 이 핸들러가 받는다.
process.on("uncaughtException", (error) => fail(`DB 작업에 실패했어요: ${reason(error)}`));

let sql;
try {
  sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10 });
  const lines = await sql.begin(async (tx) => {
    // 이 함수는 BEGIN이 끝난 뒤에 불린다. 접속, 인증, DB 이름 확인을 지났으니 이 뒤의 오류는 연결 오류가 아니다.
    connected = true;
    const [user] = await tx`select id from users where email = ${email}`;
    if (!user) return null;
    if (reset) return clear(tx, user.id);
    return list ? assign(tx, user.id, list.models) : show(tx, user.id);
  });
  if (lines) console.log([`계정: ${email}`, ...lines].join("\n"));
  else {
    console.error(`가입된 계정이 없어요: ${email}`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`DB 작업에 실패했어요: ${reason(error)}`);
  process.exitCode = 1;
} finally {
  await sql?.end();
}
