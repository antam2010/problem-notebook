# SPEC-ASSIST-003 구현 계획

> run 단계가 따를 계획이다. 파일과 줄 위치는 2026-12-04에 `3778d1a`(origin/main)에서 읽은 값이다. run 단계는 §C에 따라 위치를 다시 확인한 뒤 시작한다.
>
> 검토는 §A.2부터 읽는다. 바뀔 가능성이 큰 결정(저장 모양, 모델을 정하는 규칙, 관리자 스크립트, API와 화면, 생성과 상태 확인)을 앞에 두고 기계적인 작업은 뒤에 두었다. 사용자에게 물을 미결 질문은 없다. 계획 단계 기본값 여덟 가지(D20~D27)는 2026-12-04 계획 승인으로 확정되었다.

## §A 맥락과 결정

### A.1 요청과 목적

계정마다 쓸 수 있는 AI 모델을 관리자가 정하고, 사용자는 AI 지시문 화면에서 그 안의 모델을 고르며, 서버는 생성할 때마다 다시 확인한다. 지금은 모든 계정이 기본 모델 하나를 쓴다(`runtime/node/assistant.ts:25-30`, `:41`).

목표는 셋이다.

1. 계정마다 허용 모델 목록을 두고, 관리자가 서버 안에서 스크립트로 정한다(D15, D20, D23).
2. 사용자는 허용 모델 목록 안에서 고르고, 고른 값은 계정에 저장된다(D16, D24).
3. 생성과 상태 확인 때마다 서버가 DB 값으로 모델을 다시 정한다. 브라우저가 보낸 이름은 쓰지 않는다(D17, D21, D26).

### A.2 먼저 검토할 설계 결정 (바뀔 가능성이 큰 순서)

#### 1. 저장 모양 — 새 표 `assistant_models` (D20)

| 칸 | 형식 | 뜻 |
|---|---|---|
| `owner` | `text`, 기본 키, `users.id` 참조(`on delete cascade`) | 계정 |
| `allowed` | `text[]`, not null | 허용 모델 목록. 순서가 있고 첫 항목이 기본 선택 |
| `selected` | `text`, null 허용 | 고른 모델 |

- 행이 없으면 설정이 없는 계정이고, 기본 모델을 쓴다(D14).
- drizzle 이름은 `assistantModels`다. `db/postgres/schema.ts:83`의 주석처럼 Node 전용인 이유를 적는다.
- 외래 키는 `sessions`의 선례(`db/postgres/schema.ts:105`)를 따른다. 계정이 지워지면 설정도 함께 지워진다.
- 목록을 `text[]`로 두는 이유: 같은 프로세스에서 drizzle(`getDb()`)이 먼저 초기화되지 않으면, 원시 SQL로 넣은 jsonb 배열이 postgres.js 기본 직렬화를 한 번 더 거쳐 jsonb 문자열로 저장되는 것이 확인되었다(`runtime/node/assistant.db.test.ts:9-10`, SPEC-INFRA-001 progress.md §E.2 M1). drizzle로 읽으면 문자열을 다시 풀어 배열이 돌아오지만, 원시 SQL로 읽는 쪽과 DB 안에서 도는 조건은 문자열을 그대로 본다. 이 SPEC에서는 스크립트가 앱과 다른 프로세스에서 postgres.js 원시 SQL로 목록을 쓰고 읽으며, 사용자 저장은 "목록에 있을 때만" 조건을 SQL 문장에 건다(2번). 문자열로 읽힌 목록에 `includes`로 "들어 있는가"를 물으면 부분 문자열 검사가 되어 `"aut"`도 통과한다. `text[]` 칸에는 배열만 들어가므로 저장 모양이 하나다.
- 읽을 때 모양을 확인한다. 배열이 아니거나 이름 규칙에 맞지 않는 항목은 버리고, 남는 이름이 없으면 "정할 수 없음"으로 본다(2번, REQ-ASSIST-003-010).
- 버린 대안: jsonb(`schema.ts:11` 선례, 위 위험), `users` 표에 칸 두 개(`:94-101`, 로그인 표에 AI 설정이 섞임), 외래 키 없는 표(`:84-90` 방식, 지운 계정의 행이 남음).
- 검증하지 않은 것: postgres.js로 `text[]`를 쓰는 호출 모양과 drizzle-kit이 만드는 SQL. M1·M4의 DB 시험으로 확인한다(§B.3 U2).

#### 2. 지금 쓰일 모델을 정하는 규칙 (D21, D22)

규칙은 순수 함수 하나에 둔다(`runtime/assistant-models.ts`).

| 입력 | 지금 쓰일 모델 |
|---|---|
| 관리자 설정 없음 | 기본 모델(`LITELLM_MODEL`) |
| 고른 모델이 허용 목록에 있음 | 고른 모델 |
| 고른 모델이 없거나 목록에 없음 | 목록의 첫 항목 |
| 목록이 비었거나 규칙에 맞는 이름이 없음 | 정할 수 없음 |

- 표의 "허용 목록"은 읽은 목록에서 이름 규칙에 맞지 않는 항목만 버린 것이다. 행 전체를 버리지 않는다. 예를 들어 `{"auto","bad name"}`은 `auto` 하나로 보고, 고른 모델이 없으면 지금 쓰일 모델은 `auto`다(REQ-ASSIST-003-010, AC-ASSIST-003-014의 4번).
- 쓰는 곳은 넷이다. 생성, 상태 확인, 설정 읽기, 스크립트의 보기 명령. 한 규칙을 함께 쓰므로 `@MX:ANCHOR`를 단다(§I).
- 관리자 설정이 있으면 그 목록이 전부다. 목록에 기본 모델이 없어도 기본 모델을 더하지 않는다(D22).
- AI를 켜고 끄는 것은 지금처럼 환경 변수만 본다(`runtime/node/assistant.ts:42`). 관리자 설정이 AI를 켜면 `runtime/assistant-generate.ts:60`의 규칙 모드 분기와 어긋난다.
- 고른 모델 정리: 스크립트는 목록을 바꾸는 같은 문장 안에서 새 목록에 없는 고른 모델을 지운다. 사용자의 저장은 "그 이름이 목록에 있을 때만 바꾼다"를 갱신 문장 하나의 조건으로 건다. 검사와 쓰기 사이에 목록이 바뀌는 틈을 없애기 위해서다.
- 그래도 생성은 작업마다 목록을 다시 보므로, 어떤 순서로 겹쳐도 목록 밖의 모델은 불리지 않는다(D17).
- 버린 대안: 고른 모델이 목록에 없을 때 기본 모델로 가기(기본 모델이 그 계정에 허용되지 않았을 수 있어 D17과 어긋남), 작업 실패(관리자가 목록을 줄일 때마다 사용자의 작업이 실패함).

#### 3. 관리자 스크립트 (D15, D23)

| 명령 | 하는 일 |
|---|---|
| `node scripts/set-user-models.mjs <이메일> <모델,모델,…>` | 허용 목록을 통째로 바꾸고, 새 목록에 없는 고른 모델을 지운 뒤, 저장한 목록과 지금 쓰일 모델을 출력(고른 모델을 지웠으면 그 사실도 출력) |
| `node scripts/set-user-models.mjs <이메일>` | 허용 목록, 고른 모델, 지금 쓰일 모델을 출력. 바꾸지 않음 |
| `node scripts/set-user-models.mjs <이메일> --reset` | 관리자 설정을 지움(기본 모델로 되돌림) |

