# SPEC-ASSIST-003 요약본

> run 단계에서 읽는 요약이다. 원본은 spec.md(요구사항, 제외 범위)와 acceptance.md(인수 기준)이며, 내용이 다르면 원본을 따른다. 설계와 근거는 plan.md에 있다.
>
> 사용자 결정 D13~D19와 계획 단계 기본값 D20~D27은 spec.md §2에 있다. 모델을 정하는 규칙에는 D21(고른 모델 → 목록 첫 항목 → 기본 모델)과 D22(관리자 설정이 있으면 목록이 전부, AI 켜고 끄기는 환경 변수만)가, 생성에는 D17(작업마다 DB 값으로 다시 확인)과 D18(사진 모델 공용)이, 상태 확인에는 D26(계정이 쓸 모델로 확인, 이름별 30초)이 걸린다.

## 요구사항

### 묶음 1 — 계정별 허용 모델과 기본 모델

- **REQ-ASSIST-003-001** [Ubiquitous] 미니서버는 계정마다 관리자가 정한 허용 모델 목록(순서가 있고, 첫 항목이 기본 선택이다)과 그 계정의 고른 모델 하나를 PostgreSQL에 보관해야 하며, 이 보관은 Node 런타임에만 두어야 한다(shall).
- **REQ-ASSIST-003-002** [State-driven] **While** 계정에 관리자 설정이 없는 동안, 서버는 그 계정의 허용 모델을 기본 모델(`LITELLM_MODEL`) 하나로 다뤄야 하며, `LITELLM_MODEL`이 바뀌면 다음 작업부터 바뀐 값을 써야 한다(shall).

### 묶음 2 — 관리자 스크립트

- **REQ-ASSIST-003-003** [Event-driven] **When** 관리자가 서버 안에서 `node scripts/set-user-models.mjs <이메일> <모델,모델,…>`을 실행하면, 스크립트는 그 이메일로 가입된 계정의 허용 모델 목록을 입력 순서대로 통째로 바꾸고(이름마다 앞뒤 공백을 지우고, 빈 항목은 버리며, 같은 이름은 처음 것만 남긴다), 고른 모델이 새 목록에 없으면 고른 모델을 지우며, 저장한 목록과 지금 쓰일 모델을 출력하고, 고른 모델을 지웠으면 그 사실도 출력하며, 종료 코드 0으로 끝나야 한다(shall).
- **REQ-ASSIST-003-004** [Event-driven] **When** 관리자가 이메일만 주어 스크립트를 실행하면, 스크립트는 그 계정의 허용 모델 목록·고른 모델·지금 쓰일 모델을 출력하고 아무것도 바꾸지 않아야 하며(설정이 없으면 기본 모델을 쓴다는 사실과, 스크립트 환경에 `LITELLM_MODEL`이 있으면 그 이름을, 없으면 이름 대신 `알 수 없어요`를 출력한다), 이메일과 `--reset`을 주어 실행하면 그 계정의 관리자 설정을 지워 기본 모델로 되돌려야 한다(shall).
- **REQ-ASSIST-003-005** [Unwanted] 스크립트는 인자가 사용법에 맞지 않거나(인자가 없거나, `--reset`과 모델 목록을 함께 주는 경우 등), 이메일 형식이 틀렸거나, 그 이메일로 가입된 계정이 없거나, 정리한 목록이 비었거나, 규칙(영문·숫자로 시작, 영문·숫자와 `.` `_` `-` `:` `/` `@`만 사용, 128자 이하)을 어긴 이름이 있거나, 이름이 20개를 넘으면 DB를 바꿔서는 안 되며(shall not), 이때 이유를 한국어로 출력하고 종료 코드 1로 끝나야 한다(shall).
- **REQ-ASSIST-003-006** [Where] **Where** `LITELLM_BASE_URL`이 설정된 환경이면, 스크립트는 허용 모델 목록을 저장하기 전에 앱과 같은 LiteLLM 키로 LiteLLM의 모델 목록을 한 번 조회해 목록에 없는 이름마다 경고하고, 조회에 실패하면 확인하지 못했다고 경고해야 하며, 두 경고 모두 저장을 막지 않아야 한다(shall).

