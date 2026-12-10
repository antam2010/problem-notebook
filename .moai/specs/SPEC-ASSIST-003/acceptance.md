# SPEC-ASSIST-003 인수 기준

> 요구사항(spec.md §3)은 GEARS 형식이고, 이 문서는 그 요구사항을 확인하는 인수 기준을 Given/When/Then으로 적는다. 인수 기준은 16개이며, 한 기준 안의 여러 경우는 1, 2 같은 번호나 `a`, `b` 같은 꼬리표로 나눴다. AC-ASSIST-003-016만 확인 스크립트의 장면 이름(S1 등)을 그대로 쓴다.

## 시험 대역과 공통 전제

- **시험 DB**: `npm run test:db`(`package.json:17`, `scripts/test-db.sh`)가 띄우는 임시 PostgreSQL 18 컨테이너, 또는 CI의 PG18 서비스(`.github/workflows/ci.yml:50`의 `TEST_DATABASE_URL`)다. DB 주소가 없으면 로컬에서는 DB 시험을 건너뛰므로(`test/global-setup.ts:41-52`), DB가 필요한 인수 기준의 증거는 실제 DB에서 돈 결과만 인정한다.
- **가짜 LiteLLM**: 전역 `fetch`를 대신하는 대역이다. 받은 주소와 요청 본문을 기록하고 정해 둔 응답을 돌려준다(`runtime/node/prompts.db.test.ts:101-123`의 방식). 실제 LiteLLM은 쓰지 않는다.
- **AI 모드 설정**: 시험마다 `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_MODEL`에 시험 값을 넣는다. 시험 시작 때 `LITELLM_*`가 지워진다(`test/setup.ts:6-9`).
- **스크립트 실행**: `spawnSync(process.execPath, ["scripts/set-user-models.mjs", …])`로 실제 스크립트를 실행한다(`test/global-setup.ts:56-60`의 방식). 자식 환경의 `DATABASE_URL`은 시험 DB이고, `LITELLM_*`는 그 기준이 요구할 때만 넣는다. 이 문서에서 스크립트의 "출력"은 표준 출력과 표준 오류를 합친 것이다.
- **계정**: 시험마다 새 계정과 로그인 세션을 만든다(`test/db.ts:10-12`, `runtime/node/prompts.db.test.ts:29-33`).
- **화면 확인**: 저장소에 화면 부품 시험 도구를 더하지 않는다. AC-ASSIST-003-001·004의 화면 부분은 SPEC-ASSIST-002 M2와 같은 방식으로, 스크립트로 돌리는 헤드리스 브라우저 확인으로 본다(SPEC-ASSIST-002 progress.md `:305`, `:324`, "브라우저 확인을 다시 돌리는 법" `:487-490`).
  - 실제 `app/prompt-settings.tsx` 부품과 `app/globals.css`를 올린 시험 페이지를 `package-lock.json`에 이미 들어 있는 esbuild(`node_modules/.bin/esbuild`)로 묶는다. `/api/prompts` 요청은 손으로 쓴 가짜 서버가 받고, 실제 서버와 DB는 쓰지 않는다. 가짜 서버는 받은 요청의 방식과 본문을 기록하고, 장면마다 정해 둔 응답을 돌려준다(AC-ASSIST-003-001의 고르는 장면에서는 PATCH에 200이나 400).
  - 저장소 밖의 헤드리스 크롬을 Node 24에 내장된 `WebSocket`으로 CDP(Chrome DevTools Protocol)에 연결해 움직이고, 화면 폭은 `Emulation`으로 넓은 화면 1280px과 좁은 화면 390px을 흉내 낸다.
  - 보임과 숨김은 그 요소("AI 모델" 고르기나 그 아래 안내 줄)의 `getBoundingClientRect()` 너비와 높이가 모두 0보다 큰지로 판단한다. 그 요소가 없으면 숨김으로 본다. 안내 줄이 고르기 "아래"에 있는지는 그 줄의 `getBoundingClientRect().top`이 고르기의 `bottom`보다 작지 않고, 그 차이(줄의 `top` − 고르기의 `bottom`)가 48px 이하인지로 판단한다.
  - 검사마다 PASS나 FAIL 한 줄을 쓰고, 끝에 `checks=N failed=M` 한 줄을 써서 `.moai/state/verify/SPEC-ASSIST-003/m3-browser-check.txt`에 남긴다. 이 폴더는 git이 추적하지 않는다(`.gitignore:76`).
  - 실제 휴대폰, Safari, Firefox에서는 확인하지 않는다.
