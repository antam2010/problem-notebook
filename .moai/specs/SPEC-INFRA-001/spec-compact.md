# SPEC-INFRA-001 요약 (run 단계용)

> spec.md §3·§5, acceptance.md §2, plan.md §F.6에서 뽑았다. 요구사항 문구와 ID는 spec.md와 같고 근거 줄은 뺐다. 인수 기준은 판정에 필요한 핵심만 남겼으며, 전체 검증 명령은 acceptance.md에 있다. 이 요약과 원문이 다르면 spec.md와 acceptance.md를 따른다.

## 1. 요구사항 (GEARS 16개, 5개 모듈)

### 모듈 1 — lint

- **REQ-INFRA-001** [Ubiquitous] `npm run lint`는 오류 0건, 경고 9건 이하를 보고해야 하고, 경고가 9건을 넘으면 0이 아닌 종료 코드로 끝나야 한다(shall).
- **REQ-INFRA-002** [Ubiquitous] `lint.log`에 기록된 오류 11건은 보고된 위치마다 규칙 이름과 한국어 이유를 적은 `eslint-disable-next-line` 주석으로 처리되어야 한다(shall). 이 규칙은 effect 하나에서 오류를 하나만 보고하므로, `app/notebook.tsx`의 마운트 effect에는 146행 위 한 곳에만 주석을 두어야 한다(shall).
- **REQ-INFRA-003** [Unwanted] lint 정리는 화면과 서버의 실행 동작을 바꾸지 않아야 하고, 규칙 심각도 낮추기, 규칙을 피해 가는 우회 코드(호출을 effect 안 함수로 감싸기, `queueMicrotask`, `href={"/"}` 같은 표기), `runtime/node/assistant.ts`·`runtime/sites/protection.ts`와 여섯 고정 대상이 들어 있는 다섯 파일(`app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`)의 수정을 포함하지 않아야 한다(shall not). 경고는 쓰지 않는 import 삭제, `@typescript-eslint/no-unused-vars`의 나머지 형제 무시·`_` 인자 무시 옵션(`components/ui/**`·`hooks/use-mobile.ts`의 기존 예외는 유지), 그리고 브라우저에서 만든 `blob:`·`data:` 주소를 보여 주는 `<img>` 두 곳의 이유 있는 disable 주석으로만 줄여야 한다(shall).

### 모듈 2 — 테스트 실행 환경, 동작 고정 테스트, 커버리지