### 묶음 3 — AI 지시문 화면에서 고르기

- **REQ-ASSIST-003-007** [Event-driven] **When** AI 지시문 설정을 읽는 요청이 오면, 서버는 로그인한 계정의 지시문과 함께 그 계정이 고를 수 있는 모델 목록과 지금 쓰일 모델을 돌려주되, AI가 꺼진 환경(REQ-ASSIST-003-013)과 모델을 정할 수 없는 계정에는 빈 목록과 지금 쓰일 모델 없음(`null`)을 돌려주고, 로그인하지 않은 요청은 401로 거절하며, 응답에 LiteLLM 키나 주소를 담지 않아야 한다(shall).
- **REQ-ASSIST-003-008** [State-driven] **While** 고를 수 있는 모델이 2개 이상인 동안, AI 지시문 화면은 "AI 모델" 고르기를 보여 주고 지금 쓰일 모델을 선택된 상태로 표시해야 하며(폭 860px 이하에서는 목록 보기에서만 보여 준다), 사용자가 다른 모델을 고르면 곧바로 서버에 저장을 요청해, 성공하면 고르기 바로 아래 줄에 저장했다는 안내를 보이고 실패하면 그 줄에 오류 안내를 보이면서 선택을 고르기 전의 모델(지금 쓰일 모델)로 되돌려야 하며, 1개 이하일 때는 고르기를 보여 주지 않아야 한다(shall).
- **REQ-ASSIST-003-009** [Event-driven] **When** 사용자가 "AI 모델"에서 모델을 고르면, 서버는 그 이름이 로그인한 계정의 허용 모델 목록에 있을 때만 고른 모델로 저장하고, 목록에 없거나 그 계정에 관리자 설정이 없으면 아무것도 바꾸거나 만들지 않은 채 400으로, 로그인하지 않은 요청은 401로 거절하며, 요청 본문에 다른 계정이 적혀 있어도 로그인한 계정만 다뤄야 한다(shall).

### 묶음 4 — 작업마다 서버가 다시 확인

- **REQ-ASSIST-003-010** [Event-driven] **When** 도우미 작업이 실행되거나 다시 시도될 때마다, 서버는 그 시점의 DB 값으로 텍스트 모델을 정하되, 저장된 목록에서 이름 규칙(REQ-ASSIST-003-005)에 맞지 않는 항목만 버린 나머지를 허용 모델 목록으로 보고(남는 이름이 없으면 모델을 정할 수 없는 경우로 REQ-ASSIST-003-011을 따른다), 고른 모델이 그 목록에 있으면 그 모델을, 없으면 목록의 첫 항목을, 관리자 설정이 없으면 기본 모델을 써야 한다(shall).
- **REQ-ASSIST-003-011** [Unwanted] 서버는 브라우저가 보낸 모델 이름을 LiteLLM 요청에 쓰거나 허용 모델 목록 밖의 텍스트 모델(관리자 설정이 없으면 기본 모델 밖의 모델)로 LiteLLM을 불러서는 안 되고, 텍스트 모델을 써야 하는 작업에서 허용 모델 목록이 비었거나 읽을 수 없을 때 모델을 부르거나 결과를 기본 정리 모드 결과로 바꿔서는 안 되며(shall not), 이때 작업을 지금의 실패 안내로 끝내야 한다(shall).
- **REQ-ASSIST-003-012** [Where + Event-driven] **Where** AI 모드(`LITELLM_BASE_URL`과 `LITELLM_MODEL`이 모두 있음)이고 `LITELLM_VISION_MODEL`이 설정된 환경에서 **When** 사진이 있는 작업이 실행되면, 서버는 계정의 관리자 설정과 관계없이 공용 사진 모델로 LiteLLM을 불러야 한다(shall).

### 묶음 5 — AI가 꺼진 환경, 상태 확인, 실패