- **로컬 도구**: 오케스트레이터가 2026-12-04에 로컬에 Docker 29.9.1(데몬 연결됨)과 Node v24.22.2가 있다고 알렸다. DB 시험과 AC-ASSIST-003-015의 `docker build`는 로컬에서 확인할 수 있다. CI 이미지 확인은 선택이다. 헤드리스 브라우저 확인에 쓰는 도구가 준비되었는지는 plan.md §B.3 U6에 있다.
- **이름과 용어**: `auto`(기본 모델), `strong`(관리자가 더 주는 모델), `eye`(사진 모델)는 시험용 이름이다. "정리하기"는 SPEC-ASSIST-002의 정리하기 요청이고, "생성 요청의 `model`"은 가짜 LiteLLM이 받은 Chat Completions 요청 본문의 `model` 칸이다.

## 인수 기준

### AC-ASSIST-003-001 — 두 모델을 받은 계정이 골라 쓴다 (REQ-ASSIST-003-001, REQ-ASSIST-003-003, REQ-ASSIST-003-007, REQ-ASSIST-003-008, REQ-ASSIST-003-009, REQ-ASSIST-003-010)

- **Given** 시험 DB에 관리자 설정이 없는 계정 A가 있다. 앱 환경은 `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_MODEL=auto`이고, 가짜 LiteLLM이 요청을 받는다. 스크립트의 자식 환경에는 `LITELLM_*`를 넣지 않는다.
- **When** 관리자가 `node scripts/set-user-models.mjs <A의 이메일> auto,strong`을 실행하고, A가 AI 지시문 설정을 읽고, "AI 모델"에서 `strong`을 고르고, 정리하기를 보내 작업이 끝난다. 헤드리스 브라우저 확인에서는 가짜 서버가 고를 수 있는 모델 `["strong","auto"]`(첫 항목은 `strong`)와 지금 쓰일 모델 `auto`를 돌려주는 AI 지시문 화면을 열고, 넓은 화면에서 "AI 모델"을 `strong`으로 고른다. 지금 쓰일 모델을 일부러 목록의 첫 항목이 아닌 값으로 둔 것은, 그 값을 무시하고 첫 항목을 선택해 보이거나 저장에 실패했을 때 첫 항목으로 되돌리는 구현이 이 확인에서 떨어지게 하려는 것이다. 이 고르기는 가짜 서버가 PATCH에 200과 `strong`이 선택된 설정 응답을 돌려주는 장면과, 400과 본문 `{"error":"고를 수 없는 모델이에요."}`를 돌려주는 장면에서 한 번씩 한다. 이 400 본문은 plan.md §A.2 4번이 실제 처리기에 정한 본문과 같다.
- **Then**
  - 스크립트는 종료 코드 0으로 끝나고, 저장한 목록 `auto,strong`과 지금 쓰일 모델 `auto`를 출력한다.
  - DB에는 A의 허용 모델 목록이 `auto`, `strong` 순서로 들어가고, 고른 모델은 비어 있다.
  - 설정 응답(스크립트가 쓰고 앱이 읽은 값)의 고를 수 있는 모델은 이 순서대로 `["auto","strong"]`, 지금 쓰일 모델은 `auto`다. 응답 본문에 `LITELLM_API_KEY` 값과 `LITELLM_BASE_URL` 값이 없다.
  - `strong` 저장은 200이고, 다시 읽으면 지금 쓰일 모델이 `strong`이다.
  - 생성 요청의 `model`은 `strong`이다.
  - 헤드리스 브라우저 확인의 넓은 화면(1280px)에서는 "AI 모델" 고르기가 보이고, 고르기 전에 선택된 값은 `auto`다.
  - 두 장면 모두 `strong`을 고르면 가짜 서버가 받은 `/api/prompts` PATCH 요청은 1회이고, 그 본문을 JSON으로 읽은 값은 `{"model":"strong"}`이다(다른 칸 없음).
  - 200 장면: 고르기 아래에 `role="status"` 줄이 보이고, 그 줄의 글자는 `저장했어요. 다음 AI 요청부터 써요.`와 같다. 선택된 값은 `strong`이다.
  - 400 장면: 고르기 아래에 `role="alert"` 줄이 보이고, 그 줄의 글자는 `고를 수 없는 모델이에요.`와 같다. 고르기 아래에 `role="status"` 줄은 보이지 않고, 선택된 값은 다시 `auto`다.
  - 폭 860px 이하(390px)의 목록 보기에서는 "AI 모델" 고르기가 보이고, 지시문 하나를 연 상세 보기에서는 보이지 않는다.
