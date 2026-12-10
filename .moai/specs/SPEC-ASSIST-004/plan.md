# SPEC-ASSIST-004 구현 계획

> run 단계가 따를 계획이다. 파일과 줄 위치는 2026-12-10에 `c0cbd4f`(origin/main)에서 읽은 값이다. run 단계는 §C에 따라 다시 확인한 뒤 시작한다.
>
> 검토는 §A.2부터 읽는다. 바뀔 가능성이 큰 결정(관리자 판정, 진입점, API 모양, LiteLLM을 못 읽을 때, 저장 규칙)을 앞에 두고 기계적인 연결 작업은 뒤에 두었다. 사용자가 2026-12-10에 D32·D33을 정하고 이 계획으로 구현을 승인했다. 미결 질문은 없다.

## §A 맥락과 결정

### A.1 요청과 목적

관리자가 웹 화면에서 계정마다 쓸 수 있는 AI 모델과 기본 모델을 보고, 바꾸고, 기본 모델로 되돌린다. 관리자는 서버 설정 `ADMIN_EMAILS`로 한 번 정한다. 사용자는 처음 쓰는 사람이라 서버 작업을 그 한 번으로 끝내고 싶어 한다(D28).

### A.2 먼저 검토할 설계 결정 (바뀔 가능성이 큰 순서)

#### 1. 관리자 판정 — `ADMIN_EMAILS`와 세션의 DB 이메일 (D29, D30)

- 판정 함수는 아무것도 가져오지 않는 순수 모듈 `runtime/admin-emails.ts`에 둔다. 값을 쉼표로 나누고, 앞뒤 공백을 지우고, 소문자로 바꿔 빈 항목을 버린다. 결과가 비면 아무도 관리자가 아니다.
- `runtime/node/auth.ts`에 `getAdminUser()`를 더한다. `currentSession()`(`auth.ts:21-28`)이 DB에서 읽은 이메일만 판정에 넣는다. 요청마다 `process.env.ADMIN_EMAILS`를 읽으므로 시험에서 값을 바꿀 수 있다.
- 버린 대안: `users`에 역할 칼럼 추가(스키마 변경과 지정 화면·스크립트가 필요해 사용자의 "한 번 설정" 요구와 맞지 않음), 계정 id로 지정(사용자가 id를 모름).

#### 2. 진입점 — 세션 확인의 `admin`과 노트 안 메뉴 (D31)

- `GET /api/session`(`runtime/node/session.ts:24-27`)의 응답을 `{email, admin}`으로 넓힌다. 지금 화면은 이 경로를 GET으로 부르지 않으므로 기존 화면에는 영향이 없다. `runtime/node/session.db.test.ts:55`의 기대값은 `admin: false`를 더해 고친다.
- `app/notebook.tsx`의 메뉴 목록(`:23-32`)에 "계정 AI 모델"을 더하되, 세션 확인 결과가 `admin: true`일 때만 넣는다. 메뉴 목록을 정하는 부분은 `app/admin-models-model.ts`의 순수 함수로 떼어 단위 시험한다. Sites는 세션 확인이 404라(`runtime/sites/session.ts:4`) 메뉴가 생기지 않는다.
- 메뉴를 숨기는 것은 편의다. 관리자가 아닌 계정이 화면을 억지로 열어도 API가 403이라 계정 정보가 보이지 않는다.
- 버린 대안: 따로 `/admin` 페이지(보호 규칙과 레이아웃을 새로 다뤄야 함), 관리자 API를 먼저 불러 200이면 메뉴 표시(관리자가 아닌 계정마다 403 요청이 하나씩 생김).

#### 3. 관리자 API — 새 경로 하나 `/api/admin/models` (D32, D33)

| 메서드 | 본문 | 응답 |
|---|---|---|
| GET | 없음 | `{accounts: [{id, email, configured, allowed, selected, model}], candidates: string[] \| null}` |
| PUT | `{userId, models: string[]}` (첫 항목이 기본 모델) | `{account, warnings: string[]}` |
| DELETE | `{userId}` | `{account}` |

