# SPEC-ASSIST-004 인수 기준

> 요구사항(spec.md §3)은 GEARS 형식이고, 이 문서는 그 요구사항을 확인하는 인수 기준을 Given/When/Then으로 적는다. 인수 기준은 12개다. 한 기준 안의 여러 경우는 번호로 나눴다.

## 시험 대역과 공통 전제

- **시험 도구**: 기존 vitest만 쓴다. 화면 부품 시험 도구는 더하지 않는다(C-24).
- **시험 DB**: `npm run test:db`가 띄우는 임시 PostgreSQL 18 또는 CI의 PG18 서비스다. DB가 필요한 기준의 증거는 실제 DB에서 돈 결과만 인정한다(SPEC-ASSIST-003 acceptance.md 공통 전제와 같다).
- **가짜 LiteLLM**: 전역 `fetch`를 대신해 받은 주소와 머리글을 기록하고 정해 둔 응답(`{"data":[{"id":"auto"},{"id":"strong"},{"id":"other"}]}` 꼴)이나 오류를 돌려준다.
- **환경**: 시험마다 `ADMIN_EMAILS`, `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_MODEL=auto`를 넣고 끝나면 지운다.
- **계정**: 시험마다 관리자 계정 M(이메일이 `ADMIN_EMAILS`에 있음), 일반 계정 U, 관리자 설정이 없는 계정 B를 만들고 각자 로그인 세션을 둔다.
- **"관리자 API"**: 계정 목록 읽기, 허용 모델 저장, 기본 모델로 되돌리기 세 처리기다. 경로와 메서드는 plan.md §A.2 3번을 따른다.

## 인수 기준

### AC-ASSIST-004-001 — 관리자 판정 (REQ-ASSIST-004-001, REQ-ASSIST-004-002)

- **Given** 관리자 판정 함수가 있다.
- **When** 아래 값마다 판정한다.
- **Then**
  1. `ADMIN_EMAILS=" Admin@Example.com , second@example.com ,,"`이면 `admin@example.com`과 `ADMIN@EXAMPLE.COM`은 관리자이고, `other@example.com`과 `example.com`은 관리자가 아니다.
  2. `ADMIN_EMAILS`가 없을 때, `""`일 때, `" , ,"`일 때는 어떤 이메일도 관리자가 아니다. 빈 이메일 `""`도 관리자가 아니다.
- **확인 방법**: 단위 시험

### AC-ASSIST-004-002 — 로그인 없음과 관리자가 아닌 계정 (REQ-ASSIST-004-003)

- **Given** M, U, B가 있고 B에는 관리자 설정이 없다.
- **When**
  1. 로그인하지 않고 관리자 API 셋을 부른다.
  2. U가 관리자 API 셋을 부른다(저장은 B를 대상으로 `["auto"]`).
- **Then**
  1. 셋 모두 401이다.
  2. 셋 모두 403이고 본문에 계정 이메일이 없다. `assistant_models` 표의 행 수와 내용이 그대로이고, 가짜 `fetch`는 한 번도 불리지 않는다.
- **확인 방법**: DB 시험

### AC-ASSIST-004-003 — 설정이 없으면 아무도 관리자가 아니다 (REQ-ASSIST-004-002, REQ-ASSIST-004-003, REQ-ASSIST-004-005)

- **Given** `ADMIN_EMAILS`를 지운다(그다음 `""`로 둔 경우도 따로 본다).
- **When** M이 세션을 확인하고, 관리자 API 셋을 부른다.
- **Then** 세션 확인 응답의 `admin`은 `false`이고, 관리자 API 셋은 모두 403이며, DB는 그대로다.
- **확인 방법**: DB 시험

### AC-ASSIST-004-004 — 보낸 사람이 정하는 신원은 믿지 않는다 (REQ-ASSIST-004-001, REQ-ASSIST-004-003)

- **Given** M과 U가 있다.
- **When** U가 본문에 `{"admin": true, "email": "<M의 이메일>", "userId": "<B의 id>", "models": ["auto"]}`를 넣고, 머리글에 `x-user-email: <M의 이메일>`을 붙여 저장을 보낸다. 계정 목록 읽기에도 같은 머리글과 쿼리 `?email=<M의 이메일>`을 붙인다.
- **Then** 둘 다 403이고 DB는 그대로다.
- **확인 방법**: DB 시험

### AC-ASSIST-004-005 — 다른 사이트 요청과 JSON이 아닌 쓰기 (REQ-ASSIST-004-004)

- **Given** 세션 쿠키가 있는 요청이다.
- **When**
  1. 관리자 API의 저장과 되돌리기 경로로 `Origin: https://evil.test`와 `Origin: null`을 붙여 보낸다.
  2. M이 `Content-Type: text/plain`으로 올바른 JSON 글을 담아 저장과 되돌리기(관리자 설정이 있는 U 대상)를 각각 보낸다.