- **확인 방법**: DB 시험(스크립트 실행, 설정 API, 생성 요청 본문), 헤드리스 브라우저 확인

### AC-ASSIST-003-002 — 설정 보기와 기본 모델로 되돌리기 (REQ-ASSIST-003-004, REQ-ASSIST-003-002)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`, 고른 모델은 `strong`이다. 앱 환경은 AI 모드이고 `LITELLM_MODEL=auto`다. 1~3의 스크립트 자식 환경에는 `LITELLM_MODEL=auto`만 넣는다.
- **When**
  1. `node scripts/set-user-models.mjs <A의 이메일>`을 실행한다.
  2. `node scripts/set-user-models.mjs <A의 이메일> --reset`을 실행한다.
  3. 1과 같은 보기 명령을 다시 실행한다.
  4. A가 설정을 읽고 정리하기를 보낸다.
  5. 3과 같은 보기 명령을 자식 환경에 `LITELLM_*` 없이 실행한다.
- **Then**
  1. 허용 모델 목록 `auto,strong`, 고른 모델 `strong`, 지금 쓰일 모델 `strong`을 출력하고 종료 코드 0으로 끝나며, A의 행은 그대로다.
  2. 종료 코드 0으로 끝나고 A의 행이 없어진다.
  3. 종료 코드 0으로 끝나고, 출력에 `기본 모델`과 그 이름 `auto`가 있다.
  4. 고를 수 있는 모델은 `["auto"]`, 지금 쓰일 모델은 `auto`이고, 생성 요청의 `model`은 `auto`다.
  5. 종료 코드 0으로 끝나고, 출력에 `기본 모델`과 `알 수 없어요`가 있으며, `undefined`는 없다.
- **확인 방법**: DB 시험(스크립트 실행, 설정 API, 생성 요청 본문)

### AC-ASSIST-003-003 — 설정이 없는 계정 (REQ-ASSIST-003-002, REQ-ASSIST-003-007, REQ-ASSIST-003-010)

- **Given** 관리자 설정이 없는 계정 B가 있고, 앱 환경은 AI 모드이며 `LITELLM_MODEL=auto`다.
- **When** B가 설정을 읽고 정리하기를 보낸다. 이어서 `LITELLM_MODEL`을 `auto2`로 바꾸고 다시 정리하기를 보낸다.
- **Then**
  - 고를 수 있는 모델은 `["auto"]`, 지금 쓰일 모델은 `auto`다.
  - 첫 생성 요청의 `model`은 `auto`, 두 번째는 `auto2`다.
  - B의 관리자 설정 행은 생기지 않는다.
- **확인 방법**: DB 시험

### AC-ASSIST-003-004 — 모델 하나만 받은 계정 (REQ-ASSIST-003-008, REQ-ASSIST-003-010)

- **Given** 계정 C의 허용 모델 목록은 `strong` 하나이고, 앱 환경은 AI 모드이며 `LITELLM_MODEL=auto`다.
- **When** C가 설정을 읽고 정리하기를 보낸다. 헤드리스 브라우저 확인에서는 가짜 서버가 C의 설정 응답(고를 수 있는 모델 `["strong"]`, 지금 쓰일 모델 `strong`)을 돌려주는 AI 지시문 화면을 연다.
- **Then**
  - 고를 수 있는 모델은 `["strong"]`, 지금 쓰일 모델은 `strong`이다.
  - 생성 요청의 `model`은 `strong`이다.
  - 헤드리스 브라우저 확인의 넓은 화면(1280px)과 폭 390px의 목록 보기 모두에서 "AI 모델" 고르기가 보이지 않는다.
- **확인 방법**: DB 시험, 헤드리스 브라우저 확인