- **REQ-ASSIST-003-013** [State-driven] **While** `LITELLM_BASE_URL`이나 `LITELLM_MODEL`이 비어 있는 동안, 서버는 모든 계정을 관리자 설정과 관계없이 기본 정리 모드로 처리해야 하며, 관리자 설정 때문에 AI 모드가 켜지게 해서는 안 된다(shall).
- **REQ-ASSIST-003-014** [Event-driven] **When** 도우미가 AI 연결 상태를 물으면, 서버는 로그인한 계정이 다음 작업에 쓸 텍스트 모델(REQ-ASSIST-003-010)이 응답하는지 확인해 지금과 같은 모양(`ai`, `up`)으로 돌려주되, 같은 모델 이름의 실제 확인은 30초에 한 번을 넘지 않게 하고, 모델을 정할 수 없는 계정에는 확인 없이 `up: false`를 돌려줘야 한다(shall).
- **REQ-ASSIST-003-015** [Event-driven] **When** LiteLLM이 정해진 모델의 요청을 거절하거나 요청이 실패하면, 서버는 다른 모델로 다시 부르지 않고(작업 하나에 호출 한 번) 지금의 실패 안내로 작업을 끝내야 한다(shall).

## 인수 기준

시험 대역: 임시 PG18(`npm run test:db`), 가짜 LiteLLM(`fetch` 대역, 주소와 요청 본문 기록), 실제 스크립트 실행(`spawnSync`, 자식 환경의 `LITELLM_*`는 필요할 때만, "출력"은 표준 출력과 표준 오류를 합친 것). 실제 LiteLLM은 쓰지 않는다. DB가 필요한 기준은 실제 DB에서 돈 결과만 인정한다. 화면은 SPEC-ASSIST-002 M2 방식의 헤드리스 브라우저 확인(실제 부품과 CSS를 묶은 시험 페이지, 받은 요청의 방식과 본문을 기록하고 장면마다 정한 응답을 주는 가짜 `/api/prompts` 서버, 폭 1280px·390px, 보임은 `getBoundingClientRect()` 너비·높이가 0보다 큼, 고르기 "아래" 줄은 그 줄의 `top`이 고르기의 `bottom`보다 작지 않고 그 차이가 48px 이하, 결과 `.moai/state/verify/SPEC-ASSIST-003/m3-browser-check.txt`)으로 본다.