- **Then**
  1. 모두 403이다(`protect` 시험).
  2. 둘 다 400이고 DB는 그대로다(DB 시험).
- **확인 방법**: `protect` 단위 시험(1), DB 시험(2)

### AC-ASSIST-004-006 — 세션 확인의 관리자 여부와 메뉴 (REQ-ASSIST-004-005)

- **Given** M과 U가 로그인해 있다.
- **When** 둘이 각각 세션을 확인한다. 화면 쪽은 메뉴 목록을 정하는 순수 함수에 세션 확인 결과를 넣는다.
- **Then**
  - M의 응답은 `{"email": "<M의 이메일>", "admin": true}`, U의 응답은 `{"email": "<U의 이메일>", "admin": false}`다.
  - 메뉴 목록 함수는 `admin: true`일 때만 "계정 AI 모델"을 넣고, `admin: false`, 확인 실패(401·404·네트워크 오류)에서는 넣지 않는다.
- **확인 방법**: DB 시험(세션 확인), 단위 시험(메뉴 목록 함수)

### AC-ASSIST-004-007 — 계정 목록 읽기 (REQ-ASSIST-004-006)

- **Given** U의 허용 모델은 `auto,strong`, 고른 모델은 `strong`이다. B에는 관리자 설정이 없다. 계정 D의 행은 시험이 DB에 직접 `{"auto","bad name"}`(고른 모델 없음)으로 써 넣었다. 가짜 LiteLLM은 `auto`, `strong`, `other`를 돌려준다.
- **When** M이 계정 목록을 읽는다. 이어서 `LITELLM_MODEL`만 비우고 다시 읽는다.
- **Then**
  - 200이다. U의 항목은 설정 있음, 허용 모델 `["auto","strong"]`, 고른 모델 `strong`, 지금 쓰일 모델 `strong`이고, B의 항목은 설정 없음, 허용 모델 `[]`, 고른 모델 `null`, 지금 쓰일 모델 `auto`다. D의 허용 모델은 `["auto"]`이고 응답에 `bad name`이 없다. M, U, B, D가 모두 목록에 있다.
  - `LITELLM_MODEL`을 비운 두 번째 읽기도 200이고, 허용 모델은 첫 읽기와 같으며, 모든 계정의 지금 쓰일 모델은 `null`이다.
  - 모델 후보는 `["auto","strong","other"]`다.
  - LiteLLM 요청은 1회이고, 주소는 `<LITELLM_BASE_URL>/v1/models`, 머리글은 `Authorization: Bearer <시험 키>`다.
  - 응답 본문 글에 `LITELLM_API_KEY` 값, `LITELLM_BASE_URL` 값, 비밀번호 해시 글이 없다.
  - 화면이 체크 목록을 만드는 순수 함수에 계정 목록 `["hidden","auto"]`와 후보 `["auto","strong"]`을 넣으면 `hidden`, `auto`, `strong` 순서이고 `hidden`에만 "LiteLLM 목록에 없음" 표시가 붙는다. 후보가 `null`이면 `hidden`, `auto`만 나온다. 저장 본문을 만드는 함수는 체크한 이름 가운데 기본 모델을 첫 항목으로 옮긴다(체크 `["auto","strong"]`, 기본 `strong` → `["strong","auto"]`).
- **확인 방법**: DB 시험, 단위 시험(화면 순수 함수)

### AC-ASSIST-004-008 — LiteLLM 모델 목록을 읽지 못할 때 (REQ-ASSIST-004-008, REQ-ASSIST-004-009, REQ-ASSIST-004-011)

- **Given** U의 허용 모델은 `auto,strong`, 고른 모델은 없다. 가짜 LiteLLM을 아래 다섯 경우로 둔다: 연결 실패, 시간 초과(가짜 `fetch`가 받은 `signal`을 기록하고 `DOMException("…", "TimeoutError")`를 던짐), HTTP 500, 형식이 다른 응답(`{"models":[]}`), `LITELLM_BASE_URL` 없음.
- **When** 경우마다 M이
  1. 계정 목록을 읽는다.
  2. U에 `["strong","other"]`를 저장한다.
  3. U를 기본 모델로 되돌린다.
- **Then**
  1. 200이고 계정 목록과 허용 모델은 AC-ASSIST-004-007과 같은 모양이며, 모델 후보는 없음(`null`)이다. 응답에 LiteLLM 오류 문구와 주소가 없다. 시간 초과 경우 가짜 `fetch`가 받은 요청에 `AbortSignal`인 `signal`이 있다. `LITELLM_BASE_URL` 없음 경우에는 `fetch`가 불리지 않고 모든 계정의 지금 쓰일 모델이 `null`이다.
  2. 200이고 U의 허용 모델은 `strong`, `other` 순서다. 앞의 네 경우 응답의 경고는 `확인하지 못했어요`가 담긴 하나이고, `LITELLM_BASE_URL` 없음 경우 경고는 빈 목록이다.
  3. 200이고 U의 행이 없어진다.