- 세 처리기 모두 맨 앞에서 `getAdminUser()`를 부른다. 세션이 없으면 401, 관리자가 아니면 403(`{error: "관리자만 쓸 수 있어요."}`)이고, 그 전에는 DB의 다른 계정과 LiteLLM을 건드리지 않는다.
- 대상 계정은 `userId`로만 정한다. 관리자 자신의 신원은 쿠키에서만 온다. 본문의 다른 칸은 `z.object`로 버린다.
- 쓰기의 CSRF는 기존 두 겹을 그대로 쓴다. `proxy.ts`의 matcher가 `/api/admin/models`도 덮어 다른 사이트 Origin은 `protect`에서 403이고(`runtime/node/protection.ts:9-24`), 본문은 `readBody`가 JSON일 때만 읽는다(`runtime/http.ts:5-13`). 새 검사 코드는 더하지 않고 시험만 더한다.
- 행은 `modelSetting`(`runtime/node/prompts.ts:25-32`)과 같은 SQL로 읽어 NULL 원소와 다차원 배열을 다룬다.
- `allowed`는 설정이 있는 계정이면 `resolveModel(row, fallback).choices`(`runtime/assistant-models.ts:36-40`, 이름 규칙에 맞는 항목만 남긴 것)이고, 설정이 없으면 `[]`다. 저장된 배열을 그대로 내보내지 않는다.
- `model`은 `modelChoices`(`runtime/node/prompts.ts:37-43`)와 같은 판단을 쓴다. `LITELLM_BASE_URL`(끝의 `/` 지움)이나 `LITELLM_MODEL`이 비면 모든 계정에 `null`이고, 아니면 `resolveModel(row, fallback).model`이다.
- 저장 본문의 `models`는 항목마다 따로 앞뒤 공백을 지우고 빈 항목과 중복을 버린 뒤 `isModelName`으로 하나씩 검사한다. 글로 이어 붙여 `parseModelList`에 넣지 않는다(`["auto,strong"]`이 두 이름으로 갈라지지 않고 400이 되게). 비었거나 20개를 넘으면 400이다.
- 저장은 스크립트의 지정 명령(`scripts/set-user-models.mjs:62-66`)과 같은 문장 하나로 한다: 없으면 넣고, 있으면 목록을 바꾸면서 고른 모델이 새 목록에 없으면 지운다. 스크립트 파일은 바꾸지 않는다(C-21).
- 되돌리기는 그 계정의 행을 지운다. 행이 없어도 200이다.
- 경로는 `app/api/admin/models/route.ts` → `@notebook-runtime/admin-models` → `runtime/selected/admin-models.ts`(`export * from "../node/admin-models"`)로 기존 `app/api/*/route.ts` 여덟 경로 가운데 처리기를 그대로 다시 내보내는 일곱 경로와 같은 모양이다(`healthz`만 `GET`을 직접 정의). Sites는 `runtime/sites/admin-models.ts`가 404를 돌려준다(`runtime/sites/prompts.ts`와 같은 꼴).

#### 4. 모델 후보와 LiteLLM을 못 읽을 때 (D32, D34)

- `runtime/assistant-models.ts`에 모델 이름 목록을 돌려주는 함수(`modelNames`, 실패하면 `null`)를 더한다. `modelsEndpoint`와 `listedNames`(`:44-54`)를 그대로 쓰고, `signal: AbortSignal.timeout(10_000)`을 넘기며, 키는 `Authorization: Bearer`로만 보낸다. C-14에 따라 다른 모듈을 가져오지 않는다. 시간 초과 시험은 실제로 기다리지 않고, 가짜 `fetch`가 받은 `signal`을 기록한 뒤 `DOMException("…", "TimeoutError")`를 던지게 한다.
- GET은 후보를 한 번 읽는다. 실패하면 `candidates: null`로 답하고 계정 목록은 그대로 준다. LiteLLM의 오류 문구와 주소는 응답에 넣지 않는다(C-22).
- PUT은 후보로 저장을 막지 않는다(사용자 결정 D32). 저장한 뒤 기존 `modelWarnings`(`:59-72`)를 그대로 불러 그 결과를 `warnings`로 돌려준다. 그래서 목록에 없는 이름마다 경고 하나, 목록을 못 읽으면 "확인하지 못했어요" 경고 하나, `LITELLM_BASE_URL`이 없으면 빈 목록이다. `modelWarnings`는 바꾸지 않는다.
- 화면은 경고를 저장 안내 줄 아래에 그대로 보인다.