- **AC-ASSIST-003-001** Given 설정이 없는 계정 A, AI 모드(`LITELLM_MODEL=auto`), 스크립트 자식 환경에 `LITELLM_*` 없음 / When `… <A> auto,strong` 실행, A가 설정 읽기, `strong` 고르기, 정리하기, 헤드리스 브라우저 확인(가짜 서버가 `["strong","auto"]`와 `auto`를 돌려주는 넓은 화면에서 `strong`을 고름. 지금 쓰일 모델을 일부러 목록의 첫 항목이 아닌 값으로 둠. PATCH에 200과 `strong`이 선택된 설정 응답을 주는 장면, 400과 `{"error":"고를 수 없는 모델이에요."}`를 주는 장면) / Then 스크립트 종료 코드 0과 지금 쓰일 모델 `auto` 출력, DB 목록은 `auto`, `strong` 순서이고 고른 모델은 비어 있음, 설정 응답(스크립트가 쓰고 앱이 읽은 값)의 고를 수 있는 모델 `["auto","strong"]`(이 순서)과 지금 쓰일 모델 `auto`, 응답에 키와 LiteLLM 주소 없음, 저장 200이고 다시 읽으면 `strong`, 생성 요청 `model`=`strong`, 넓은 화면에서 "AI 모델" 고르기가 보이고 고르기 전 선택은 `auto`, 두 장면 모두 PATCH 1회이고 본문은 `{"model":"strong"}`(다른 칸 없음), 200 장면은 고르기 아래 `role="status"` 줄의 글자가 `저장했어요. 다음 AI 요청부터 써요.`이고 선택은 `strong`, 400 장면은 고르기 아래 `role="alert"` 줄의 글자가 `고를 수 없는 모델이에요.`이고 고르기 아래 `role="status"` 줄은 보이지 않으며 선택은 다시 `auto`, 390px 목록 보기에서도 고르기가 보이며 상세 보기에서는 숨음.
- **AC-ASSIST-003-002** Given 목록 `auto,strong`, 고른 모델 `strong`, 1~3의 스크립트 자식 환경에 `LITELLM_MODEL=auto`만 / When 1. 보기, 2. `--reset`, 3. 다시 보기, 4. 설정 읽기와 정리하기, 5. 자식 환경에 `LITELLM_*` 없이 다시 보기 / Then 1. 목록·고른 모델·지금 쓰일 모델 `strong` 출력(종료 코드 0, 행 그대로), 2. 종료 코드 0이고 행 없어짐, 3. 종료 코드 0, 출력에 `기본 모델`과 `auto`, 4. 고를 수 있는 모델 `["auto"]`, 지금 쓰일 모델 `auto`, 생성 요청 `model`=`auto`, 5. 종료 코드 0, 출력에 `기본 모델`과 `알 수 없어요`, `undefined` 없음.
- **AC-ASSIST-003-003** Given 설정이 없는 계정 B, `LITELLM_MODEL=auto` / When 설정 읽기와 정리하기, `LITELLM_MODEL`을 `auto2`로 바꿔 다시 정리하기 / Then 목록 `["auto"]`, 첫 요청 `auto`, 두 번째 `auto2`, B의 행 생기지 않음.
- **AC-ASSIST-003-004** Given 계정 C의 목록 `strong` 하나, `LITELLM_MODEL=auto` / When 설정 읽기, 정리하기, 헤드리스 브라우저 확인(가짜 서버가 `["strong"]`과 `strong`을 돌려줌) / Then 목록 `["strong"]`, 지금 쓰일 모델 `strong`, 생성 요청 `model`=`strong`, 넓은 화면과 390px 목록 보기 모두에서 "AI 모델" 고르기 안 보임.
- **AC-ASSIST-003-005** Given 목록 `auto,strong`, 고른 모델 `strong` / When 1. `… <A> " auto , other , auto ,"`로 다시 지정 뒤 정리하기, 2. DB의 고른 모델을 `gone`으로 직접 바꾼 뒤 정리하기 / Then 1. 종료 코드 0과 출력에 `고른 모델을 지웠어요`, DB 목록은 `auto`, `other` 순서이고 고른 모델 비어 있음, `model`=`auto`, 2. `model`=목록 첫 항목 `auto`, `gone`은 어떤 요청에도 없음.
- **AC-ASSIST-003-006** Given `ghost@example.com` 계정 없음 / When `… ghost@example.com auto` / Then 종료 코드 1, 출력에 `가입된 계정이 없어요`, 행 수 변화 없음.
- **AC-ASSIST-003-007** Given A의 목록 `auto,strong`, B는 설정 없음, 차례로 실행 / When 1. A가 `{model:"evil"}` 저장, 2. A가 `{model:"strong", owner:<B>}` 저장, 3. B가 `{model:"auto"}` 저장, 4. 로그인 없이 읽기·저장, 5. A가 정리하기 본문에 `model:"evil"` / Then 1. 400이고 행 그대로, 2. 200이고 A만 바뀌며 B의 행 없음, 3. 400이고 행 생기지 않음, 4. 401, 5. `model`=`strong`이고 `evil` 없음(`z.object`가 모르는 칸을 버림).
- **AC-ASSIST-003-008** Given A의 목록 `auto` / When 인자 없음(`사용법`), `not-an-email auto`(`이메일 형식`), `<A> ","`(`모델 이름이 없어요`), `<A> "bad name"`(`쓸 수 없는 모델 이름`, `bad name`), `<A> "-x"`(`쓸 수 없는 모델 이름`, `-x`), `<A> auto --reset`(`사용법`), 이름 21개(`20개`), 129자 이름(`128자`) / Then 모두 종료 코드 1, 괄호 안 문구가 모두 출력에 있음, 목록 `auto` 그대로.
- **AC-ASSIST-003-009** Given 대조 함수와 가짜 `fetch` / Then a: 모두 있으면 경고 없음, b: `strong`이 없으면 `strong` 경고, c: 연결 실패·시간 초과·형식이 틀린 응답이면 각각 `확인하지 못했어요` 경고, d: `LITELLM_BASE_URL`이 없으면 `fetch` 0회, e: `http://h`와 `http://h/v1` 모두 `http://h/v1/models` 하나로 조회하고 키가 있으면 Bearer 머리글, f: 실제 스크립트를 `LITELLM_BASE_URL=http://127.0.0.1:9`, `LITELLM_API_KEY=<시험 키>`로 실행하면 출력에 `확인하지 못했어요`, 저장 뒤 종료 코드 0, 출력에 키 값과 `DATABASE_URL` 값 없음.
- **AC-ASSIST-003-010** Given 고른 모델 `strong`, `LITELLM_VISION_MODEL=eye` / When 사진이 있는 정리하기 / Then `model`=`eye`.
- **AC-ASSIST-003-011** Given 목록 `auto,strong`, `LITELLM_MODEL`이나 `LITELLM_BASE_URL`이 빈 두 경우 / When 설정 읽기, 도우미 목록 읽기, 정리하기 / Then 고를 수 있는 모델 빈 목록과 지금 쓰일 모델 `null`, 목록 응답 `ai: false`, 기본 정리 모드 결과, `fetch` 0회.
- **AC-ASSIST-003-012** a: 설정이 없는 계정은 기존 `assistant-status.test.ts:17-33` 기대(확인 1회, 31초 뒤 다시 확인해 `up: false`)가 설정 읽기 대역 말고는 그대로 통과하고 확인 `model`은 `LITELLM_MODEL` 값(그 시험의 `study-model`), b: `strong` 계정은 확인 `model`=`strong`, c: 두 계정이 30초 안에 같은 `strong`이면 실제 확인 1회, d: 목록이 빈 계정은 확인 없이 `{ai: true, up: false}`.
- **AC-ASSIST-003-013** Given 목록 `auto,strong`, 고른 모델 `strong`, 가짜 LiteLLM이 늘 400 / When 1. 정리하기, 2. 관리자가 `… <A> auto` 실행 뒤 A가 1의 실패한 작업을 다시 시도(`action: "resume"`) / Then 1. 생성 요청 1회(`strong`), 다른 모델로 다시 부르지 않음, 작업 실패와 "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.", 초안 그대로, 2. 다시 시도의 요청 1회이고 `model`=`auto`, 목록을 바꾼 뒤의 어떤 요청에도 `strong` 없음.
- **AC-ASSIST-003-014** Given AI 모드, `LITELLM_VISION_MODEL=eye`, A의 행은 빈 목록, D의 행은 규칙에 맞지 않는 이름만(`{"bad name"}`), E의 행은 `{"auto","bad name"}`(고른 모델 없음) / When 1. A와 D가 설정 읽기, 2. 둘 다 사진 없는 정리하기, 3. D가 사진이 있는 정리하기, 4. E가 설정 읽기와 사진 없는 정리하기 / Then 1. 200, 빈 목록, 지금 쓰일 모델 `null`, 2. 2까지 LiteLLM 호출 0회, 두 작업 모두 실패와 같은 안내, 초안 그대로(기본 정리 모드 결과로 바뀌지 않음), 3. 3의 요청 1회이고 `model`=`eye`, 작업 성공, 4. E의 응답은 200, 고를 수 있는 모델 `["auto"]`, 지금 쓰일 모델 `auto`, 4의 생성 요청 1회이고 `model`=`auto`, 작업 성공, `bad name`은 어떤 요청에도 없음.
- **AC-ASSIST-003-015** Given M4까지 마친 작업 트리 / When 아래 명령 / Then merge-base 대비 `runtime/sites`·`db/schema.ts`·`drizzle` 변경 없음, `npm run build:node`와 `npm run build` 종료 코드 0, `docker build` 뒤 `docker run --rm <이미지> node scripts/set-user-models.mjs`가 사용법 안내와 종료 코드 1(모듈을 찾지 못하는 오류 없음, 인자 검사가 DB 확인보다 먼저).
- **AC-ASSIST-003-016** Given 운영 이미지로 띄운 앱(AI 모드, `LITELLM_MODEL=auto`), A의 목록 `a-secret,shared,a-extra`, B의 목록 `b-model,shared`(S1b는 B 설정 없음), 둘 다 고른 모델 없음, A가 고르기 전에 시험이 A의 행을 잠가 A의 모델 저장 응답을 붙잡음 / When 헤드리스 크롬 한 탭에서 A가 고르고(S1·S1b·S3은 `a-extra`, S2·S4는 `a-extra` 다음 `shared`) 응답 전에 실제 로그아웃, B가 실제 로그인 양식으로 들어와 AI 지시문을 연 뒤 잠금을 풂(S3은 그 전에 B가 `shared`를 고름, S3·S4는 B 세션의 모델 저장 요청이 네트워크에서 실패) / Then B가 화면을 연 직후와 A의 응답이 온 뒤 모두 선택지에 `a-secret`·`a-extra` 없음(S1b는 고르기 없음), 선택은 `b-model`(S3에서 실패한 B의 고르기도 `b-model`로 돌아감), `저장했어요. 다음 AI 요청부터 써요.` 없음, 안내 줄은 S3의 B 저장 실패 `role="alert"` 하나뿐, 끝난 뒤 B의 행은 처음 그대로(S1b는 행 없음). 확인은 운영 이미지와 실제 브라우저로 `.moai/state/verify/SPEC-ASSIST-003/audit-fix2-account-switch.mjs`의 S1, S1b, S2, S3, S4. 다른 탭에서 계정을 바꾸는 경우는 확인하지 않음(알려진 한계).