- **REQ-INFRA-004** [Ubiquitous] 저장소는 정확한 판으로 고정한 Vitest 5.1.2와 `@vitest/coverage-v8` 5.1.2를 개발 의존성으로 두고, Sites 빌드 설정(`vite.config.ts`)을 불러오지 않는 테스트 설정으로 Node 환경에서 정해진 위치의 테스트 파일만 실행하는 `npm test`를 제공해야 한다(shall). 테스트 산출물 폴더(`coverage/`, `.vitest/`)는 git, lint, Docker 빌드 컨텍스트에서 모두 제외되어야 한다(shall).
- **REQ-INFRA-005** [Where] **Where** `TEST_DATABASE_URL`이 주어지면, 테스트 실행은 그 주소의 PostgreSQL 18에 테스트 전 한 번 PostgreSQL 마이그레이션을 적용하고, DB 테스트 파일마다 다른 owner로 데이터를 나누고, 파일이 끝나면 연결 풀을 닫아야 한다(shall). 테스트 실행은 어떤 경우에도 셸에서 물려받은 `DATABASE_URL`로 연결하지 않아야 한다(shall not).
- **REQ-INFRA-006** [State-driven] **While** 환경 변수 `CI`가 `true`이면, `TEST_DATABASE_URL`이 없을 때 테스트 실행은 그 변수를 밝히며 실패해야 한다(shall). **While** `CI`가 `true`가 아니면, 같은 경우 테스트 실행은 DB 테스트를 건너뛰었다는 경고를 보이고 DB가 필요 없는 테스트는 그대로 실행해야 한다(shall).
- **REQ-INFRA-007** [Ubiquitous] 동작 고정 테스트는 `parseProblemPaste`(`app/note.ts:40-57`), `validAnswers`(`app/note.ts:25-28`), `previewProposal`(`app/assistant-model.ts:60-81`)의 지금 입출력을 모든 분기에 걸쳐 고정해야 한다(shall).
- **REQ-INFRA-008** [Ubiquitous] 동작 고정 테스트는 PostgreSQL 18에서 문제 수정·삭제의 revision 불일치 409 흐름(`runtime/node/notes.ts:90-115`), 시험 출제 번호 오름차순 검사(`runtime/node/study.ts:84-85`), 도우미 일괄 저장(`runtime/assistant-store.ts:60-101`)의 지금 응답 코드·응답 본문·저장 결과를 고정하고, 일괄 저장이 만드는 SQL 문장 목록과 순서는 DB 없이도 고정해야 한다(shall).
- **REQ-INFRA-009** [Event-driven: 원치 않는 상황 감지] **When** 일괄 저장 동작 고정 테스트에서 정상 초안의 저장 문장이 PostgreSQL 18에서 실행되지 못하는 것이 드러나면, run 단계는 그 자리에서 멈추고 실패한 문장, PostgreSQL 오류, 재현 방법을 사용자에게 보고해야 하며(shall), 그 실패를 기대 동작으로 고정하거나 저장 SQL을 고치지 않아야 한다(shall not).
- **REQ-INFRA-010** [Event-driven] **When** 전체 테스트를 커버리지와 함께 실행하면, 테스트 실행은 미리 정한 측정 범위(서버 코드와 화면·서버 공용 입력 모델, 화면·Sites 전용·런타임 선택 파일 제외)의 줄·함수·분기·문장 커버리지를 재고, 그중 하나라도 기준값보다 낮으면 실패해야 한다(shall). 기준값은 동작 고정 테스트를 모두 갖춘 뒤 PostgreSQL 18과 함께 돌린 전체 테스트에서 잰 값을 정수로 내림한 것이다.

### 모듈 3 — CI와 타입 검사

- **REQ-INFRA-011** [Event-driven] **When** `main`에 push되거나, pull request가 열리거나 갱신되거나, 워크플로를 손으로 실행하면, CI는 Node 24에서 의존성 설치(`npm ci`) → lint → 타입 검사 → PostgreSQL 18 서비스 컨테이너와 함께 테스트와 커버리지 → Node 빌드 → Sites 빌드를 이 순서로 실행하고, 한 단계라도 실패하면 실패로 끝나야 한다(shall). 워크플로는 저장소 읽기 권한만 쓰고 비밀값을 쓰지 않으며, Sites 빌드가 복사하는 `.openai/hosting.json`은 git 제외 대상이 아니어야 한다(shall).
- **REQ-INFRA-012** [Event-driven] **When** 같은 작업 트리에서 Sites 빌드(`npm run build`)를 실행한 뒤 타입 검사 명령을 실행하면, 타입 검사는 생성 파일을 손으로 지우지 않아도 통과해야 한다(shall).

### 모듈 4 — Docker 빌드 컨텍스트, PostgreSQL 18, README