### AC-ASSIST-003-005 — 목록에서 빠진 모델 (REQ-ASSIST-003-003, REQ-ASSIST-003-010, REQ-ASSIST-003-011)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`, 고른 모델은 `strong`이고, 앱 환경은 AI 모드다.
- **When**
  1. 관리자가 `node scripts/set-user-models.mjs <A의 이메일> " auto , other , auto ,"`로 다시 지정하고, A가 정리하기를 보낸다.
  2. 시험이 DB에서 A의 고른 모델을 `gone`으로 직접 바꾸고, A가 정리하기를 보낸다.
- **Then**
  1. 스크립트는 종료 코드 0으로 끝나고 출력에 `고른 모델을 지웠어요`가 있다. DB의 허용 모델 목록은 `auto`, `other` 순서이고 고른 모델은 비어 있으며, 다음 생성 요청의 `model`은 `auto`다.
  2. 생성 요청의 `model`은 목록의 첫 항목 `auto`이고, `gone`은 어떤 LiteLLM 요청에도 나오지 않는다.
- **확인 방법**: DB 시험

### AC-ASSIST-003-006 — 가입되지 않은 이메일 (REQ-ASSIST-003-005)

- **Given** 시험 DB에 `ghost@example.com` 계정이 없다.
- **When** `node scripts/set-user-models.mjs ghost@example.com auto`를 실행한다.
- **Then** 종료 코드 1로 끝나고, 출력에 `가입된 계정이 없어요`가 있으며, 관리자 설정 표의 행 수가 바뀌지 않는다.
- **확인 방법**: 스크립트 실행 시험

### AC-ASSIST-003-007 — 허용 밖 모델, 다른 계정, 로그인 없음 (REQ-ASSIST-003-007, REQ-ASSIST-003-009, REQ-ASSIST-003-011)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`이고 고른 모델은 없다. 계정 B는 관리자 설정이 없다. 앱 환경은 AI 모드이며 `LITELLM_MODEL=auto`다. 아래 경우는 차례로 실행한다.
- **When**
  1. A가 `{model: "evil"}`을 저장한다.
  2. A가 `{model: "strong", owner: "<B의 id>"}`를 저장한다.
  3. B가 `{model: "auto"}`를 저장한다.
  4. 로그인하지 않고 설정을 읽고, 저장한다.
  5. A가 정리하기 요청 본문에 `model: "evil"`을 넣어 보낸다.
- **Then**
  1. 400이고, A의 행은 그대로다.
  2. 200이고, A의 고른 모델만 `strong`이 되며 B의 행은 생기지 않는다.
  3. 400이고, B의 행은 생기지 않는다.
  4. 둘 다 401이다.
  5. 생성 요청의 `model`은 `strong`(2에서 고른 모델)이고, `evil`은 어떤 LiteLLM 요청에도 나오지 않는다. 도우미 요청 본문은 `z.object`로 검사해 모르는 칸을 버린다(`app/assistant-model.ts:23-34`).
- **확인 방법**: DB 시험

### AC-ASSIST-003-008 — 잘못된 스크립트 입력 (REQ-ASSIST-003-005)

- **Given** 계정 A의 허용 모델 목록은 `auto`다.
- **When** 아래 표의 인자로 스크립트를 실행한다.
- **Then** 여덟 경우 모두 종료 코드 1로 끝나고, 출력에 표의 문구가 모두 있으며, A의 허용 모델 목록은 `auto` 그대로다.

| 인자 | 출력에 있어야 하는 문구 |
|---|---|
| 없음 | `사용법` |
| `not-an-email auto` | `이메일 형식` |
| `<A의 이메일> ","` | `모델 이름이 없어요` |
| `<A의 이메일> "bad name"` | `쓸 수 없는 모델 이름`, `bad name` |
| `<A의 이메일> "-x"` | `쓸 수 없는 모델 이름`, `-x` |
| `<A의 이메일> auto --reset` | `사용법` |
| 규칙에 맞는 이름 21개 | `20개` |
| 129자 이름 하나 | `128자` |

- **확인 방법**: 스크립트 실행 시험

### AC-ASSIST-003-009 — LiteLLM 모델 목록과 대조 (REQ-ASSIST-003-006)