- **확인 방법**: DB 시험

### AC-ASSIST-004-009 — 허용 모델 저장 (REQ-ASSIST-004-009, REQ-ASSIST-004-012)

- **Given** 가짜 LiteLLM은 `auto`, `strong`, `other`를 돌려준다. U의 허용 모델은 `auto,strong`, 고른 모델은 `strong`이다. B에는 관리자 설정이 없다.
- **When**
  1. M이 B에 `["strong","auto"]`를 저장하고, B가 AI 지시문 설정을 읽는다.
  2. M이 U에 `["other","strong"]`을 저장한다.
  3. M이 U에 `["auto","other"]`를 저장한다.
  4. M이 U에 `["auto","ghost"]`를 저장한다(`ghost`는 LiteLLM 목록에 없음).
- **Then**
  1. 200이고 B의 행은 허용 모델 `strong`, `auto` 순서, 고른 모델 비어 있음이다. B의 설정 응답에서 고를 수 있는 모델은 `["strong","auto"]`, 지금 쓰일 모델은 `strong`이다.
  2. 200이고 U의 고른 모델은 `strong` 그대로이며 지금 쓰일 모델은 `strong`이다.
  3. 200이고 U의 고른 모델은 비어 있으며 지금 쓰일 모델은 `auto`다.
  4. 200이고 U의 허용 모델은 `auto`, `ghost` 순서다. 경고는 `ghost`가 담긴 하나다.
  - 1~3의 응답 경고는 빈 목록이다.
  - 1~4의 행은 `node scripts/set-user-models.mjs <이메일>`(보기 명령)이 종료 코드 0으로 같은 허용 모델과 지금 쓰일 모델을 출력하는 모양이다.
- **확인 방법**: DB 시험(보기 명령은 `spawnSync`로 실제 스크립트 실행)

### AC-ASSIST-004-010 — 잘못된 저장 (REQ-ASSIST-004-010)

- **Given** 가짜 LiteLLM은 `auto`, `strong`, `other`를 돌려준다. U의 허용 모델은 `auto`다.
- **When** M이 아래 본문으로 저장을 보낸다.
- **Then** 표의 응답이고, 400·404인 경우 U의 행은 `auto` 그대로다.

| 저장 내용 | 응답 |
|---|---|
| U에 `[]` | 400 |
| U에 `[" ", ""]` | 400 |
| U에 규칙에 맞는 이름 21개 | 400, 본문에 `20개` |
| U에 `["bad name"]` | 400, 본문에 `bad name` |
| U에 `["-x"]` | 400 |
| U에 `["auto,strong"]` (항목 하나에 쉼표) | 400 |
| 없는 계정 id에 `["auto"]` | 404 |
| U에 `[" strong ", "strong", "auto"]` | 200, U의 허용 모델은 `strong`, `auto` 순서 |

- **확인 방법**: DB 시험

### AC-ASSIST-004-011 — 되돌리기, Sites, 스크립트, 빌드, 운영 설정 (REQ-ASSIST-004-011, REQ-ASSIST-004-012, C-19~C-23)

- **Given** M까지 마친 작업 트리이고, 기준은 `git merge-base origin/main HEAD`다.
- **When** 아래를 확인한다.
- **Then**
  1. 관리자 설정이 없는 B를 M이 기본 모델로 되돌리면 200이고 B의 행은 생기지 않는다(DB 시험).
  2. Sites의 관리자 API 처리기는 404를 돌려준다(단위 시험).
  3. `git diff --stat <기준> -- scripts/set-user-models.mjs runtime/node/set-user-models.test.ts db/schema.ts db/postgres/schema.ts drizzle drizzle-postgres`는 아무것도 출력하지 않고, `git diff --name-only --diff-filter=M <기준> -- runtime/sites`도 아무것도 출력하지 않는다.
  4. `git diff <기준> -- package.json package-lock.json`에 의존성 변경이 없다.
  5. `npm run build`와 `npm run build:node`는 종료 코드 0이다.
  6. `deploy/ci/check-manifests.sh`는 `check-manifests: ok`를 출력하고 종료 코드 0이다(로컬에 yq와 kubectl이 없으면 CI의 deploy-check 잡 결과로 본다).
  7. 렌더한 Deployment의 `notebook` 컨테이너에 `ADMIN_EMAILS` 환경 변수가 Secret `problem-notebook`의 키 `ADMIN_EMAILS`, `optional: true`로 있다.