- **REQ-INFRA-013** [Ubiquitous] Docker 빌드 컨텍스트는 MoAI·Claude Code 도구 파일, 저장소 관리 파일, 루트 문서·배포·예제·원본 파일, 생성물과 테스트 산출물, 그리고 어느 깊이에 있든 로컬 비밀 파일(`.env*`, `.dev.vars*`, `*.pem`)을 제외하고, `next build`의 타입 검사에 필요한 `.openai/`, `scripts/`, Sites 전용 파일은 남겨야 하며(shall), CI는 이 컨텍스트로 이미지를 빌드하되 레지스트리에 올리지 않는 별도 잡을 두어야 한다(shall).
- **REQ-INFRA-014** [Ubiquitous] 로컬 compose의 `db`, 로컬 테스트 DB, CI 서비스 컨테이너는 모두 `postgres:18-bookworm` 이미지를 써야 하고(shall), 태그 없는 `postgres` 이미지나 다른 메이저 판은 쓰지 않아야 하며(shall not), compose의 이름 있는 볼륨은 `/var/lib/postgresql`에 붙어야 한다(shall).
- **REQ-INFRA-015** [Ubiquitous] README는 (1) 기존 PostgreSQL 17 볼륨을 가진 사용자가 덤프·복원하거나 볼륨을 새로 만드는 방법, 바뀐 마운트 경로, 태그 없는 이미지를 쓰지 말아야 하는 이유, (2) DB 없이 도는 테스트와 테스트 DB와 함께 도는 테스트의 실행 방법, 그리고 테스트 DB 주소에는 지워져도 되는 DB만 넣어야 한다는 경고, (3) Sites 빌드 뒤의 타입 검사 방법을 안내해야 한다(shall).

### 모듈 5 — 후속 기록

- **REQ-INFRA-016** [Ubiquitous] 이 SPEC은 (1) disable 주석으로 남긴 코드 개선 후보 7건(E2, E4, E6, E7, E9, E10, E11)과 선행 조건(로드맵 ② Playwright)을 담은 백로그 카드, (2) 로드맵 ②부터 켜는 "새 코드 커버리지 85% 미만이면 CI 실패" 요구와 그 전제(비교 기준이 될 git 이력, 그 기준을 가져올 수 있는 checkout 깊이), (3) SPEC-ASSIST-001의 run 단계가 이 SPEC의 동작 고정 테스트에 기대며 이 SPEC은 그 모듈을 고치지 않는다는 관계를 기록으로 남겨야 한다(shall).

## 2. 인수 기준 (16개)

증거는 `V=.moai/state/verify/<run-세션>`에 남긴다. 1단계는 AC-INFRA-001~015, 2단계(보류)는 AC-INFRA-016이다.