- **Given** 대조 함수와 가짜 `fetch`가 있다. 가짜 `fetch`는 정해 둔 모델 목록(`{"data":[{"id":"auto"}, …]}` 꼴)이나 오류를 돌려준다.
- **When** 아래 경우마다 대조하고, 마지막으로 실제 스크립트를 실행한다.
- **Then**
  - a: 이름이 모두 목록에 있으면 경고가 없다.
  - b: `strong`이 목록에 없으면 `strong`에 대한 경고가 하나 나온다.
  - c: 연결 실패, 시간 초과, 형식이 틀린 응답이면 각각 `확인하지 못했어요`가 담긴 경고가 나온다.
  - d: `LITELLM_BASE_URL`이 없으면 `fetch`를 부르지 않는다.
  - e: 주소가 `http://h`이든 `http://h/v1`이든 조회 주소는 `http://h/v1/models` 하나이고, 키가 있으면 `Authorization: Bearer <키>` 머리글이 붙는다.
  - f: 계정 A에 대해 스크립트를 자식 환경 `LITELLM_BASE_URL=http://127.0.0.1:9`, `LITELLM_API_KEY=<시험 키>`로 실행하면 출력에 `확인하지 못했어요`가 있고, 목록을 저장한 뒤 종료 코드 0으로 끝난다. 출력에는 `LITELLM_API_KEY` 값과 `DATABASE_URL` 값이 없다.
- **확인 방법**: 단위 시험(a~e), 스크립트 실행 시험(f)

### AC-ASSIST-003-010 — 공용 사진 모델 (REQ-ASSIST-003-012)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`, 고른 모델은 `strong`이다. 앱 환경은 AI 모드이고 `LITELLM_VISION_MODEL=eye`다.
- **When** A가 원문과 사진을 넣고 정리하기를 보낸다.
- **Then** 생성 요청의 `model`은 `eye`다.
- **확인 방법**: DB 시험

### AC-ASSIST-003-011 — AI가 꺼진 환경 (REQ-ASSIST-003-013, REQ-ASSIST-003-007)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`이다. 앱 환경에서 `LITELLM_MODEL`이 비어 있는 경우와 `LITELLM_BASE_URL`이 비어 있는 경우를 각각 준비한다.
- **When** 두 경우마다 A가 설정을 읽고, 도우미 목록을 읽고, 정리하기를 보낸다.
- **Then**
  - 고를 수 있는 모델은 빈 목록이고, 지금 쓰일 모델은 `null`이다.
  - 도우미 목록 응답은 `ai: false`다.
  - 정리하기 결과는 기본 정리 모드 결과다.
  - `fetch`는 한 번도 불리지 않는다.
- **확인 방법**: DB 시험

### AC-ASSIST-003-012 — 상태 확인 (REQ-ASSIST-003-014)

- **Given** 앱 환경은 AI 모드이고, 가짜 LiteLLM이 확인 요청을 받는다.
- **When** 아래 경우마다 도우미가 상태를 묻는다.
- **Then**
  - a: 설정이 없는 계정. 기존 `runtime/node/assistant-status.test.ts:17-33`의 기대(두 번 물어도 확인 1회, 31초 뒤에는 다시 확인해 `up: false`와 확인 2회)가 설정 읽기 대역을 더한 것 말고는 그대로 통과하고, 확인 요청의 `model`은 `LITELLM_MODEL` 값(그 시험에서는 `study-model`)이다.
  - b: 고른 모델이 `strong`인 계정. 확인 요청의 `model`은 `strong`이다.
  - c: 지금 쓰일 모델이 둘 다 `strong`인 두 계정이 30초 안에 차례로 물으면 실제 확인은 1회다.
  - d: 허용 모델 목록이 비어 모델을 정할 수 없는 계정. 확인 없이 `{ai: true, up: false}`다.
- **확인 방법**: 상태 확인 시험(설정 읽기 대역 또는 시험 DB)

### AC-ASSIST-003-013 — LiteLLM이 거절할 때와 다시 시도 (REQ-ASSIST-003-010, REQ-ASSIST-003-011, REQ-ASSIST-003-015)

- **Given** 계정 A의 허용 모델 목록은 `auto,strong`, 고른 모델은 `strong`이고, 앱 환경은 AI 모드다. 가짜 LiteLLM은 생성 요청마다 HTTP 400을 돌려준다.
- **When**
  1. A가 정리하기를 보낸다.
  2. 이어서 관리자가 `node scripts/set-user-models.mjs <A의 이메일> auto`를 실행하고, A가 1에서 실패한 작업을 다시 시도해(`action: "resume"`, `runtime/assistant-service.ts:72-83`) 작업이 끝난다.