#### 5. 저장 규칙과 사용자가 고른 모델 (D33, 사용자 결정 2026-12-10)

- 관리자 저장은 스크립트와 같은 규칙이다. 사용자가 고른 모델이 새 목록에 있으면 그대로 두므로, 관리자가 기본 모델을 바꿔도 그 사용자의 지금 쓰일 모델은 바뀌지 않을 수 있다. 화면은 계정마다 "고른 모델"과 "지금 쓰일 모델"을 함께 보여 이 차이를 드러낸다.

#### 6. 관리 화면 — `app/admin-models.tsx` (REQ-ASSIST-004-007)

- 노트 안 화면 하나다. 계정마다 이메일, 지금 쓰일 모델, 고른 모델(있으면)을 보이고, 체크 목록(그 계정의 이름 먼저, 이어서 남은 후보)과 체크한 것 가운데 기본 모델을 고르는 단추, [저장], 설정이 있을 때만 [기본 모델로 되돌리기](`window.confirm` 뒤)를 둔다. 결과는 그 계정 바로 아래 `role="status"`나 `role="alert"` 줄에 보인다(`app/prompt-settings.tsx:239`와 같은 꼴).
- 후보가 `null`이면 맨 위에 "LiteLLM 모델 목록을 불러오지 못했어요. 지금 정해 둔 모델만 고를 수 있어요." 안내를 보인다.
- 체크 목록 만들기와 저장 본문 만들기(기본 모델을 첫 항목으로)는 `app/admin-models-model.ts`의 순수 함수로 두어 vitest로 시험한다(C-24). 이 파일은 커버리지 범위(`vitest.config.ts:25`의 `app/{note,*-model}.ts`)에 들어간다.
- `app/api-client.ts:7`의 경로 타입에 `"admin/models"`와 `"session"`을 더한다.

### A.3 바뀌는 파일

| 구분 | 파일 | 내용 |
|---|---|---|
| 새 파일 | `runtime/admin-emails.ts`, `runtime/admin-emails.test.ts` | 관리자 판정 순수 함수와 시험 |
| 새 파일 | `runtime/node/admin-models.ts`, `runtime/node/admin-models.db.test.ts` | 관리자 API 처리기 셋과 DB 시험 |
| 새 파일 | `runtime/sites/admin-models.ts`, `runtime/selected/admin-models.ts`, `app/api/admin/models/route.ts` | 404 처리기, 런타임 선택, 경로 |
| 새 파일 | `app/admin-models.tsx`, `app/admin-models-model.ts`, `app/admin-models-model.test.ts` | 관리 화면, 순수 함수와 시험 |
| 고침 | `runtime/node/auth.ts` | `getAdminUser()` |
| 고침 | `runtime/node/session.ts`, `runtime/node/session.db.test.ts` | 세션 확인에 `admin` |
| 고침 | `runtime/node/protection.test.ts` | 관리자 API 경로의 다른 사이트 쓰기 403 |
| 고침 | `runtime/assistant-models.ts`, `runtime/assistant-models.test.ts` | `modelNames`와 시험 |
| 고침 | `app/notebook.tsx`, `app/api-client.ts`, (필요하면) `app/globals.css` | 메뉴, 경로 타입, 화면 모양 |
| 고침 | `deploy/k3s/deployment.yaml`, `.env.example`, `compose.yaml`, `README.md` | 운영·로컬 설정과 한 번 하는 설정 안내 |

바꾸지 않는 파일: `scripts/set-user-models.mjs`, `runtime/node/set-user-models.test.ts`, `runtime/node/prompts.ts`, `runtime/node/assistant.ts`, `runtime/sites/`의 기존 파일, `db/`, `drizzle/`, `drizzle-postgres/`, `package.json`, `package-lock.json`, `compose.dev.yaml`(`compose.yaml`의 환경을 그대로 물려받음).