- **AC-INFRA-001** (REQ-INFRA-001) — Given M2를 마친 작업 트리. When `npm run lint`, `grep -c -- '--max-warnings 9' package.json`, `grep -nE '\.claude/\*\*|\.moai/\*\*' eslint.config.mjs`. Then `exit=0`, 끝 줄 `✖ 9 problems (0 errors, 9 warnings)`, 경고는 exhaustive-deps 5건과 정적 이미지 no-img-element 4건뿐(쓰이지 않는 disable 주석 경고 없음), 첫 `grep` 출력 `1`, 무시 목록에 `.claude/**`·`.moai/**`가 있다.
- **AC-INFRA-002** (REQ-INFRA-002, REQ-INFRA-003) — Given M2를 마친 작업 트리와 기준선. When disable 주석 검색, 화면 파일 6개의 기준선 diff, `sha256sum -c "$V/baseline.sha256"`, `eslint.config.mjs` 검색. Then disable 주석 13줄(오류 11, `<img>` 2)이 모두 `eslint-disable-next-line <규칙> -- <한국어 이유>` 형식이고 마운트 effect에는 하나뿐, diff의 추가 줄은 주석뿐이고 바뀐 코드 줄은 `app/glossary.tsx` 3행 import 하나, 보호 파일 13개 해시가 모두 `OK`, 두 오류 규칙을 언급하는 곳은 기존 예외 한 줄뿐이며 `no-unused-vars` 옵션 객체가 그 예외보다 앞에 있다.
- **AC-INFRA-003** (REQ-INFRA-004) — Given M1을 마친 작업 트리. When `npx vitest --version`, devDependencies 출력, `vitest.config.ts` 검색, `git check-ignore`, ESLint·`.dockerignore` 검색. Then `vitest/5.1.2…`, `5.1.2 5.1.2`(앞에 `^`·`~` 없음), `vite.config` 언급 0, `ignored=0`, 두 설정 파일 모두 `coverage`·`.vitest` 제외, 실행 환경 `node`와 명시한 `include`.
- **AC-INFRA-004** (REQ-INFRA-005) — Given Docker가 있는 로컬, 셸에 가짜 개발 DB 주소. When `DATABASE_URL=postgresql://dev-sentinel.invalid:5432/none npm run test:db`. Then `exit=0`, DB 테스트 파일 3개가 건너뜀 없이 통과, 남은 `pn-test-pg` 컨테이너 0개, 파일마다 새 owner와 `afterAll` 풀 닫기, owner 범위 밖 전체 행 수 단언 없음.
- **AC-INFRA-005** (REQ-INFRA-006) — Given `TEST_DATABASE_URL`이 없는 셸. When (a) `unset CI TEST_DATABASE_URL && DATABASE_URL=postgresql://dev-sentinel.invalid:5432/none npm test` (b) `unset TEST_DATABASE_URL && CI=true npm test`. Then (a) `exit=0`, 건너뛴 DB 테스트 1개 이상, 경고 한 번, 순수 테스트 통과, 셸의 가짜 주소로 연결하지 않음. (b) 0이 아닌 종료 코드와 `TEST_DATABASE_URL`을 밝힌 오류.
- **AC-INFRA-006** (REQ-INFRA-007) — Given 전체 실행의 `coverage/coverage-final.json`. When `app/note.ts` 25~28·40~57행, `app/assistant-model.ts` 60~81행에서 실행 횟수 0인 문장·분기를 뽑는 스크립트(acceptance.md). Then 출력 `uncovered=0`(도달할 수 없는 갈래는 ignore 주석 없이 §E.2에 근거 기록), 테스트 이름이 고정한 경우를 드러낸다.
- **AC-INFRA-007** (REQ-INFRA-008) — Given `npm run test:db`가 띄운 PostgreSQL 18. When 네 테스트 파일 실행. Then a 문제 revision 흐름(200·409·400·401), b 시험 번호 `[2, 1]`·`[1, 1]` → 400과 오름차순 정상 저장, c 일괄 저장 문장 목록·순서·인자·receipt(DB 없음), d 정상 commit의 200·receipt·행 생성·위치 1부터, 그다음 위치 999 시험에 commit → 409, 새 행 없음, receipt 없음.
- **AC-INFRA-008** (REQ-INFRA-009) — Given AC-INFRA-007 d의 정상 경로 테스트. When 정상 초안 commit이 200이 아닌 응답이나 예외로 끝난다. Then 정상 경로가 통과했거나, run이 멈췄고 §E.2에 실패 문장·오류 코드와 메시지·재현 명령이 있으며 기대값이 실패를 정상으로 바꾸지 않았고 `runtime/assistant-store.ts` 해시가 기준선과 같다.
- **AC-INFRA-009** (REQ-INFRA-010) — Given 동작 고정 테스트를 모두 갖춘 작업 트리. When 임계값 없이 측정해 `$V/coverage-baseline.json`을 남기고, 임계값 설정 뒤 `npm run test:db -- --coverage`. Then 네 임계값이 기준값 `pct`의 `Math.floor`와 같고, `coverage.include`가 기본값 k대로 명시돼 있고, 실행이 `exit=0`이다. 보조 확인(합격 조건 아님): 임계값 하나를 1 올리면 실패하는지 보고 되돌린다.
- **AC-INFRA-010** (REQ-INFRA-011) — Given `ci.yml`. When 파일 읽기와 `grep -n`, `git check-ignore -q .openai/hosting.json`. Then 트리거 3종, `permissions`는 `contents: read`뿐이고 `secrets.` 없음, `checkout@v7`·`setup-node@v7`(24, `cache: npm`)·`timeout-minutes`, 줄 끝을 고정한 grep(`npm run build$` 등)으로 뽑은 단계 순서 `npm ci` < lint < typecheck < test:coverage < build:node < build, `postgres:18-bookworm` 서비스와 `pg_isready` 상태 확인·`TEST_DATABASE_URL`, 머리 주석과 잡 이름, `exit=1`.
- **AC-INFRA-011** (REQ-INFRA-011, REQ-INFRA-012) — Given 생성물을 지운 작업 트리. When (1) `npm ci` (2) lint (3) typecheck (4) `test:db -- --coverage` (5) build:node (6) build (7) typecheck. Then 일곱 단계 모두 종료 코드 0, (7)에 TS2305 없음, (6) 전후 수정 시각 기록.
- **AC-INFRA-012** (REQ-INFRA-013) — Given 새 `.dockerignore`. When 이미지 빌드, 빌드 단계 이미지 안의 제외·유지 검사, `.dockerignore`·`ci.yml` 검색. Then 두 빌드 `exit=0`, 검사 출력 0줄, 비밀 파일 패턴 검사(`grep -cxE`) 결과 `3`(`**/.env*`, `**/.dev.vars*`, `**/*.pem`), Docker 잡에 push·레지스트리 로그인 없음, 끝난 뒤 이미지 삭제.
- **AC-INFRA-013** (REQ-INFRA-014) — Given `compose.yaml`, `scripts/test-db.sh`, `ci.yml`. When 이미지 참조 검색, 별도 프로젝트 이름으로 `up -d --wait db` → `show server_version` → `down -v`. Then 참조가 모두 `postgres:18-bookworm`, 볼륨 `postgres_data:/var/lib/postgresql`, `server_version`이 `18.`으로 시작, 검증 볼륨이 남지 않고 실제 볼륨은 그대로.
- **AC-INFRA-014** (REQ-INFRA-015) — Given 고친 README. When 항목 검색과 npm 명령 이름 대조. Then 항목이 모두 있고, README의 npm 명령은 모두 `package.json`에 있으며(`missing:` 줄 없음), 테스트 DB 주소 경고가 있다.
- **AC-INFRA-015** (REQ-INFRA-016) — Given M4를 마친 SPEC 폴더와 백로그. When `moai todo | grep "^t2"`, progress.md·plan.md 검색. Then 카드 `t2`에 7건과 선행 조건(로드맵 ② Playwright), progress.md §E.2에 7건의 위치와 `t2`, plan.md에 85% 요구의 시작 시점·두 전제·SPEC-ASSIST-001 관계·`t2`.
- **AC-INFRA-016** (REQ-INFRA-011) [보류: 2단계] — Given 첫 커밋을 `main`에 push했다. When `gh run list --workflow ci.yml --branch main --limit 1 --json headSha,status,conclusion`, `gh run view <id> --json jobs`. Then `headSha`가 push한 HEAD와 같고 `completed`/`success`이며, 검증 잡과 Docker 잡이 모두 `success`다.