- **Then**
  1. 생성 요청은 1회이고 그 `model`은 `strong`이다. 다른 모델로 다시 부르지 않는다. 작업은 실패 상태이고, 안내는 "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요."다(`runtime/assistant-service.ts:39-40`). 초안은 작업 전 그대로다.
  2. 다시 시도에서 보낸 생성 요청은 1회이고 그 `model`은 `auto`다. 목록을 바꾼 뒤 가짜 LiteLLM이 받은 요청 어디에도 `strong`이 없다.
- **확인 방법**: DB 시험(2는 스크립트 실행 포함)

### AC-ASSIST-003-014 — 비었거나 규칙에 맞지 않는 이름이 든 행 (REQ-ASSIST-003-007, REQ-ASSIST-003-010, REQ-ASSIST-003-011, REQ-ASSIST-003-012)

- **Given** 앱 환경은 AI 모드이고 `LITELLM_VISION_MODEL=eye`이며, 가짜 LiteLLM은 정상 응답을 돌려준다. 시험이 계정 A의 행을 빈 목록(`{}`)으로, 계정 D의 행을 규칙에 맞지 않는 이름만 담은 목록(`{"bad name"}`)으로, 계정 E의 행을 맞는 이름과 맞지 않는 이름이 섞인 목록(`{"auto","bad name"}`, 고른 모델 없음)으로 DB에 직접 써 넣었다.
- **When**
  1. A와 D가 각각 설정을 읽는다.
  2. A와 D가 각각 사진 없이 정리하기를 보낸다.
  3. D가 원문과 사진을 넣고 정리하기를 보낸다.
  4. E가 설정을 읽고, 사진 없이 정리하기를 보낸다.
- **Then**
  1. 두 응답 모두 200이고, 고를 수 있는 모델은 빈 목록, 지금 쓰일 모델은 `null`이다.
  2. 2까지 LiteLLM 호출은 0회다. 두 작업 모두 실패 상태이고, 안내는 AC-ASSIST-003-013과 같다. 두 초안 모두 작업 전 그대로이며, 기본 정리 모드 결과로 바뀌지 않는다.
  3. 3에서 보낸 LiteLLM 요청은 1회이고 그 `model`은 `eye`이며, 작업은 성공한다.
  4. E의 설정 응답은 200이고, 고를 수 있는 모델은 `["auto"]`, 지금 쓰일 모델은 `auto`다. 4에서 보낸 생성 요청은 1회이고 그 `model`은 `auto`이며, 작업은 성공한다. `bad name`은 어떤 LiteLLM 요청에도 나오지 않는다.
- **확인 방법**: DB 시험

### AC-ASSIST-003-015 — Sites 불변과 운영 이미지 (REQ-ASSIST-003-001, REQ-ASSIST-003-003, C-12, C-14)

- **Given** M4까지 마친 작업 트리다.
- **When** 아래 명령을 실행한다.
- **Then**
  - `git diff --stat "$(git merge-base origin/main HEAD)" -- runtime/sites db/schema.ts drizzle`는 아무것도 출력하지 않는다.
  - `npm run build:node`와 `npm run build`는 종료 코드 0이다.
  - `docker build -t pn-check .` 뒤 `docker run --rm pn-check node scripts/set-user-models.mjs`는 사용법 안내를 출력하고 종료 코드 1로 끝나며, 모듈을 찾지 못했다는 오류가 없다. 인자 검사가 DB 연결 확인보다 먼저다(`scripts/create-user.mjs:53-54`와 같은 순서).
- **확인 방법**: 로컬 명령(Docker와 Node 24가 있는 환경). CI의 이미지 안 확인(`ci.yml:91-92` 뒤)은 선택이다.

### AC-ASSIST-003-016 — 같은 탭에서 계정을 바꿀 때 (REQ-ASSIST-003-008)