## 바꿀 파일

| 표시 | 파일 |
|---|---|
| [MODIFY] | `db/postgres/schema.ts` |
| [NEW] (생성) | `drizzle-postgres/0005_<이름>.sql` |
| [NEW] (생성) | `drizzle-postgres/meta/0005_snapshot.json` |
| [MODIFY] (생성) | `drizzle-postgres/meta/_journal.json` |
| [NEW] | `runtime/assistant-models.ts` |
| [NEW] | `runtime/assistant-models.test.ts` |
| [MODIFY] | `runtime/node/prompts.ts` |
| [MODIFY] | `runtime/node/assistant.ts` |
| [MODIFY] | `runtime/assistant-service.ts` |
| [NEW] | `runtime/node/assistant-models.db.test.ts` |
| [MODIFY] | `runtime/node/assistant-status.test.ts` |
| [MODIFY] | `runtime/assistant-service.test.ts` |
| [MODIFY] | `app/prompt-settings.tsx` |
| [MODIFY] | `app/globals.css` |
| [NEW] | `scripts/set-user-models.mjs` |
| [MODIFY] | `Dockerfile` |
| [MODIFY] (선택) | `.github/workflows/ci.yml` |
| [MODIFY] (선택) | `compose.yaml` |
| [MODIFY] | `app/login/page.tsx` (수정 3회차) |

건드리지 않는 파일은 plan.md §A.5에 있다. 헤드리스 브라우저 확인의 결과와 다시 돌릴 수 있는 사본은 git이 추적하지 않는 `.moai/state/verify/SPEC-ASSIST-003/`에만 둔다(plan.md §D).

## 제외 범위

- 관리자 역할, 관리 화면, 로그인 방식 변경, 모든 계정을 한꺼번에 다루는 스크립트 명령(D15)
- 계정별 LiteLLM 키와 계정별 사진 모델(D13, D18)
- ChatGPT Sites와 D1 스키마 변경, Sites의 "AI 모델" 고르기(D19)
- 계정이나 모델에 따른 사용량 제한과 비용 집계(OI-01)
- 다른 모델로 다시 부르기, LiteLLM 4xx 전용 안내, 실패한 모델 이름이나 상태 코드 기록(D25)
- 도우미 창의 모델 이름 표시(D27)
- 관리자 설정으로 특정 계정만 끄기(D22)
- 모델별 지시문