## 3. 파일 변경 목록

| 표시 | 파일 | 내용 | 마일스톤 |
|---|---|---|---|
| [NEW] | `vitest.config.ts` | 독립 테스트 설정, 커버리지 범위와 하한, 별칭 | M1, M4 |
| [NEW] | `test/global-setup.ts` | 주소 확인, CI 실패·로컬 건너뜀, 마이그레이션 자식 프로세스 | M1 |
| [NEW] | `test/setup.ts` | `DATABASE_URL` 덮기, `LITELLM_*` 비우기 | M1 |
| [NEW] | `test/db.ts` | DB 사용 가능 여부, owner, 풀 닫기 | M1 |
| [NEW] | `scripts/test-db.sh` | 임시 `postgres:18-bookworm`, 정리 보장 | M1 |
| [NEW] | `app/note.test.ts` | `parseProblemPaste`, `validAnswers` | M1 |
| [NEW] | `app/assistant-model.test.ts` | `previewProposal` | M1 |
| [NEW] | `runtime/assistant-store.test.ts` | commit 문장 목록(DB 없음) | M1 |
| [NEW] | `runtime/node/notes.db.test.ts` | revision 409 흐름 | M1 |
| [NEW] | `runtime/node/study.db.test.ts` | 출제 번호 오름차순 | M1 |
| [NEW] | `runtime/node/assistant.db.test.ts` | 일괄 저장 통합 | M1 |
| [NEW] | `.github/workflows/ci.yml` | 검증 잡과 Docker 잡 | M3 |
| [MODIFY] | `package.json` | devDependencies 2, scripts 4 추가, lint 플래그 | M1~M3 |
| [MODIFY] | `package-lock.json` | 설치로 생성(손으로 고치지 않음) | M1 |
| [MODIFY] | `eslint.config.mjs` | `no-unused-vars` 옵션 객체(예외 앞), 무시 목록 4개 | M2 |
| [MODIFY] | `.gitignore` | `/.vitest/` | M1 |
| [MODIFY] | `.dockerignore` | 제외 목록 확장 | M3 |
| [MODIFY] | `compose.yaml` | 이미지 태그, 볼륨 경로 | M3 |
| [MODIFY] | `README.md` | PostgreSQL 18 전환, 테스트, 타입 검사 | M3 |
| [MODIFY] | `app/glossary.tsx` | `X` 삭제, 주석 1 | M2 |
| [MODIFY] | `app/input-tools.tsx` | 주석 2 | M2 |
| [MODIFY] | `app/lecture-editor.tsx` | 주석 3 | M2 |
| [MODIFY] | `app/notebook.tsx` | 주석 5 | M2 |
| [MODIFY] | `app/study-panels.tsx` | 주석 1 | M2 |
| [MODIFY] | `app/study-assistant.tsx` | 주석 1 | M2 |
| [EXISTING] | `runtime/node/assistant.ts`, `runtime/sites/protection.ts`, `app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`, `vite.config.ts`, `Dockerfile`, `scripts/migrate-postgres.mjs`, `tsconfig.json`, `next.config.ts`, `.openai/hosting.json` | 바꾸지 않는다(해시로 확인). @MX 태그도 달지 않는다 | — |