- **Given** 운영 이미지(`docker build`)로 띄운 앱이 임시 PG18 컨테이너와 가짜 LiteLLM 서버에 연결되어 있고, 앱 환경은 AI 모드이며 `LITELLM_MODEL=auto`다. 계정 A와 B는 `scripts/create-user.mjs`로 만든다. 관리자 스크립트로 A의 허용 모델 목록은 `a-secret,shared,a-extra`로, B의 목록은 `b-model,shared`로 정하고(S1b에서는 B의 목록을 정하지 않는다), 둘 다 고른 모델은 없다. 헤드리스 크롬의 한 탭(넓은 화면 1280px)에서 A가 실제 로그인 양식으로 들어와 AI 지시문 화면을 연다. A가 고르기 전에 시험은 다른 DB 연결에서 A의 행을 잠가(`select … for update`) A의 모델 저장 응답이 오지 않게 붙잡아 둔다.
- **When** 장면마다 A가 "AI 모델"에서 아래처럼 고르고, 그 저장 응답이 오기 전에 같은 탭에서 실제 로그아웃 버튼을 누른다. 이어서 B가 실제 로그인 양식으로 들어와 AI 지시문 화면을 열고, 시험이 잠금을 풀어 A의 저장 응답이 오게 한다.
  - S1: A가 `a-extra`를 고른다.
  - S1b: S1과 같다(B에는 관리자 설정이 없다).
  - S2: A가 `a-extra`를 고르고 이어서 `shared`를 고른다.
  - S3: S1과 같고, 잠금을 풀기 전에 B가 `shared`를 고른다. B의 세션에서 나가는 모델 저장 요청은 네트워크에서 실패하게 한다.
  - S4: S2와 같고, B의 세션에서 나가는 모델 저장 요청은 네트워크에서 실패하게 한다.
- **Then** 다섯 장면 모두 아래가 성립한다. 화면은 B가 AI 지시문 화면을 연 직후와, 잠금을 풀어 A의 저장 응답이 온 뒤에 본다.
  - B 화면의 "AI 모델" 선택지에 A에게만 허용된 이름(`a-secret`, `a-extra`)이 없다. S1b에서는 "AI 모델" 고르기가 없다.
  - S1b를 뺀 네 장면에서 B 화면의 선택된 값은 `b-model`이다. S3에서 B가 고른 `shared`는 저장에 실패해 `b-model`로 돌아간다.
  - B 화면의 "AI 모델" 안내 줄에 A가 고른 모델의 저장 결과가 없다. `저장했어요. 다음 AI 요청부터 써요.`는 어느 장면에도 보이지 않고, 안내 줄은 S3에서 B가 고른 `shared`의 저장 실패를 알리는 `role="alert"` 줄 하나만 있다. 다른 장면에는 안내 줄이 없다.
  - 장면이 끝났을 때 DB의 B 행은 처음과 같다(목록 `b-model,shared`, 고른 모델 없음). S1b에서는 B의 행이 생기지 않는다.
- **확인 방법**: 운영 이미지와 실제 브라우저(헤드리스 크롬)로 돌리는 확인. `.moai/state/verify/SPEC-ASSIST-003/audit-fix2-account-switch.mjs`의 장면 S1, S1b, S2, S3, S4를 따른다. 장면마다 `RESULT` 줄이 `A-only model names on B's screen=no; B's row changed=no`이고, B 화면 줄과 `rows after` 줄이 위 기대와 같아야 한다. 다른 탭에서 계정을 바꾸는 경우는 확인하지 않는다(알려진 한계, plan.md §G R16).

## 경계 상황

- 공백·빈 항목·중복이 섞인 목록 ` auto , other , auto ,` → `auto,other`로 저장한다(앞뒤 공백 제거, 빈 항목 버림, 같은 이름은 처음 것만 남기므로 `other,auto`가 되지 않는다). AC-ASSIST-003-005의 1번이 확인한다.
- `Strong`과 `strong`은 다른 이름이다(대소문자 구분).
- 허용 목록에 기본 모델이 없는 계정 → 그 계정은 기본 모델을 쓰지 않는다(D22).
- 같은 계정을 두 번 지정 → 두 번째 목록이 전부다(통째로 바꿈).
- 진행 중인 작업이 있을 때 관리자가 목록을 바꿈 → 이미 보낸 요청은 그대로 끝나고, 다음 작업과 다시 시도부터 새 목록으로 정한다(다시 시도는 AC-ASSIST-003-013의 2번).
- 사용자의 저장과 관리자의 목록 변경이 겹침 → 저장은 조건을 건 문장 하나이고 생성은 작업마다 다시 정하므로, 목록 밖의 모델은 불리지 않는다.
- 사진이 있는데 사진 모델이 없는 작업 → 계정의 지금 쓰일 텍스트 모델로 부르고 사진은 보내지 않는다(`image_url` 없음). 원문 없이 사진만 있으면 지금처럼 보내기 단계에서 거절한다(SPEC-ASSIST-001 AC-ASSIST-007b의 지금 동작).
- 목록을 정할 수 없는 계정의 사진 작업(사진 모델 있음) → 계정 설정과 관계없이 사진 모델로 부른다(REQ-ASSIST-003-012, AC-ASSIST-003-014의 3번). 실패하는 것은 텍스트 모델을 써야 하는 작업뿐이다(REQ-ASSIST-003-011).
- 스크립트 환경에 `LITELLM_BASE_URL`이 없음 → 대조를 하지 않고 경고 없이 저장한다(AC-ASSIST-003-009 d).
- 스크립트 환경에 `LITELLM_MODEL`이 없을 때 설정이 없는 계정을 봄 → AC-ASSIST-003-002의 5번이 확인한다.