Tier M으로 둔 이유: 코드 변경은 대략 600~800줄이다. 파일 수는 시험을 빼면 19개로 Tier M 기준(5~15)을 조금 넘지만, 그중 여섯(`selected`, `sites`, 경로, `compose.yaml`, `.env.example`, `deployment.yaml`)은 몇 줄짜리 연결이다.

### A.4 한 번 하는 서버 설정 (README에 옮길 내용)

운영(k3s):

1. 이 기능을 병합하기 전에 Secret에 키 하나만 더한다. 다른 키(`DATABASE_URL`, `LITELLM_*`)는 그대로 남는다.
   ```sh
   kubectl -n problem-notebook patch secret problem-notebook --type merge \
     -p '{"stringData":{"ADMIN_EMAILS":"you@example.com"}}'
   ```
   여럿이면 `"a@example.com,b@example.com"`처럼 쉼표로 잇는다. `--from-env-file`로 Secret을 통째로 다시 만드는 방법은 `.env.k3s`에 빠진 키가 지워질 수 있어 쓰지 않는다.
2. 병합한다. 바뀐 Deployment가 배포되면서 새 Pod가 뜨고, 그 Pod가 시작할 때 `ADMIN_EMAILS`를 읽는다. 따로 할 일은 없다.
3. 그 이메일로 로그인하면 "계정 AI 모델" 메뉴가 보인다. 메뉴가 없으면 `kubectl -n problem-notebook exec deploy/problem-notebook -c notebook -- printenv ADMIN_EMAILS`로 값을 확인한다.
4. 나중에 관리자 이메일을 바꿀 때만 1번처럼 Secret을 고친 뒤 다시 시작한다. 환경 변수는 Pod가 시작할 때만 읽힌다.
   ```sh
   kubectl -n problem-notebook rollout restart deploy/problem-notebook
   ```

로컬(compose): `.env`에 `ADMIN_EMAILS=you@example.com`을 적고 `docker compose up -d`로 컨테이너를 다시 만든다.

`kubectl patch`의 `stringData` 병합은 run 단계에서 README를 쓸 때 시험 클러스터나 `--dry-run=server`로 한 번 확인한다(§B.2 U1).

## §B 알려진 위험과 확인하지 않은 것

### B.1 위험

| ID | 위험 | 대응 |
|---|---|---|
| R1 | 메뉴만 숨기고 API 검사를 빠뜨림 | 처리기 셋 모두 맨 앞에서 `getAdminUser()`. AC-ASSIST-004-002·003·004가 셋을 모두 본다 |
| R2 | `ADMIN_EMAILS` 없을 때 열림(빈 문자열이 빈 이메일과 맞음 등) | 빈 항목을 버리고, 빈 목록이면 거짓. AC-ASSIST-004-001 2번 |
| R3 | 웹 저장과 스크립트 저장의 규칙이 갈라짐 | 같은 SQL 꼴과 `resolveModel`을 쓰고, AC-ASSIST-004-009가 스크립트 보기 명령으로 결과를 대조 |
| R4 | LiteLLM이 느려 화면이 오래 멈춤 | 10초 시간 제한. 실패해도 계정 목록은 보임 |
| R5 | Secret을 통째로 다시 만들다 다른 키가 지워짐 | README는 `kubectl patch`의 `stringData` 병합만 안내 |
| R6 | 세션 확인 응답 모양 변경이 다른 곳을 깨뜨림 | 지금 GET을 부르는 화면이 없음(2026-12-10 `grep`). 기존 시험 기대값만 고침 |

### B.2 확인하지 않은 것

- U1: 운영 클러스터의 kubectl 판에서 `patch secret --type merge`의 `stringData`가 기대대로 병합되는지. run 단계에서 확인한다.
- U2: 로컬에 `yq`와 `kubectl`이 있어 `deploy/ci/check-manifests.sh`를 돌릴 수 있는지. 없으면 CI의 deploy-check 잡으로 본다. 이 스크립트는 환경 변수 항목을 검사하지 않으므로(규칙 목록 `check-manifests.sh:764-790`) 선택 키 하나를 더해도 통과할 것으로 본다.