## 4. 제외 범위 (Out of Scope)

### Out of Scope — Playwright와 화면 테스트 (로드맵 ②)

- Playwright 도입과 e2e 흐름
- 화면 컴포넌트 테스트(jsdom, Testing Library)

### Out of Scope — 화면 동작 변경과 lint 코드 개선

- E2, E4, E6, E7, E9, E10, E11의 코드 수정(후속 카드 `t2`로 넘김)과 `next/link` 도입
- 남는 경고 9건(exhaustive-deps 5, 정적 이미지 4)의 정리

### Out of Scope — 일괄 저장 SQL 수정

- 멈춤 지점에서 사용자가 승인하기 전까지는 `runtime/assistant-store.ts`를 고치지 않는다

### Out of Scope — Sites 쪽 검증

- `runtime/sites/study.ts:95-96`의 출제 번호 검사 사본(검증하지 않은 채로 남긴다)
- Sites 런타임과 D1 테스트

### Out of Scope — 새 코드 커버리지 85% CI 게이트 (로드맵 ②부터)

- `coverage.changed` 기반 게이트와 checkout 깊이 조정

### Out of Scope — 이미지 배포 (로드맵 ⑥)

- 레지스트리 push, GHCR, Release·Deploy 워크플로
- README의 `git archive HEAD | docker build -` 경로 검증

### Out of Scope — 로그인·세션과 AI 입력 모듈

- 로드맵 ②의 로그인·세션
- SPEC-ASSIST-001 범위인 `runtime/node/assistant.ts`, `app/assistant-model.ts`, `runtime/assistant-store.ts`의 리팩터링

### Out of Scope — 로컬 PostgreSQL 데이터 이전 실행

- 이 PC에는 17 볼륨이 없어 이전 작업이 없다. 다른 PC는 README 안내를 따른다
- `pg_upgrade` 자동화

### Out of Scope — UI 키트와 Sites 코드 삭제

- `components/ui/`와 Sites 전용 코드는 유지한다

### Out of Scope — 브랜치 보호와 필수 상태 검사

- git-strategy가 personal 모드라 `.github/branch-protection.json.gtmpl`은 비활성으로 둔다