## 품질 게이트

- `npm run lint` 종료 코드 0, 경고 9개 이하(`package.json:13`의 `--max-warnings 9`)
- `npm run typecheck` 오류 0(`package.json:14`)
- 시험 전체 통과: 로컬은 `npm run test:db -- --coverage`(PG18), CI는 `npm run test:coverage`(`package.json:16`)
- 커버리지 하한(`vitest.config.ts:29-36`) 유지, 새 코드 85% 이상(`.moai/config/sections/quality.yaml:16`의 `test_coverage_target: 85`)
- `npm run build:node`(`package.json:21`)와 `npm run build`(`package.json:11`) 종료 코드 0
- `docker build` 종료 코드 0(CI의 `ci.yml:91-92`와 같은 빌드)
- `package.json` 의존성 변화 없음
- LSP 진단 오류 0
- plan.md §I의 MX 태그 추가와 보고

## 완료 정의

1. 인수 기준 16개가 모두 통과하고, 증거가 progress.md §E.2에 명령과 출력으로 남는다. DB가 필요한 기준은 실제 PG18에서 돈 결과다.
2. 품질 게이트를 모두 통과하고 CI가 녹색이다.
3. plan.md §I의 MX 태그를 달고 보고한다.
4. spec.md §6의 문서 반영이 sync 단계에서 끝난다.

## 추적표

| 요구사항 | 인수 기준 |
|---|---|
| REQ-ASSIST-003-001 | AC-ASSIST-003-001, AC-ASSIST-003-015 |
| REQ-ASSIST-003-002 | AC-ASSIST-003-002, AC-ASSIST-003-003 |
| REQ-ASSIST-003-003 | AC-ASSIST-003-001, AC-ASSIST-003-005, AC-ASSIST-003-015 |
| REQ-ASSIST-003-004 | AC-ASSIST-003-002 |
| REQ-ASSIST-003-005 | AC-ASSIST-003-006, AC-ASSIST-003-008 |
| REQ-ASSIST-003-006 | AC-ASSIST-003-009 |
| REQ-ASSIST-003-007 | AC-ASSIST-003-001, AC-ASSIST-003-003, AC-ASSIST-003-007, AC-ASSIST-003-011, AC-ASSIST-003-014 |
| REQ-ASSIST-003-008 | AC-ASSIST-003-001, AC-ASSIST-003-004, AC-ASSIST-003-016 |
| REQ-ASSIST-003-009 | AC-ASSIST-003-001, AC-ASSIST-003-007 |
| REQ-ASSIST-003-010 | AC-ASSIST-003-001, AC-ASSIST-003-003, AC-ASSIST-003-004, AC-ASSIST-003-005, AC-ASSIST-003-013, AC-ASSIST-003-014 |
| REQ-ASSIST-003-011 | AC-ASSIST-003-005, AC-ASSIST-003-007, AC-ASSIST-003-013, AC-ASSIST-003-014 |
| REQ-ASSIST-003-012 | AC-ASSIST-003-010, AC-ASSIST-003-014 |
| REQ-ASSIST-003-013 | AC-ASSIST-003-011 |
| REQ-ASSIST-003-014 | AC-ASSIST-003-012 |
| REQ-ASSIST-003-015 | AC-ASSIST-003-013 |
| C-12 | AC-ASSIST-003-015 |
| C-14 | AC-ASSIST-003-015 |