## §C 시작 전 확인

```bash
git -C <작업 트리> branch --show-current      # feat/SPEC-ASSIST-004-admin-models
git -C <작업 트리> rev-parse --short HEAD
npm ci && npm run typecheck && npm run lint    # 기준선(경고 수 기록)
npm run test:db -- --coverage                  # 기준 커버리지 기록
grep -rn '"/api/session"\|apiRequest<.*>("session"' app   # 세션 GET 호출처 다시 확인
```

## §D 제약 (어기지 말 것)

- spec.md §4의 C-19~C-24, SPEC-ASSIST-003의 C-14·C-16·C-18.
- `git add -A`를 쓰지 않고 경로를 적어 스테이징한다. `--no-verify`를 쓰지 않는다.
- 커밋 메시지는 한국어, Conventional Commits, 끝 줄 `🗿 MoAI`.

## §E 자기 확인 항목

- 인수 기준 12개의 PASS/FAIL 표(명령과 실제 출력, AC-ASSIST-004-012는 수동 확인 결과).
- `npm run lint`, `npm run typecheck`, `npm run test:db -- --coverage`, `npm run build`, `npm run build:node`, `docker build`의 종료 코드와 끝부분 출력.
- `deploy/ci/check-manifests.sh` 출력(또는 CI 결과 링크).

## §F 마일스톤 (바뀔 가능성이 큰 순서)

### M1 — 관리자 판정과 진입점 (Priority High)

`runtime/admin-emails.ts`(+시험), `getAdminUser()`, 세션 확인의 `admin`, `protection.test.ts`의 관리자 경로 사례. AC-ASSIST-004-001, 003의 세션 부분, 005의 1번, 006의 세션 부분.

### M2 — 관리자 API (Priority High)

`modelNames`(+시험), `runtime/node/admin-models.ts`(GET·PUT·DELETE), 경로·선택·Sites 파일, DB 시험. AC-ASSIST-004-002~005, 007~010, 011의 1·2번.

### M3 — 관리 화면 (Priority Medium)

`app/admin-models-model.ts`(+시험), `app/admin-models.tsx`, `app/notebook.tsx` 메뉴, `app/api-client.ts`. AC-ASSIST-004-006의 메뉴 함수, 007의 화면 순수 함수, 012(수동 확인).

### M4 — 운영·로컬 연결과 문서 (Priority Medium)

`deploy/k3s/deployment.yaml`의 `ADMIN_EMAILS`(Secret `problem-notebook`, `optional: true`, `LITELLM_VISION_MODEL` 뒤), `.env.example`, `compose.yaml`의 `ADMIN_EMAILS: "${ADMIN_EMAILS:-}"`, README 절(§A.4). AC-ASSIST-004-011의 3~7번.

## §G 하지 않을 것

- 스크립트를 웹 처리기와 공유하도록 고치기(C-21).
- 화면 부품 시험 도구나 헤드리스 브라우저 확인 스크립트 더하기(C-24).
- 관리자 변경 이력, 검색, 여러 계정 한꺼번에 바꾸기(spec.md §5).

## §H 참고

- SPEC-ASSIST-003 spec.md(규칙 D20~D27), acceptance.md(시험 대역)
- SPEC-DEPLOY-001(배포 매니페스트와 `check-manifests.sh` 규칙)

## §I MX 태그 계획

- `runtime/node/auth.ts` `getAdminUser()`: `@MX:ANCHOR`(부르는 곳: 세션 확인과 관리자 처리기 셋), `@MX:REASON`에 "빠뜨리면 관리자가 아닌 계정이 모든 계정 설정을 바꾼다".
- `runtime/admin-emails.ts`: `@MX:NOTE`(빈 값은 아무도 관리자가 아님).
- `runtime/node/admin-models.ts` 저장 문장: `@MX:WARN`(스크립트 `assign`과 같은 규칙을 지켜야 함).
- 태그 설명은 `code_comments: ko`에 따라 한국어로 쓴다.