- **확인 방법**: DB 시험, 단위 시험, 로컬 명령, CI

### AC-ASSIST-004-012 — 화면 확인 (REQ-ASSIST-004-005, REQ-ASSIST-004-007, REQ-ASSIST-004-008)

- **Given** 로컬 compose로 띄운 앱에 M과 U가 있다. 화면 부품 시험 도구는 쓰지 않는다(C-24).
- **When** 넓은 화면과 폭 390px에서 손으로 아래를 본다.
- **Then** 아래가 모두 성립하고, 항목마다 PASS나 FAIL 한 줄을 progress.md §E.2에 남긴다.
  1. M으로 로그인하면 "계정 AI 모델" 메뉴가 보이고, U로 로그인하면 보이지 않는다.
  2. M이 한 계정에서 모델을 체크하고 기본 모델을 정해 저장하면 그 계정 바로 아래에 저장 안내가 보이고, 확인 뒤 되돌리기를 하면 되돌렸다는 안내가 보인다.
  3. LiteLLM을 끈 상태에서 모델 후보가 없다는 안내가 보이고, 체크 목록에는 그 계정에 이미 있는 이름만 나온다.
- **확인 방법**: 수동 확인

## 경계 상황

- `ADMIN_EMAILS`의 이메일로 가입한 계정이 없음 → 아무 일도 없다. 그 계정이 나중에 만들어지면 그때부터 관리자다.
- 관리자가 자기 계정의 모델을 바꿈 → 다른 계정과 같다.
- `ADMIN_EMAILS`를 바꿈 → 운영에서는 Pod를 다시 시작해야 반영된다(환경 변수는 컨테이너가 시작할 때 들어간다). README에 적는다.
- 모델 후보에 없지만 계정에 이미 있는 이름(목록에서 숨긴 모델) → 화면에 "LiteLLM 목록에 없음"으로 보이고, 체크를 풀지 않으면 저장 뒤에도 남는다. 저장 응답에 그 이름의 경고가 붙는다(D32).
- 관리자가 저장하는 사이 사용자가 모델을 고름 → 저장은 조건을 건 문장 하나라 목록 밖의 이름이 고른 모델로 남지 않는다. 생성은 작업마다 다시 정한다(SPEC-ASSIST-003).
- 두 관리자가 같은 계정을 차례로 저장 → 나중 저장이 남는다(범위 밖, 알림 없음).

## 품질 게이트

- `npm run lint` 종료 코드 0, 경고 9개 이하
- `npm run typecheck` 오류 0
- 시험 전체 통과: 로컬 `npm run test:db -- --coverage`(PG18), CI `npm run test:coverage`
- 커버리지 하한(`vitest.config.ts:31-36`) 유지, 새 코드 85% 이상
- `npm run build:node`, `npm run build`, `docker build` 종료 코드 0
- 의존성 변화 없음, LSP 진단 오류 0

## 완료 정의

1. 인수 기준 12개가 모두 통과하고, 증거가 progress.md §E.2에 남는다(AC-ASSIST-004-012는 수동 확인 결과, 나머지는 명령과 출력). DB가 필요한 기준은 실제 PG18에서 돈 결과다.
2. 품질 게이트를 모두 통과하고 CI가 녹색이다.
3. spec.md §6의 문서 반영이 sync 단계에서 끝난다.

## 추적표

| 요구사항 | 인수 기준 |
|---|---|
| REQ-ASSIST-004-001 | AC-ASSIST-004-001, AC-ASSIST-004-004 |
| REQ-ASSIST-004-002 | AC-ASSIST-004-001, AC-ASSIST-004-003 |
| REQ-ASSIST-004-003 | AC-ASSIST-004-002, AC-ASSIST-004-003, AC-ASSIST-004-004 |
| REQ-ASSIST-004-004 | AC-ASSIST-004-005 |
| REQ-ASSIST-004-005 | AC-ASSIST-004-003, AC-ASSIST-004-006, AC-ASSIST-004-012 |
| REQ-ASSIST-004-006 | AC-ASSIST-004-007 |
| REQ-ASSIST-004-007 | AC-ASSIST-004-007(화면 순수 함수), AC-ASSIST-004-012 |
| REQ-ASSIST-004-008 | AC-ASSIST-004-008, AC-ASSIST-004-012 |
| REQ-ASSIST-004-009 | AC-ASSIST-004-008, AC-ASSIST-004-009 |
| REQ-ASSIST-004-010 | AC-ASSIST-004-010 |
| REQ-ASSIST-004-011 | AC-ASSIST-004-008, AC-ASSIST-004-011 |
| REQ-ASSIST-004-012 | AC-ASSIST-004-009, AC-ASSIST-004-011 |