- 실행 위치: `scripts/create-user.mjs:1-4`처럼 kubectl이나 compose로 컨테이너 안에서 실행한다(`README.md:183`). 머리 주석에 두 실행 명령을 적는다.
- 인자 검사는 DB에 연결하기 전에 한다(`create-user.mjs:52-54`의 순서). 운영 이미지에서 인자 없이 실행해도 사용법이 나온다(AC-ASSIST-003-015).
- 인자 해석: 두 번째 인자가 정확히 `--reset`일 때만 초기화다. 그 밖의 두 번째 인자는 모델 목록으로 읽으므로 `-x` 같은 값은 이름 규칙에서 거절된다. 인자가 없거나 셋 이상이면 사용법 오류다(AC-ASSIST-003-008).
- 이메일: 앞뒤 공백을 지우고 소문자로 바꾼 뒤 `create-user.mjs:53`의 정규식으로 확인한다. 로그인도 소문자로 찾는다(`runtime/node/session.ts:14`). 가입된 계정이어야 한다.
- 모델 이름: 영문·숫자로 시작, 영문·숫자와 `.` `_` `-` `:` `/` `@`, 128자 이하, 대소문자 구분, 계정당 20개까지. 빈 항목은 버리고 같은 이름은 처음 것만 남긴다. `/`·`:`·`@`는 `openai/gpt-4o`, `llama3:8b` 같은 이름 때문에 허용한다.
- DB: `DATABASE_URL` 확인(`:54`), `postgres(url, { max: 1, connect_timeout: 10 })`(`:59`), 트랜잭션 하나(`:62-75`, `try`는 `:60`), 끝나면 `sql.end()`(`:77-79`).
- 규칙 모듈: `runtime/assistant-models.ts`를 확장자까지 적어 가져온다(`create-user.mjs:7`의 `../lib/password.ts` 선례, `package.json:80`의 `"type": "module"`). 운영 이미지와 CI는 Node 24다(`Dockerfile:1`, `:9`, `.github/workflows/ci.yml:56-58`).
- 보기 명령은 설정이 없으면 기본 모델을 쓴다고 알리고, 스크립트 환경의 `LITELLM_MODEL` 값을 이름으로 보인다. 값이 없으면 이름 대신 `알 수 없어요`를 적는다(`undefined`나 빈 이름을 쓰지 않는다).
- LiteLLM 대조(경고만):
  - `LITELLM_BASE_URL`이 있을 때만 한다. 주소 규칙은 `chatEndpoint`(`runtime/assistant-generate.ts:29`)와 같다. `/v1`로 끝나면 `/models`를, 아니면 `/v1/models`를 붙인다. 인증 머리글은 `requestHeaders`(`:30`)와 같다.
  - `GET` 한 번이고, 제한 시간은 상태 확인의 10초(`:33-44`)를 넘지 않는다. 응답의 `data[].id`와 비교한다.
  - 없는 이름은 이름마다 경고한다. 연결 실패, 시간 초과, 형식이 틀린 응답은 "확인하지 못했어요" 경고를 낸다. 두 경우 모두 저장은 한다.
  - 경고만 하는 이유: LiteLLM에서 `model_info.discoverable: false`인 모델은 `GET /v1/models`에 나오지 않지만 호출은 된다(https://docs.litellm.ai/docs/proxy/model_access). 목록에 없다고 거절하면 쓸 수 있는 모델을 막을 수 있다.
  - 대조 함수는 `fetch`를 인자로 받아 단위 시험에서 대역을 넣는다.
- 출력에 LiteLLM 키와 `DATABASE_URL`을 담지 않는다(AC-ASSIST-003-009의 f).
- 출력 문구는 인수 기준이 확인하는 부분 문자열을 담는다. 설정이 없는 계정을 볼 때 `기본 모델`과, 스크립트 환경에 `LITELLM_MODEL`이 없으면 이름 대신 `알 수 없어요`(AC-ASSIST-003-002의 3번과 5번, 5번에서는 출력에 `undefined`가 없어야 한다), 고른 모델을 지웠을 때 `고른 모델을 지웠어요`(AC-ASSIST-003-005), 가입되지 않은 이메일은 `가입된 계정이 없어요`(AC-ASSIST-003-006), 잘못된 입력은 AC-ASSIST-003-008의 표, 대조하지 못했을 때 `확인하지 못했어요`(AC-ASSIST-003-009)다. 오류는 `create-user.mjs`의 `fail`(`:11-14`)처럼 표준 오류에 쓰고 종료 코드 1로 끝낸다.
- 버린 대안: 목록에 없으면 거절하고 `--force`로만 저장(위 숨김 모델 때문), 대조 없음(오타를 늦게 안다).

#### 4. API와 화면 (D16, D24)

API(`runtime/node/prompts.ts`):

- 읽기(GET): 기존 `{prompts}`에 `models: {choices, selected}`를 더한다. `choices`는 고를 수 있는 모델 목록, `selected`는 지금 쓰일 모델이다. AI가 꺼져 있거나 모델을 정할 수 없으면 `choices`는 빈 목록, `selected`는 `null`이다.
- 저장(PATCH): 본문이 `{moduleId, prompt}`이면 지금처럼 지시문을 저장하고, `{model}`이면 고른 모델을 저장한다. 고른 모델 저장은 "이 계정의 행이고, 이름이 목록에 있음"을 조건으로 건 갱신 문장 하나로 하고, 바뀐 행이 없으면 400이다. 행을 새로 만들지 않는다. 이름 규칙에 맞지 않으면 DB를 보지 않고 400이다. 고른 모델 저장의 400은 두 경우 모두 응답 본문이 `{"error":"고를 수 없는 모델이에요."}`다(AC-ASSIST-003-001의 가짜 서버도 같은 본문을 돌려준다). 지시문 검사용 `invalid()`(`:12`)는 쓰지 않는다. 그 문구는 지시문 길이 안내인데, 화면은 응답의 `error`를 그대로 보이므로(`app/api-client.ts:15`, `app/prompt-settings.tsx:95`) 그 함수를 쓰면 "AI 모델" 아래 줄에 지시문 길이 안내가 뜬다. 본문 한도는 지금 그대로다(`:33`).
- 두 요청 모두 응답은 `{prompts, models}`다. 기존 시험은 `promptsOf`(`runtime/node/prompts.db.test.ts:26`)로 `prompts`만 읽으므로 칸이 늘어도 깨지지 않는다.
- 본문의 `owner` 같은 모르는 칸은 버리고 로그인한 계정만 다룬다(`prompts.db.test.ts:72-73`의 기존 확인).
- 지시문 쪽(기본 지시문이면 행 삭제 `:37-38`, upsert `:39-40`, DELETE `:44-51`)은 그대로다(C-17).
- Sites는 이미 이 API에 404를 돌려주고(`runtime/sites/prompts.ts:3-6`), Sites에서는 메뉴도 숨긴다(`app/notebook.tsx:31-32`, `runtime/sites/account.ts:4`). 그래서 Sites 파일, `app/api/prompts/route.ts`, `runtime/selected/prompts.ts`, `app/api-client.ts:7`은 바꾸지 않는다.

화면(`app/prompt-settings.tsx`, `app/globals.css`):

- 고를 수 있는 모델이 2개 이상이면 "AI 모델" 고르기를 안내 문단(`:144`의 `prompt-note`) 곁에 전체 폭으로 둔다(`globals.css:409`의 `.prompt-note`와 같은 폭).
- 고르면 바로 저장한다(따로 저장 버튼 없음). 안내는 고르기 바로 아래 한 줄에 보인다. 지시문 카드의 결과 줄(`:172`)은 `result.id`(`:43`)가 같은 카드 안에서만 그려지므로, 고르기는 자기 안내 줄을 따로 두고 모양은 그 결과 줄을 따른다. 성공하면 `study-message`와 `role="status"`로 지시문 저장과 같은 안내 "저장했어요. 다음 AI 요청부터 써요."(`:93`)를 보인다. 실패하면 `form-error`와 `role="alert"`로 서버 안내를 보이고(`send`의 방식, `:86-99`), 선택을 고르기 전의 모델(지금 쓰일 모델)로 되돌린다. 선택을 되돌리는 것은 `send`에 없는 새 동작이다. 성공과 실패 모두 AC-ASSIST-003-001의 헤드리스 브라우저 확인이 본다(REQ-ASSIST-003-008).
- 폭 860px 이하에서는 고르기와 그 안내 줄을 목록 보기에서 보이고 상세 보기에서 숨긴다(`globals.css:422`의 숨김 목록에 더한다).
- 메뉴 이름 "AI 지시문"(`app/notebook.tsx:29`)은 그대로다.
- 화면 확인 방식(감사 결함 14): 고르기를 보일지 정하는 규칙은 비교 하나(`choices.length >= 2`)라 순수 함수나 새 파일로 떼지 않는다. 대신 AC-ASSIST-003-001·004의 화면 부분을 스크립트로 돌리는 헤드리스 브라우저 확인으로 보고 결과 파일을 남긴다.
  - 이유: 비교 하나를 함수로 떼어 단위 시험을 붙여도, 실제로 보이는지와 폭 860px 이하 상세 보기에서 CSS로 숨는지는 증명하지 못한다. `.tsx`는 커버리지 범위 밖이고(`vitest.config.ts:25`), 시험 환경은 `node`이며(`vitest.config.ts:17`), `package.json`에는 DOM 시험 도구(jsdom, happy-dom, testing-library, playwright, puppeteer)가 없다(2026-12-04 확인).
  - 방법: SPEC-ASSIST-002 M2의 브라우저 확인을 따른다(그 progress.md `:305`, `:324`, `:487-490`). 실제 `PromptSettings`(`app/prompt-settings.tsx:37`)와 `app/globals.css`를 올린 시험 페이지를 esbuild로 묶고, `/api/prompts` 요청(`app/api-client.ts:8`이 `/api/` 뒤에 경로를 붙인다)은 손으로 쓴 가짜 서버가 받는다. 헤드리스 크롬은 Node 24의 `WebSocket`으로 CDP에 연결해 움직이고, 폭은 `Emulation`으로 1280px과 390px을 흉내 낸다.
  - 장면: 모델 2개(`["strong","auto"]` 순서), 지금 쓰일 모델 `auto`인 넓은 화면(보이고 `auto` 선택)에서 `strong`을 고르는 장면 둘, 모델 2개의 390px 목록 보기(보임)와 상세 보기(숨김), 모델 1개의 넓은 화면과 390px 목록 보기(숨김). 고르는 장면에서는 지금 쓰일 모델을 일부러 목록의 첫 항목이 아닌 값으로 둔다(AC-ASSIST-003-001). 가짜 서버는 받은 요청의 방식과 본문을 기록하고, 고르는 장면 하나에서는 PATCH에 200과 `strong`이 선택된 설정 응답을, 다른 하나에서는 400과 본문 `{"error":"고를 수 없는 모델이에요."}`(위 API의 저장과 같은 본문)를 돌려준다.
  - 고르는 장면에서 보는 것: 두 장면 모두 `/api/prompts` PATCH 1회와 본문 `{"model":"strong"}`(다른 칸 없음). 200이면 고르기 아래 `role="status"` 줄의 글자 `저장했어요. 다음 AI 요청부터 써요.`와 선택 `strong`, 400이면 고르기 아래 `role="alert"` 줄의 글자 `고를 수 없는 모델이에요.`, 고르기 아래 `role="status"` 줄이 보이지 않음, `auto`로 되돌아간 선택.
  - 남기는 것: 시험 페이지와 구동 스크립트는 저장소 밖 임시 폴더에 둔다. 다시 돌릴 수 있는 사본과 결과 `m3-browser-check.txt`(검사마다 PASS나 FAIL 한 줄, 끝에 `checks=N failed=M`)는 `.moai/state/verify/SPEC-ASSIST-003/`에 둔다. 이 폴더는 git이 추적하지 않는다(`.gitignore:76`). 새 의존성과 저장소 파일은 더하지 않는다(§D).
- 버린 대안: 새 `/api/models` 경로(Next 경로, 선택 모듈, Node 처리기, Sites 대역, 클라이언트 경로 목록까지 다섯 곳을 고쳐야 하고, Sites 대역은 D19와 어긋난다. `vite.config.ts:41-53`, `ci.yml:79-80`), 도우미 목록 응답에 싣기(`runtime/assistant-service.ts:54`와 Sites `mode`(`runtime/sites/assistant.ts:19`)까지 바뀜).

#### 5. 생성과 상태 확인 (D17, D25, D26)

생성(`runtime/node/assistant.ts:41`):

- AI 모드일 때 작업마다 DB에서 지금 쓰일 모델을 정해 `generateDraft`의 `model`로 넘긴다. 다시 시도도 `run()`을 거치므로 그때 다시 정한다. 다시 시도는 실패한 작업을 대기 상태로 되돌린 뒤 `run()`을 다시 예약한다(`runtime/assistant-service.ts:72-83`). 목록을 줄인 뒤의 다시 시도는 AC-ASSIST-003-013의 2번이 확인한다.
- AI가 꺼져 있으면 DB를 보지 않는다. `generateDraft`가 지금처럼 규칙 모드로 간다(`runtime/assistant-generate.ts:60`).
- 텍스트 모델을 정할 수 없으면 오류를 던져 작업을 실패시킨다. `runtime/assistant-service.ts:37-41`이 오류 이름만 남기고(`:38`) 실패 안내(`:39-40`)를 쓴다. 모델을 빈 값으로 넘기면 `:60`에서 규칙 모드 결과가 나오므로 그렇게 하지 않는다(§G R9).
- 사진이 있고 사진 모델이 설정된 작업은 `:89`의 `draft.image && vision ? vision : model`이 그대로 사진 모델을 고른다(D18). 이 작업은 텍스트 모델을 쓰지 않으므로, 계정의 목록을 정할 수 없어도 실패시키지 않는다. 다만 `generateDraft`는 `model`이 비어 있으면 사진 작업도 규칙 모드로 보내므로(`:60`), 이때도 빈 `model`을 넘기지 않는다(AC-ASSIST-003-014의 3번).
- 브라우저가 보낸 이름: 도우미 요청 본문은 `app/assistant-model.ts:24-34`의 `draftAction`이 받는데, `z.object`(`:23`)가 모르는 칸을 버리므로 `model`은 서버 처리에 닿지 않는다. 생성은 DB 값만 쓴다.
- `runtime/assistant-generate.ts`는 바꾸지 않는다.

실패(D25):

- 지금의 일반 실패를 그대로 쓴다. 호출은 한 번(`runtime/assistant-generate.ts:85`), 실패 응답은 `LiteLLMRequestError`(`:92-96`), 안내는 서비스의 일반 문구다(`runtime/assistant-service.ts:37-41`).
- 다른 모델로 다시 부르지 않는다. 4분 lease(`runtime/assistant-service.ts:29`)는 호출 한 번을 전제로 하고, 사용자가 고른 모델을 몰래 바꾸지 않기 위해서다.
- 버린 대안: 4xx에 맞춘 안내(여러 공유 파일을 바꿔야 함), 다음 모델로 다시 부르기.

상태 확인(D26):

- `runtime/assistant-service.ts:15`의 `available`이 계정 id를 받게 바꾸고, `:50`에서 `user.userId`(`:45-46`)를 넘긴다.
- Node의 `available(owner)`: 계정의 지금 쓰일 모델을 정하고, 정할 수 없으면 확인 없이 `false`다. 정하면 모델 이름별 30초 캐시로 `checkModel`을 부른다(`runtime/node/assistant.ts:32-37`을 이름마다 둔다). 캐시는 실제로 쓰인 이름 수만큼만 커진다.
- Sites의 `available: async () => false`(`runtime/sites/assistant.ts:20`)는 인자를 받지 않아도 새 형식에 그대로 대입되므로 Sites 파일은 바꾸지 않는다.
- 응답 모양 `{ai, up}`은 그대로다. 화면은 `ai && !up`이면 "AI 꺼짐"으로 보이고 AI 요청을 막는다(`app/study-assistant.tsx:17`, `:177-185`, `app/assistant-view-model.ts:179-181`, `:238`).
- 계정 모델로 확인하는 이유: 기본 모델만 보면 `auto`가 내려가고 `strong`이 살아 있을 때 `strong` 계정까지 막히고, 반대일 때는 `strong` 계정의 실패를 미리 알리지 못한다.
- 버린 대안: 기본 모델만 확인(지금 그대로), 모델별 상태 표(응답 모양이 바뀜).

#### 6. 도우미 창은 그대로 (D27)

- 칩은 모드만 보인다(`app/assistant-view-model.ts:238`, `app/study-assistant.tsx:431`).
- 모델 이름을 보이려면 계정별 `mode`(`runtime/assistant-service.ts:13`, `:54`), Sites `mode`(`runtime/sites/assistant.ts:19`), 화면 상태(`app/study-assistant.tsx:56`, `:101`, `:107`), `Mode` 형식(`app/assistant-view-model.ts:6`), 칩 시험(`app/assistant-view-model.test.ts:856`)까지 바꿔야 해 Tier M 상한을 넘는다. 후속 후보로 남긴다(spec.md §6).

### A.3 사용자 결정과 계획에 미치는 영향

| ID | 결정 | 계획에 미치는 영향 |
|---|---|---|
| D13 | 키 하나 | 스크립트의 LiteLLM 대조도 앱과 같은 키를 쓴다. 응답과 출력에 키가 없다(AC-ASSIST-003-001) |
| D14 | 설정이 없으면 기본 모델 | 2번 표 첫 줄. AC-ASSIST-003-003 |
| D15 | 관리자 스크립트 | 3번, M4. AC-ASSIST-003-001·002·005·006·008·015 |
| D16 | "AI 모델"은 2개 이상일 때만 | 4번 화면, M3. AC-ASSIST-003-001·004(헤드리스 브라우저 확인) |
| D17 | 생성마다 다시 확인 | 2번·5번. AC-ASSIST-003-005·007·013·014 |
| D18 | 사진 모델 공용 | 5번. AC-ASSIST-003-010·014 |
| D19 | Node 전용 | §A.5, spec.md C-12. AC-ASSIST-003-015 |
| D20 | 새 표, `text[]`, 외래 키 | 1번, M1 |
| D21 | 모델을 정하는 규칙 하나 | 2번, M1 |
| D22 | 목록이 전부, 빈 목록 없음, AI는 환경 변수로만 | 2번. AC-ASSIST-003-008·011 |
| D23 | 스크립트 명령과 이름 규칙, 경고만 하는 대조 | 3번, M4. AC-ASSIST-003-008·009 |
| D24 | `/api/prompts` 넓히기 | 4번, M2. AC-ASSIST-003-001·007 |
| D25 | 일반 실패 유지 | 5번. AC-ASSIST-003-013 |
| D26 | 계정 모델로 상태 확인 | 5번, M2, §B.2. AC-ASSIST-003-012 |
| D27 | 도우미 창은 그대로 | 6번, §A.5 |

### A.4 EXTEND 범위 (바꾸거나 새로 만드는 파일)

| 표시 | 파일 | 할 일 | 마일스톤 |
|---|---|---|---|
| [MODIFY] | `db/postgres/schema.ts` | `assistantModels` 표, `:83` 방식의 Node 전용 주석 | M1 |
| [NEW] (생성) | `drizzle-postgres/0005_<이름>.sql` | 표를 더하는 마이그레이션 | M1 |
| [NEW] (생성) | `drizzle-postgres/meta/0005_snapshot.json` | 스냅숏 | M1 |
| [MODIFY] (생성) | `drizzle-postgres/meta/_journal.json` | 0005 항목 | M1 |
| [NEW] | `runtime/assistant-models.ts` | 이름 규칙, 목록 정리, 읽은 값 확인, 지금 쓰일 모델 정하기, 모델 목록 주소, LiteLLM 대조(`fetch` 주입). 지울 수 있는 타입 문법만 쓰고 아무것도 가져오지 않는다. 커버리지 범위(`vitest.config.ts:25`의 `runtime/*.ts`)에 든다 | M1 |
| [NEW] | `runtime/assistant-models.test.ts` | 단위 시험 | M1 |
| [MODIFY] | `runtime/node/prompts.ts` | 설정 읽기, GET의 `models`, PATCH의 `{model}`(갱신 문장 하나) | M2 |
| [MODIFY] | `runtime/node/assistant.ts` | `:41` 작업마다 모델 정하기와 정할 수 없을 때 실패, `:32-37` 계정 모델로 상태 확인(이름별 30초 캐시) | M2 |
| [MODIFY] | `runtime/assistant-service.ts` | `:15` `available`이 계정 id를 받음, `:50`에서 `user.userId`를 넘김 | M2 |
| [NEW] | `runtime/node/assistant-models.db.test.ts` | 설정 API, 생성 모델, 스크립트 왕복 DB 시험 | M2, M4 |
| [MODIFY] | `runtime/node/assistant-status.test.ts` | 설정 읽기 대역, AC-ASSIST-003-012 경우 추가 | M2 |
| [MODIFY] | `runtime/assistant-service.test.ts` | `available`이 계정 id로 불리는지 확인(`:8`) | M2 |
| [MODIFY] | `app/prompt-settings.tsx` | "AI 모델" 고르기, 고르면 저장, 고르기 아래 안내 줄 | M3 |
| [MODIFY] | `app/globals.css` | 고르기 전체 폭(`:409`처럼), 상세 보기에서 숨김(`:422`) | M3 |
| [NEW] | `scripts/set-user-models.mjs` | 관리자 스크립트 | M4 |
| [MODIFY] | `Dockerfile` | `:17-18` 곁에 COPY 두 줄(스크립트, `runtime/assistant-models.ts`) | M4 |
| [MODIFY] (선택) | `.github/workflows/ci.yml` | `:91-92` 뒤에 이미지 안 스크립트 사용법 확인 | M4 |
| [MODIFY] (선택) | `compose.yaml` | `:10` 곁에 스크립트 실행 주석 | M4 |
| [MODIFY] | `app/login/page.tsx` | 로그인에 성공하면 `router.replace("/")` 대신 `window.location.replace("/")`로 첫 화면을 열어 문서를 새로 읽고, 쓰지 않게 된 `useRouter`를 지운다. 로그인 요청과 세션 처리는 그대로다(§G R16) | 수정 3회차(동기화 감사 F14) |

손으로 쓰는 파일은 수정 3회차에 더한 `app/login/page.tsx`를 포함해 14개(선택 포함 16개)이고, drizzle-kit이 만드는 파일이 3개다. 만들어지는 파일은 설계 판단을 담지 않으므로 Tier M으로 판단했다(`spec-workflow.md`의 Tier 기준은 지침이다).

### A.5 PRESERVE 목록 (건드리지 않는 파일)

| 표시 | 파일 | 이유 |
|---|---|---|
| [EXISTING] | `runtime/sites/**`, `db/schema.ts`, `drizzle/` | Node 전용(D19, spec.md C-12). Sites의 `available`은 새 형식에 그대로 대입된다 |
| [EXISTING] | `runtime/assistant-generate.ts` | 넘겨받은 `model`을 그대로 쓴다. 사진 모델 선택(`:89`)과 규칙 모드 분기(`:60`)를 바꾸지 않는다 |
| [EXISTING] | `runtime/assistant-store.ts` | 초안 저장은 바뀌지 않는다 |
| [EXISTING] | `runtime/selected/*`, `app/api/*`, `app/api-client.ts` | 새 경로가 없다(D24) |
| [EXISTING] | `app/study-assistant.tsx`, `app/assistant-view-model.ts` | 응답 모양 `{ai, up}`이 그대로이고 모델 이름을 보이지 않는다(D26, D27) |
| [EXISTING] | `vite.config.ts`, `vitest.config.ts` | 새 런타임 선택 모듈이 없고 커버리지 설정을 바꾸지 않는다 |
| [EXISTING] | `scripts/create-user.mjs`, `lib/password.ts` | 틀로만 참고한다 |
| [EXISTING] | `deploy/k3s/*` | 마이그레이션은 기존 initContainer가 적용한다(`deploy/k3s/deployment.yaml:25-28`) |
| [EXISTING] | `test/*`, `runtime/node/prompts.db.test.ts` | 시험 환경과 기존 지시문 시험은 고치지 않은 채 통과해야 한다 |
| [EXISTING] | `package.json`, `package-lock.json` | 새 의존성이 없다 |
| [EXISTING] | `.moai/project/*.md`, `README.md`, `problem-notebook-spec.md`, `CHANGELOG.md`, `.env.example` | 문서는 sync 단계에서 고친다(spec.md §6) |
| [EXISTING] | `.env` | 비밀값이 있다. 읽지도 커밋하지도 않는다 |

## §B 알려진 문제 (현재 코드 분석)

### B.1 지금 코드에서 확인한 사실

줄 번호는 2026-12-04에 `3778d1a`에서 읽은 값이다.

| # | 사실 | 위치 | 쓰는 곳 |
|---|---|---|---|
| F1 | 설정은 부를 때마다 환경 변수를 읽고, 텍스트 모델은 `LITELLM_MODEL` 하나다 | `runtime/node/assistant.ts:25-30`, `:41` | §A.2 5번 |
| F2 | 상태 확인은 모델 하나에 30초 캐시 하나다 | `runtime/node/assistant.ts:32-37` | §A.2 5번 |
| F3 | AI 모드는 주소와 모델이 모두 있을 때다 | `runtime/node/assistant.ts:42` | REQ-ASSIST-003-013 |
| F4 | 모델이 없으면 규칙 모드로 간다 | `runtime/assistant-generate.ts:60` | §G R9 |
| F5 | 사진이 있고 사진 모델이 있으면 사진 모델을 쓴다 | `runtime/assistant-generate.ts:89` | D18 |
| F6 | 작업당 호출 한 번, 4분 lease | `runtime/assistant-generate.ts:85`, `runtime/assistant-service.ts:29` | D25 |
| F7 | 실패는 오류 이름만 남기고 일반 안내를 쓴다 | `runtime/assistant-service.ts:37-41` | AC-ASSIST-003-013·014 |
| F8 | 상태 응답은 `{ai, up}`이고, `available()`은 인자가 없다 | `runtime/assistant-service.ts:14-15`, `:48-51` | §B.2 |
| F9 | 도우미 요청 본문은 `z.object`라 모르는 칸을 버린다 | `app/assistant-model.ts:23-34` | AC-ASSIST-003-007 |
| F10 | drizzle이 먼저 초기화되지 않은 프로세스에서 원시 SQL로 넣은 jsonb 배열은 jsonb 문자열로 저장된다. drizzle로 읽으면 배열이 돌아오고, 원시 SQL로 읽으면 문자열이다 | `runtime/node/assistant.db.test.ts:9-10`, SPEC-INFRA-001 progress.md §E.2 M1 | D20 |
| F11 | 지시문 표와 로그인 표는 Node 전용이다 | `db/postgres/schema.ts:83-93` | C-12 |
| F12 | Sites는 지시문 API에 404를 돌려주고, 상태 확인은 늘 `false`다 | `runtime/sites/prompts.ts:3-6`, `runtime/sites/assistant.ts:19-20` | §A.2 4번·5번 |
| F13 | 계정 생성 스크립트의 틀(머리 주석, 인자 검사, 연결, 트랜잭션, 끝내기) | `scripts/create-user.mjs:1-4`, `:52-54`, `:59`, `:60-79` | §A.2 3번 |
| F14 | 운영 이미지는 스크립트와 그 TS 모듈을 파일마다 복사한다 | `Dockerfile:16-18` | C-14 |
| F15 | 시험 시작 때 `LITELLM_*`를 지운다 | `test/setup.ts:6-9` | acceptance.md 공통 전제 |
| F16 | DB 주소가 없으면 로컬에서는 DB 시험을 건너뛰고, CI에서는 실패한다 | `test/global-setup.ts:41-52` | §G R13 |
| F17 | 시험 DB에는 시작 때 마이그레이션을 자식 프로세스로 적용한다 | `test/global-setup.ts:56-64` | M1 끝난 조건 |
| F18 | 상태 확인은 도우미 창이 열려 있는 동안 60초마다 묻는다 | `app/study-assistant.tsx:177-185` | §G R7 |

### B.2 의도한 동작 변경 (고치는 기존 시험)

1. `runtime/node/assistant-status.test.ts`: 상태 확인이 계정 설정을 읽게 되므로 설정 읽기를 대역으로 바꾼다. 기대(두 번 물어도 확인 1회, 31초 뒤에는 다시 확인해 `up: false`)는 그대로 둔다(`:17-33`). 확인 요청의 `model`은 그 시험의 `LITELLM_MODEL` 값 `study-model`(`:19`)이다.
2. `runtime/assistant-service.test.ts`: `available` 대역(`:8`)이 계정 id로 불리는지 본다. 불리지 않아야 하는 경우(`:22-25`, `:35-38`)는 그대로다.
3. 지시문 API 응답에 `models` 칸이 더해진다. `runtime/node/prompts.db.test.ts`는 `promptsOf`(`:26`)로 `prompts`만 읽으므로 고치지 않은 채 통과해야 한다.

### B.3 검증하지 않은 사항

계획 단계에서 실행해 확인하지 못한 것이다. run 단계에서 아래 방법으로 확인하거나 남은 위험으로 기록한다.

| # | 사항 | 확인 방법 |
|---|---|---|
| U1 | 배포된 LiteLLM의 `GET /v1/models`가 `auto`, `strong` 같은 이름을 돌려주는지 | 배포 환경에서 스크립트를 실행해 경고를 본다. 경고만 하므로 저장은 막히지 않는다 |
| U2 | postgres.js로 `text[]`를 쓰는 호출 모양과 drizzle-kit이 만드는 SQL | M1·M4의 DB 시험(AC-ASSIST-003-001의 왕복) |
| U3 | 휴대폰에서의 모양 | M3 헤드리스 브라우저 확인은 폭(390px)만 흉내 낸다(AC-ASSIST-003-001·004). 실제 휴대폰, Safari, Firefox에서는 확인하지 않는다 |
| U4 | 운영 이미지에서 `runtime/assistant-models.ts`를 타입만 지우고 실행하는지 | `lib/password.ts` 선례로 추론했다. AC-ASSIST-003-015의 `docker run`으로 확인한다 |
| U5 | Node 22.13~22.17에서 타입 지우기가 기본으로 켜지는지 | 배포 지식에서 온 내용이며 실행해 보지 않았다. `package.json:6`의 engines 하한은 22.13이지만, 스크립트는 운영 이미지와 CI의 Node 24에서만 돈다 |
| U6 | 헤드리스 브라우저 확인 도구가 이 작업 트리에서 도는지 | 2026-12-04에 이 작업 트리에는 `node_modules`가 없었다. esbuild는 `package-lock.json`에 0.28.2로 들어 있어 `npm ci` 뒤 `node_modules/.bin/esbuild`로 생길 것으로 본다(SPEC-ASSIST-002가 같은 저장소에서 이 경로를 썼다). 헤드리스 크롬은 저장소 밖 `~/.cache/ms-playwright/chromium_headless_shell-1254/`에 있다. M3 시작 때 두 도구가 실행되는지 확인하고, 안 되면 의존성을 더하지 않고 차단 보고를 올린다 |

## §C 사전 조건 (run 단계 진입 전)

| # | 조건 | 확인 방법 | 안 되면 |
|---|---|---|---|
| P-1 | 참조 코드 다시 확인 | `git rev-parse --short HEAD`를 기록하고, 아래 표의 기호를 `grep -n`으로 찾아 위치와 동작을 다시 읽는다 | 바뀌었으면 차단 보고를 올려 manager-spec이 계획을 고친다 |
| P-2 | 시험 DB | `docker info` 종료 코드 0, `npm run test:db -- runtime/node/prompts.db.test.ts` 통과(임시 PG18 컨테이너, `scripts/test-db.sh`) | DB 인수 기준의 증거를 만들 수 없다. 차단 보고 |
| P-3 | Node 판 | `node --version`이 v24 | 스크립트 실행 시험이 운영과 다른 판에서 돈다. 차단 보고 |
| P-4 | 기준선 기록 | `npm run lint`, `npm run typecheck`, `npm run test:db -- --coverage`의 결과와 커버리지 숫자, LSP 진단을 progress.md §E.2에 기록한다 | 계획 단계에서는 잡지 않았다(쓰기 범위가 SPEC 폴더로 제한됨) |
| P-5 | 계획 감사 통과 | plan-auditor PASS(Tier M 기준 0.80) | run을 시작하지 않는다 |
| P-6 | 구현 착수 승인 | 오케스트레이터의 Implementation Kickoff Approval | — |

P-1에서 다시 확인할 기호다.

| 파일 | 기호 | 확인할 내용 |
|---|---|---|
| `runtime/node/assistant.ts` | `config()`, `health`와 `available()`, `assistantHandlers` 연결 | 설정 읽기, 30초 캐시, `generate`·`mode`·`available` 연결 |
| `runtime/assistant-generate.ts` | `chatEndpoint`, `requestHeaders`, `checkModel`, `generateDraft`, `LiteLLMRequestError` | `/v1` 규칙, 10초 확인, 규칙 모드 분기, 사진 모델 선택 |
| `runtime/assistant-service.ts` | `mode`, `available` 형식, `run()`, GET의 상태 분기 | lease, 실패 안내, `{ai, up}` |
| `runtime/node/prompts.ts` | `savedPrompts`, `listed`, GET·PATCH·DELETE | 응답 모양, 본문 한도, 기본 지시문 삭제 |
| `db/postgres/schema.ts` | `assistantPrompts`, `users`, `sessions` | Node 전용 주석, 외래 키 선례 |
| `scripts/create-user.mjs` | 머리 주석, 인자 검사, `postgres()` 연결, `sql.begin`, `sql.end()` | 스크립트 틀 |
| `Dockerfile` | 운영 단계 COPY 줄, `WORKDIR`, `USER` | 복사할 파일과 실행 위치 |
| `app/prompt-settings.tsx` | `load`, `send`, `result`와 결과 줄, `data-view` | 화면 흐름, 저장 안내, 안내 줄 위치 |
| `app/globals.css` | `.prompt-note`, 860px 규칙 | 전체 폭, 상세 보기 숨김 |
| `app/assistant-model.ts` | `draftFields`, `draftAction` | 모르는 칸을 버리는지 |
| `runtime/sites/assistant.ts`, `runtime/sites/prompts.ts` | `available`, 404 처리 | Sites가 새 형식에 대입되는지 |
| `test/setup.ts`, `test/global-setup.ts`, `test/db.ts` | 환경 변수, DB 건너뛰기, 마이그레이션, `newOwner` | 시험 환경 |
| `vitest.config.ts` | coverage include, 하한 | 커버리지 범위 |

## §D 제약

- 변경은 §A.4의 파일 안에서만 한다. §A.5의 파일, 다른 SPEC 폴더, `.moai/state/`, `.moai/project/`는 건드리지 않는다. 예외로 검증 증거(헤드리스 브라우저 확인의 결과와 다시 돌릴 수 있는 사본)는 `.moai/state/verify/SPEC-ASSIST-003/`에만 쓴다(§A.2 4번).
- `.env`는 읽지도 커밋하지도 않는다. 비밀값이 있다.
- spec.md §4의 C-12~C-18을 지킨다(Node 전용, 마이그레이션 하나, 스크립트 모듈 규칙, 호출 한 번, 커버리지 하한, 지시문 API 유지, 키 하나).
- `package.json`의 의존성은 바꾸지 않는다.
- 마이그레이션 SQL, 스냅숏, 저널은 `npm run db:generate:postgres`가 만든 그대로 함께 커밋한다. 손으로 고치지 않는다.
- 로그에는 지금처럼 오류 이름만 남긴다(`runtime/assistant-service.ts:38`). 스크립트 출력과 로그에 LiteLLM 키, `DATABASE_URL`, 요청 본문을 남기지 않는다(스크립트 출력은 AC-ASSIST-003-009의 f가 확인한다).
- 시험에서 실행하는 스크립트의 자식 환경에는 그 인수 기준이 요구할 때만 `LITELLM_*`를 넣는다.
- DB 인수 기준의 증거는 실제 PG18에서 돈 결과만 인정한다. `test/global-setup.ts:41-52`의 건너뛰기를 통과로 보지 않는다.
- 코드 주석과 MX 태그 설명은 한국어로 쓴다(`.moai/config/sections/language.yaml`의 `code_comments: ko`).
- 커밋 메시지는 한국어로 쓰고, 경로를 지정해 스테이징한다. `git add -A`, `git add .`, `git commit -a`, `--no-verify`를 쓰지 않는다.

## §E 자체 검증

인수 기준마다 확인 방법과 남길 증거다. 증거는 progress.md §E.2에 명령과 출력으로 남긴다.

| 인수 기준 | 확인 방법 | 남길 증거 |
|---|---|---|
| AC-ASSIST-003-001 | DB 시험(스크립트 실행, 설정 API, 생성 요청 본문), 헤드리스 브라우저 확인(넓은 화면, `strong` 고르기의 저장 성공과 실패, 390px 목록·상세 보기) | 시험 출력, `m3-browser-check.txt`의 해당 PASS 줄과 마지막 줄 `checks=N failed=0` |
| AC-ASSIST-003-002 | DB 시험(보기, 초기화, 다시 보기, 이후 생성, `LITELLM_*` 없는 보기) | 시험 출력 |
| AC-ASSIST-003-003 | DB 시험(설정이 없는 계정, `LITELLM_MODEL` 바꾸기) | 시험 출력 |
| AC-ASSIST-003-004 | DB 시험, 헤드리스 브라우저 확인(넓은 화면, 390px 목록 보기) | 시험 출력, `m3-browser-check.txt`의 해당 PASS 줄 |
| AC-ASSIST-003-005 | DB 시험(공백·빈 항목·중복이 섞인 목록 ` auto , other , auto ,`으로 다시 지정, DB 직접 쓰기) | 시험 출력 |
| AC-ASSIST-003-006 | 스크립트 실행 시험 | 시험 출력 |
| AC-ASSIST-003-007 | DB 시험(400, 다른 계정, 401, 정리하기 본문의 `model`) | 시험 출력 |
| AC-ASSIST-003-008 | 스크립트 실행 시험(여덟 경우) | 시험 출력 |
| AC-ASSIST-003-009 | 대조 함수 단위 시험, 스크립트 실행 시험(경고 뒤 저장, 출력에 키와 DB 주소 없음) | 시험 출력 |
| AC-ASSIST-003-010 | DB 시험(사진 작업) | 시험 출력 |
| AC-ASSIST-003-011 | DB 시험(AI가 꺼진 두 경우) | 시험 출력 |
| AC-ASSIST-003-012 | 상태 확인 시험 | 시험 출력 |
| AC-ASSIST-003-013 | DB 시험(가짜 LiteLLM 400, 목록을 줄인 뒤 다시 시도) | 시험 출력 |
| AC-ASSIST-003-014 | DB 시험(설정 읽기, 빈 목록, 규칙에 맞지 않는 이름만 있는 목록, 맞는 이름과 맞지 않는 이름이 섞인 목록, 사진 작업) | 시험 출력 |
| AC-ASSIST-003-015 | `git diff --stat`, 두 빌드, `docker build`와 `docker run` | 명령과 출력, 종료 코드 |
| AC-ASSIST-003-016 | 운영 이미지와 실제 브라우저(헤드리스 크롬)로 돌리는 계정 전환 확인. `.moai/state/verify/SPEC-ASSIST-003/audit-fix2-account-switch.mjs`의 장면 S1, S1b, S2, S3, S4 | 스크립트가 같은 폴더에 남기는 `audit-fix2-account-switch-<이름>.txt`의 장면별 결과 |

품질 게이트 명령이다.

- `npm run lint` → 종료 코드 0, 경고 9개 이하(`package.json:13`)
- `npm run typecheck` → 오류 0(`package.json:14`)
- `npm run test:db -- --coverage`(로컬 PG18) 또는 CI의 `npm run test:coverage`(`package.json:16`) → 모두 통과, 커버리지 하한 유지(`vitest.config.ts:29-36`)
- 새 코드 커버리지 85% 이상(`.moai/config/sections/quality.yaml:16`). `.mjs`와 `.tsx`는 커버리지 범위 밖이라(`vitest.config.ts:25`) 스크립트는 실행 시험으로, 화면은 헤드리스 브라우저 확인으로 본다(§A.2 4번)
- `npm run build:node`(`package.json:21`), `npm run build`(`package.json:11`) → 둘 다 종료 코드 0
- `docker build -t pn-check .` → 종료 코드 0
- `git diff --stat "$(git merge-base origin/main HEAD)" -- runtime/sites db/schema.ts drizzle` → 출력 없음
- `git diff "$(git merge-base origin/main HEAD)" -- package.json` → 의존성 변화 없음
- LSP 진단 오류 0

## §F 마일스톤

실행 순서는 M1 → M2 → M3 → M4다. manager-develop 하나가 차례로 맡고(cycle_type: ddd, `.moai/config/sections/quality.yaml:4`), 마일스톤마다 분석 → 지금 동작 고정 → 개선(ANALYZE-PRESERVE-IMPROVE)으로 진행한다. 새 파일(`runtime/assistant-models.ts`, `scripts/set-user-models.mjs`)은 시험을 먼저 쓴다. 커밋은 마일스톤마다 `feat(SPEC-ASSIST-003): M{N} <한국어 요약>` 형식으로 한다.

### M1 — 저장 모양과 모델 규칙 (Priority High)

- 할 일:
  - `db/postgres/schema.ts`에 `assistantModels` 표를 더하고 `npm run db:generate:postgres`로 0005 마이그레이션을 만든다
  - `runtime/assistant-models.ts`: 이름 규칙, 목록 정리(공백, 빈 항목, 중복, 20개), 읽은 값의 모양 확인, 지금 쓰일 모델 정하기, 모델 목록 주소, LiteLLM 대조(`fetch` 주입)
  - `runtime/assistant-models.test.ts`: 위 함수의 단위 시험
- 관련 인수 기준: AC-ASSIST-003-009(대조 함수 a~e), AC-ASSIST-003-008·014의 규칙 부분, AC-ASSIST-003-005의 정하기 규칙
- 파일: `db/postgres/schema.ts`, `drizzle-postgres/0005_<이름>.sql`, `drizzle-postgres/meta/0005_snapshot.json`, `drizzle-postgres/meta/_journal.json`, `runtime/assistant-models.ts`, `runtime/assistant-models.test.ts`
- 끝난 조건: 단위 시험 통과, `npm run test:db`에서 새 마이그레이션이 적용됨(`test/global-setup.ts:56-64`), `npm run typecheck` 통과

### M2 — 서버 경계 (Priority High)

- 할 일:
  - 지시문 API: 설정 읽기, GET의 `models`, PATCH의 `{model}`(갱신 문장 하나)
  - 생성: 작업마다 모델 정하기, 텍스트 모델을 정할 수 없으면 실패, 사진 작업은 그대로
  - 상태 확인: `available` 형식 변경(계정 id), 이름별 30초 캐시
  - §B.2의 기존 시험 고치기, DB 시험 추가(관리자 설정 행은 시험이 직접 넣는다)
- 관련 인수 기준: AC-ASSIST-003-001과 004의 서버 부분, 003, 005의 2번 경우, 007, 010, 011, 012, 013의 1번 경우, 014
- 파일: `runtime/node/prompts.ts`, `runtime/node/assistant.ts`, `runtime/assistant-service.ts`, `runtime/node/assistant-models.db.test.ts`, `runtime/node/assistant-status.test.ts`, `runtime/assistant-service.test.ts`
- 끝난 조건: `npm run test:db` 통과, `runtime/node/prompts.db.test.ts`가 고치지 않은 채 통과, `npm run build`(Sites) 통과

### M3 — AI 지시문 화면 (Priority Medium)

- 할 일: "AI 모델" 고르기(2개 이상일 때만), 고르면 저장과 고르기 아래 안내 줄(실패하면 선택을 고르기 전의 모델(지금 쓰일 모델)로 되돌림), 860px 이하 상세 보기에서 숨김, 헤드리스 브라우저 확인(§A.2 4번, 시작 때 §B.3 U6 확인)
- 관련 인수 기준: AC-ASSIST-003-001과 AC-ASSIST-003-004의 화면 부분
- 파일: `app/prompt-settings.tsx`, `app/globals.css`. 확인 결과와 다시 돌릴 수 있는 사본은 git이 추적하지 않는 `.moai/state/verify/SPEC-ASSIST-003/`에 둔다(§D)
- 끝난 조건: `m3-browser-check.txt`에 넓은 화면, `strong` 고르기의 저장 성공(PATCH 1회와 본문, `role="status"` 안내, 선택 `strong`)과 실패(`role="alert"` 줄의 글자 `고를 수 없는 모델이에요.`, 고르기 아래 `role="status"` 줄이 보이지 않음, 선택 `auto`), 390px 목록 보기, 390px 상세 보기, 모델이 하나인 경우의 검사가 모두 PASS로 남고 마지막 줄이 `checks=N failed=0`, `npm run lint`와 `npm run typecheck` 통과

### M4 — 관리자 스크립트와 운영 이미지 (Priority Medium)

- 할 일:
  - `scripts/set-user-models.mjs`: 지정·보기·초기화, 인자 검사(DB 연결 전), LiteLLM 대조, 머리 주석의 실행 명령
  - `Dockerfile`: `:17-18` 곁에 COPY 두 줄
  - 스크립트 실행 시험(`spawnSync`)을 DB 시험에 더한다
  - 선택: CI 이미지 안 사용법 확인, `compose.yaml` 실행 주석
  - §I MX 태그 보고와 §E 품질 게이트 전체 실행
- 관련 인수 기준: AC-ASSIST-003-001(스크립트 부분과 전체 흐름), 002, 005의 1번 경우, 006, 008, 009의 f, 013의 2번 경우, 015
- 파일: `scripts/set-user-models.mjs`, `Dockerfile`, `runtime/node/assistant-models.db.test.ts`, 선택 `.github/workflows/ci.yml`, `compose.yaml`
- 끝난 조건: 시험 통과, `docker build`와 이미지 안 사용법 확인(AC-ASSIST-003-015), 품질 게이트 통과, MX 태그 보고

## §G 위험과 피해야 할 방식

| # | 위험 | 영향 | 대응 |
|---|---|---|---|
| R1 | `Dockerfile`에 스크립트나 규칙 모듈의 COPY를 빠뜨린다 | 운영에서 스크립트가 모듈을 찾지 못한다 | AC-ASSIST-003-015의 `docker run` 확인. 선택으로 CI 이미지 확인 |
| R2 | Node가 규칙 모듈의 타입을 지우지 못한다 | 스크립트가 시작하지 못한다 | 지울 수 있는 타입 문법만 쓰고 확장자까지 적어 가져온다. engines 하한은 22.13(`package.json:6`)이고 22.18 기준은 검증하지 않았다(§B.3 U5). 운영과 CI는 Node 24다 |
| R3 | 목록이 jsonb 문자열로 저장되어 읽는 쪽마다 모양이 달라진다(§B.1 F10) | 원시 SQL로 읽는 스크립트나 DB 안의 조건에서 목록 검사가 틀어지고, 문자열에 `includes`를 쓰면 허용되지 않은 이름(`"aut"`)이 통과한다 | `text[]`를 쓰고 읽을 때 모양을 확인한다. AC-ASSIST-003-001에서 스크립트가 쓰고 앱이 읽는 왕복을 본다 |
| R4 | 마이그레이션 배포와 되돌리기 | 이전 이미지로 되돌려도 표가 남는다 | 표를 더하기만 하므로 이전 이미지는 이 표를 쓰지 않는다. 마이그레이션은 기존 initContainer가 적용한다(`deploy/k3s/deployment.yaml:25-28`). 스키마 되돌리기는 따로 관리한다(`README.md:186`) |
| R5 | `/v1/models`의 실제 응답을 확인하지 못했다 | 대조 경고가 틀릴 수 있다 | 경고만 하고 저장은 막지 않는다(D23) |
| R6 | LiteLLM이 내려간 동안 오타가 저장된다 | 그 계정의 작업이 실패한다 | 스크립트가 확인하지 못했다고 경고한다. 상태 확인이 "AI 꺼짐"으로 알린다(D26). 보기 명령으로 다시 확인한다 |
| R7 | 상태 확인이 두 번째 로컬 모델을 계속 깨워 둔다 | 로컬 LLM이 자원을 더 쓴다 | 이름별 30초 캐시. 확인은 도우미 창이 열려 있을 때만 한다(`app/study-assistant.tsx:177-185`) |
| R8 | 휴대폰 화면이 깨진다 | 상세 보기에서 고르기가 겹친다 | `globals.css:422`의 숨김 규칙. AC-ASSIST-003-001·004의 헤드리스 브라우저 확인(폭 390px 흉내). 실제 휴대폰에서는 확인하지 않는다(§B.3 U3) |
| R9 | 모델을 정할 수 없을 때 빈 모델로 생성기를 부른다 | 기본 정리 모드 결과가 AI 결과처럼 초안에 들어간다(`runtime/assistant-generate.ts:60`) | 오류로 작업을 실패시킨다(AC-ASSIST-003-014의 2번). 사진 작업은 빈 모델을 넘기지 않고 사진 모델로 보낸다(AC-ASSIST-003-014의 3번) |
| R10 | 저장과 목록 변경이 겹친다 | 목록 밖의 이름이 고른 모델로 남는다 | 저장은 조건을 건 갱신 문장 하나다. 생성은 작업마다 다시 정한다 |
| R11 | 공유 계약(`available`)이 바뀐다 | Sites 빌드가 깨진다 | Sites의 `available`은 인자 없이도 대입된다. CI의 Sites 빌드(`ci.yml:79-80`)와 M2 끝난 조건으로 확인한다 |
| R12 | 커버리지 하한 | CI가 실패한다 | 규칙 모듈을 순수 함수로 두고 단위 시험으로 덮는다. `.mjs`와 `.tsx`는 범위 밖이다(`vitest.config.ts:25`) |
| R13 | 로컬에서 DB 시험이 건너뛰어진다 | 통과처럼 보이지만 확인되지 않았다 | 실제 DB에서 돈 결과만 증거로 인정한다(`test/global-setup.ts:41-52`). 로컬은 `npm run test:db`(`package.json:17`, `scripts/test-db.sh`)가 임시 PG18 컨테이너를 띄운다. 오케스트레이터가 로컬에 Docker 29.9.1(데몬 연결됨)과 Node v24.22.2가 있다고 알렸다 |
| R14 | `/v1` 주소 규칙이 두 곳에 생긴다 | 한쪽만 고치면 주소가 어긋난다 | 모델 목록 주소 함수에 `chatEndpoint`(`runtime/assistant-generate.ts:29`)와 맞춰야 한다는 `@MX:NOTE`를 단다 |
| R15 | 번호가 SPEC-ASSIST-001의 `REQ-ASSIST-003`과 헷갈린다 | 추적이 엉킨다 | 이 SPEC은 `REQ-ASSIST-003-NNN`과 `AC-ASSIST-003-NNN` 꼴만 쓴다. `grep -E 'REQ-ASSIST-003-[0-9]{3}'`으로 이 SPEC 것만 찾는다 |
| R16 | 같은 탭에서 계정을 바꾸는 동안 앞 계정의 모델 저장이 응답을 기다린다(동기화 감사 반복 3의 F14) | 로그아웃과 로그인이 클라이언트 이동이라 문서가 남아, 새 계정 화면에 앞 계정의 모델 목록·선택·저장 안내가 보이고 앞 계정이 고른 모델이 새 계정에 저장될 수 있다 | 사용자 결정(2026-12-05): 로그인에 성공하면 `window.location.replace("/")`로 페이지를 새로 읽는다(§A.4, AC-ASSIST-003-016). 다른 탭에서 계정을 바꾸는 경우는 알려진 한계로 남긴다 |

피해야 할 방식:

- 브라우저가 보낸 모델 이름을 생성이나 상태 확인에 쓰는 것
- 모델을 정할 수 없을 때 빈 모델로 `generateDraft`를 불러 기본 정리 모드 결과를 내는 것
- 실패한 작업을 다른 모델로 다시 부르는 것
- 목록을 jsonb에 넣거나, 문자열로 읽힌 목록에 "들어 있는가" 검사를 하는 것
- 고른 모델을 검사한 뒤 따로 쓰는 두 문장 저장
- 마이그레이션 SQL을 손으로 쓰거나 고치는 것
- 스크립트용 규칙 모듈이 다른 모듈을 가져오거나 지울 수 없는 TS 문법(enum, namespace, 매개변수 속성)을 쓰는 것
- Sites 파일이나 D1 스키마를 같이 고치는 것
- 스크립트가 키나 DB 주소를 출력하는 것

## §H 참고 자료

- 프로젝트 문서: `.moai/project/product.md:76`(양 도우미 운영), `:140`(OI-01), `:141`(OI-02), `.moai/project/tech.md:359`(두 런타임 규칙), `README.md:130-143`, `:180-186`, `problem-notebook-spec.md:77`, `:85`, `:127`
- 선행 SPEC: SPEC-ASSIST-001(D1, D4, REQ-ASSIST-007·010·015), SPEC-ASSIST-002(C-10), SPEC-INFRA-001(PostgreSQL 시험 DB. jsonb 저장 위험은 그 진행 기록 §E.2 M1)
- LiteLLM 모델 접근 제어(`models` 목록은 `GET /v1/models`에서 숨기고 호출도 막음, `model_info.discoverable: false`는 목록에서만 숨김): https://docs.litellm.ai/docs/proxy/model_access (2026-12-04 manager-spec 확인)

## §I MX 태그 계획

태그 설명은 한국어로 쓰고, 에이전트가 단 태그에는 `[AUTO]`를 붙이며, `@MX:SPEC: SPEC-ASSIST-003` 줄을 단다. `@MX:ANCHOR`와 `@MX:WARN`에는 `@MX:REASON`을 단다. 파일당 한도(ANCHOR 3, WARN 5, NOTE 10)를 지킨다.

| 파일 | 대상 | 태그 | 설명 |
|---|---|---|---|
| `runtime/assistant-models.ts` | 지금 쓰일 모델을 정하는 함수 | `@MX:ANCHOR` + `@MX:REASON` | 모델을 정하는 유일한 곳이다. 생성, 상태 확인, 설정 읽기, 스크립트 보기 명령이 함께 쓴다(호출자 4곳) |
| `runtime/assistant-models.ts` | 파일 머리 | `@MX:NOTE` | 관리자 스크립트가 Node 타입 지우기로 바로 가져온다. 아무것도 가져오지 않고 지울 수 있는 타입 문법만 쓴다. `Dockerfile` COPY가 필요하다 |
| `runtime/assistant-models.ts` | 모델 목록 주소 함수 | `@MX:NOTE` | `/v1` 규칙은 `chatEndpoint`(`runtime/assistant-generate.ts`)와 같아야 한다 |
| `runtime/node/assistant.ts` | 생성 연결(`generate`) | `@MX:NOTE` | 다시 시도를 포함해 작업마다 모델을 정한다. 사진 모델이 먼저다. 정할 수 없으면 기본 정리 모드로 가지 않고 실패한다 |
| `runtime/node/assistant.ts` | `available` | `@MX:NOTE` | 계정이 쓸 모델로 확인한다. 이름마다 30초 캐시이고, 캐시는 쓰인 이름 수만큼만 커진다 |
| `runtime/node/prompts.ts` | PATCH의 모델 저장 | `@MX:ANCHOR` + `@MX:REASON` | 공개 API 경계다. 목록에 있을 때만 바꾸는 조건을 문장 하나에 건다. 생성 때의 재확인이 두 번째 방어선이다 |
| `runtime/assistant-service.ts` | `available` 형식 | `@MX:NOTE` | 계정 id는 Node만 쓴다. Sites는 인자 없이 `false`를 돌려준다 |
| `scripts/set-user-models.mjs` | 지정 명령 | `@MX:WARN` + `@MX:REASON` | 목록을 통째로 바꾸고 고른 모델을 지운다. 오타는 경고만 한다 |
| `app/prompt-settings.tsx` | "AI 모델" 고르기 | `@MX:NOTE` | 2개 이상일 때만 보인다. 서버가 다시 확인하므로 화면 값은 믿지 않는다 |
| `runtime/node/assistant-models.db.test.ts` | 스크립트 왕복 시험 | `@MX:NOTE` | 스크립트(postgres.js)가 쓰고 앱(drizzle)이 읽는 경계를 확인한다 |

`db/postgres/schema.ts`, `Dockerfile`, 스크립트 머리 주석은 MX 태그 없이 기존 방식의 일반 주석으로 쓴다.

## §J 가정 목록

계획 승인(2026-12-04, Decision Point 1: Proceed)으로 받아들여진 기본값과, 이 계획에서 정한 세부값이다.

| # | 가정(기본값) | 바꾸면 영향 |
|---|---|---|
| A1 | 이름 규칙: 영문·숫자로 시작, 영문·숫자와 `.` `_` `-` `:` `/` `@`, 128자 이하, 대소문자 구분 | 스크립트 검사, AC-ASSIST-003-008 |
| A2 | 계정당 이름 20개까지 | 스크립트 검사, AC-ASSIST-003-008 |
| A3 | LiteLLM 대조는 경고만 한다 | 저장 흐름, AC-ASSIST-003-009 |
| A4 | 상태 확인 계약을 바꾼다(`available`이 계정 id를 받음) | `runtime/assistant-service.ts`, 기존 시험 두 개(§B.2) |
| A5 | 메뉴 이름 "AI 지시문"은 그대로 둔다 | 화면 문구 |
| A6 | "AI 모델"은 고르면 바로 저장한다 | 화면 흐름 |
| A7 | Tier M, `phase: "v0.4.0 target"` | 문서 구성, 감사 기준 0.80 |
| A8 | 설정 응답의 `selected`는 AI가 꺼져 있거나 모델을 정할 수 없으면 `null`이다 | 화면, AC-ASSIST-003-011·014 |
| A9 | 읽은 목록에서 이름 규칙에 맞지 않는 항목만 버리고, 남는 이름이 없을 때만 정할 수 없다고 본다(0.1.2부터 REQ-ASSIST-003-010에 적음) | 정하기 규칙, AC-ASSIST-003-014 |
| A10 | 사진 모델로 가는 작업은 계정의 목록을 정할 수 없어도 실패시키지 않는다 | 생성, REQ-ASSIST-003-011·012 |
| A11 | 대조 제한 시간은 상태 확인의 10초를 넘지 않는다 | 스크립트 실행 시간 |
| A12 | "AI 모델"의 저장 안내는 고르기 바로 아래 자기 줄에 보인다 | 화면, §A.2 4번 |
| A13 | 화면은 헤드리스 크롬으로 폭만 흉내 내 확인한다(실제 휴대폰은 쓰지 않음) | M3 끝난 조건, AC-ASSIST-003-001·004 |
