---
id: SPEC-INFRA-001
title: "로드맵 ① 기반 정리 — lint 0건, Vitest 동작 고정 테스트, 두 빌드 CI, .dockerignore, PostgreSQL 18 정렬"
version: "0.1.1"
status: in-progress
created: 2026-11-30
updated: 2026-12-01
author: antam2010
priority: P1
phase: "v0.1.0 target"
module: "eslint.config.mjs, vitest.config.ts, .github/workflows/ci.yml, .dockerignore, compose.yaml"
lifecycle: spec-anchored
tags: "infra, lint, vitest, characterization-test, ci, docker, postgresql-18"
tier: M
---

# SPEC-INFRA-001 — 로드맵 ① 기반 정리

## HISTORY

| 판 | 날짜 | 작성 | 내용 |
|---|---|---|---|
| 0.1.0 | 2026-11-30 | antam2010 (manager-spec 작성) | plan 단계 최초 작성. 결정점 1에서 승인된 Phase 8 계획 초안을 옮겼다. 기본값 o(ESLint 무시 목록에 `.claude/**`·`.moai/**` 추가)를 받아들였고, 초안의 요구사항 8개 묶음을 5개 모듈로 다시 묶었다(요구사항 문구와 ID는 그대로). |
| 0.1.1 | 2026-11-30 | antam2010 (manager-spec 작성) | plan-auditor 1회차 FAIL(0.90, must-pass MP-7) 반영. D1: plan.md 머리글의 미결 표시 문구에서 대괄호 토큰을 뺐다. D2: SPEC-ASSIST-001 인용을 줄 번호 대신 결정·조건·가정 식별자로 바꿨다. D3: AC-INFRA-012가 비밀 파일 패턴 세 개를 모두 센다. D4: AC-INFRA-005 (a)에 가짜 `DATABASE_URL`을 붙였다. D5: AC-INFRA-009의 보조 확인을 합격 조건 밖으로 옮겼다(AC-INFRA-010의 선택 확인도 같은 방식). D6: REQ-INFRA-002·003 끝 문장에 `(shall)`을 붙이고 REQ-INFRA-003에 다섯 파일을 적었다. D7: §1.1에 첫 커밋 전 단계 전환 규칙을 더했다. D8: 멈춤 조건 S4를 새 파일 밖으로 좁혔다. D9: AC-INFRA-010의 단계 grep을 줄 끝 고정 패턴으로 바꿨다. 요구사항·인수 기준 수(각 16개)와 ID는 그대로다. |

> 근거 표기: `path:line`은 저장소 루트 기준이다. "조사 §n"은 `.moai/state/verify/6a973927/research/research_md.md`의 절이고, F1~F16은 plan.md §B.1의 확인 사실, U·가정·기본값은 이 문서 §2의 항목이다. `.moai/state/verify/`는 git 제외 대상이라 이 PC에만 있으므로, 결정의 이유는 §2에 함께 적었다. SPEC-ASSIST-001은 다른 세션이 아직 고치고 있어 줄 번호가 바뀌므로, 그 문서는 줄 번호 대신 결정·조건·가정 식별자로 인용한다.

## 1. 개요

### 1.1 배경

- 저장소는 커밋이 0개이고 원격 `origin`에 브랜치가 없다. 첫 커밋과 `main` push(OI-12 = B)를 앞두고 있으며, Tier M이라 Route A(`main` 직접 push, green CI로 단계 전환)를 따른다.
- 첫 커밋 전이라 plan→run은 plan-auditor PASS와 Implementation Kickoff Approval로만 넘어가고, plan 단계 산출물은 사용자의 첫 커밋에 함께 올라간다. Route A의 push 기반 전환은 첫 push(AC-INFRA-016)부터 적용한다.
- `npm run lint`는 26건(오류 11, 경고 15)을 보고한다(`.moai/state/verify/6a973927/lint.log:153`).
- 자동 테스트와 CI가 없다. 도우미 일괄 저장 SQL(`runtime/assistant-store.ts`)은 PostgreSQL에서 실행된 적이 없다(`.moai/project/tech.md:327`).
- `.dockerignore`는 10줄이라 MoAI·Claude Code 도구 파일과 깊은 위치의 로컬 비밀 파일이 빌드 컨텍스트에 들어간다(`.dockerignore:1-10`).
- 로컬 compose의 `db`는 `postgres:17-bookworm`이고 볼륨은 `/var/lib/postgresql/data`에 붙어 있다(`compose.yaml:20`, `:26`).
- Sites 빌드 뒤에 타입 검사를 돌리면 두 빌드 도구의 생성 타입이 충돌해 TS2305가 4건 난다(`.moai/state/verify/6a973927/typecheck.log:1-4`).

### 1.2 목적

로드맵 ②(로그인·세션, Playwright)와 SPEC-ASSIST-001의 run 단계가 기댈 기반을 만든다.

- lint 오류 0건, 경고 9건 이하. 화면과 서버의 실행 동작은 바꾸지 않는다.
- 운영 코드를 고치기 전에 지금 동작을 고정하는 Vitest 테스트(여섯 대상)와, 그 결과로 정한 커버리지 하한
- 의존성 설치부터 두 빌드(Node, Sites)까지 매번 확인하는 CI
- 로컬 비밀 파일과 도구 파일을 빼는 Docker 빌드 컨텍스트
- 로컬 compose, 로컬 테스트 DB, CI 서비스 컨테이너의 PostgreSQL 18 통일

### 1.3 SPEC-ASSIST-001과의 관계

- SPEC-ASSIST-001(AI 입력 도우미, `phase: "v0.2.0 target"`)의 run 단계는 이 SPEC이 끝난 뒤에 시작한다(SPEC-ASSIST-001 spec.md §2의 결정 D2와 '앞선 조건' 절, plan.md §C C-1).
- 이 SPEC의 동작 고정 테스트 가운데 `previewProposal`(`app/assistant-model.ts`)과 일괄 저장 commit(`runtime/assistant-store.ts`)이 SPEC-ASSIST-001이 고칠 모듈을 보호한다. 이 SPEC은 그 두 모듈과 `runtime/node/assistant.ts`를 고치지 않는다.
- 이 관계는 frontmatter가 아니라 본문에 적는다. frontmatter 스키마(`.claude/rules/moai/development/spec-frontmatter-schema.md` § Optional Fields)의 선택 칸에 `related_specs`가 없고, 이 SPEC은 SPEC-ASSIST-001에 기대지 않으므로 `depends_on`도 쓰지 않는다.
- SPEC-ASSIST-001의 frontmatter에 `depends_on: [SPEC-INFRA-001]`을 더하는 정정은 그 SPEC의 몫이다(SPEC-ASSIST-001 plan.md §C C-7). 이 SPEC은 그 폴더를 고치지 않는다.

### 1.4 인수 단계

- **1단계**: 작업 트리에서 로컬로 확인한다(AC-INFRA-001~015). run 단계의 완료 판정이다.
- **2단계**: 첫 push 뒤 GitHub에서 CI 통과를 확인한다(AC-INFRA-016, 보류). Route A의 run → sync 전환 조건이다.

### 1.5 문서 구성

| 문서 | 내용 |
|---|---|
| `spec.md` | 이 문서. 결정과 전제, 요구사항 16개, 제약, 제외 범위 |
| `plan.md` | 맥락, 알려진 문제와 위험, 사전 점검, 자기 검증, 마일스톤 M1~M4, 파일 변경 목록, 멈춤 조건, MX 태그 계획 |
| `acceptance.md` | 인수 기준 16개, 추적표, 경계 상황, 품질 게이트와 완료 정의 |
| `spec-compact.md` | run 단계용 요약(요구사항, 인수 기준, 파일 목록, 제외 범위) |
| `progress.md` | 단계별 기록(§E.1~§E.4) |

## 2. 결정과 전제 (바뀔 가능성이 큰 것부터)

### 2.1 사용자 결정 (다시 열지 않는다)

| # | 결정 |
|---|---|
| U1 | OI-06: 로컬 compose `db`, 로컬 테스트 DB, CI 서비스 컨테이너를 모두 `postgres:18-bookworm`으로 둔다. compose 볼륨은 `postgres_data:/var/lib/postgresql/data`에서 `postgres_data:/var/lib/postgresql`로 바꾼다(18 이미지는 PGDATA와 VOLUME 위치가 바뀌어 태그만 바꾸면 컨테이너가 시작하자마자 끝난다). 이 PC에는 `problem-notebook_postgres_data` 볼륨이 없어 옮길 데이터가 없다. README는 기존 17 볼륨을 가진 사용자에게 덤프·복원 또는 새로 만들기를 안내한다. 태그 없는 `postgres`(19로 풀림)는 쓰지 않는다. |
| U2 | lint 오류 11건은 모두 `eslint-disable-next-line <rule> -- <한국어 이유>` 주석으로 처리해 동작을 바꾸지 않는다. E5는 `app/notebook.tsx:146` 위에 주석 하나만 둔다(147행 위에 하나 더 달면 쓰이지 않는 disable 주석 경고가 생긴다). 코드 개선 후보(E2, E4, E6, E7, E9, E10, E11)는 구현하지 않고, 로드맵 ② Playwright 뒤의 후속 작업으로 백로그 카드 `t2`에 남긴다. |
| U3 | 커버리지는 하한을 고정하는 방식(래칫)이다. 동작 고정 테스트를 갖춘 뒤 잰 값을 내림해 임계값으로 두고, 그 아래로 떨어지면 CI가 실패한다. `product.md:94`의 "새 코드 커버리지 85% 미만이면 CI 실패"는 로드맵 ②부터 켜는 요구로 돌린다. 커밋이 0개라 비교할 기준이 없고, 새 코드만 재는 방식(`coverage.changed`)은 git 이력과 1보다 큰 checkout `fetch-depth`가 있어야 쓸 수 있다. |
| U4 | Tier M. 요구사항과 인수 기준은 각각 16개 이하, plan-auditor 기준 0.80, frontmatter `tier: M`. |

### 2.2 결정점 1 답변 (2026-11-30)

- 계획 초안을 승인했다("진행").
- 기본값 o를 받아들였다. ESLint `globalIgnores`에 `coverage/**`, `.vitest/**`, `.claude/**`, `.moai/**`를 더한다.
- 나머지 기본값(j~u)과 오케스트레이터 가정(a~i)은 이의 없이 확정됐다. 아래 §2.3·§2.4가 확정본이다.

### 2.3 확정된 전제 (오케스트레이터 가정 a~i)

| # | 전제 | 반영 |
|---|---|---|
| a | Sites 코드와 UI 키트를 모두 유지한다(`tech.md` §11). | §5 제외 범위 |
| b | 경고는 15건에서 9건으로 줄인다. 위험 없는 `no-unused-vars` 4건(`app/glossary.tsx:3`의 `X` 삭제, `ignoreRestSiblings: true`·`argsIgnorePattern: "^_"` 옵션으로 처리하며 `runtime/node/assistant.ts`·`runtime/sites/protection.ts`는 고치지 않음)과, 브라우저에서 만든 주소를 보여 주는 `<img>` 두 곳(`app/input-tools.tsx:161` blob URL, `app/study-assistant.tsx:315` data URL, 이유 있는 disable 주석)을 처리한다. exhaustive-deps 5건과 정적 이미지 4건은 남긴다. CI lint는 `--max-warnings 9`다. `quality.yaml`의 sync `max_warnings: 10`이 ESLint에 적용되는지는 확인하지 못했지만 9는 어느 쪽이든 만족한다. | REQ-INFRA-001·003 |
| c | Sites 빌드 설정(`vite.config.ts`)을 불러오거나 합치지 않는 독립 `vitest.config.ts`, `environment: "node"`, 명시한 `include`, globals 없음, Vitest 5.1.2와 `@vitest/coverage-v8` 5.1.2 정확 고정, jsdom·Testing Library 없음, `.gitignore`에 `.vitest/`. | REQ-INFRA-004 |
| d | 테스트 DB는 로컬에서 테스트 때만 띄우는 임시 `postgres:18-bookworm`(tmpfs `/var/lib/postgresql`), CI에서 `pg_isready` 상태 확인이 붙은 서비스 컨테이너다. `TEST_DATABASE_URL`을 준비 단계에서 `DATABASE_URL`로 복사해 셸의 개발 DB 주소를 쓰지 않는다. 마이그레이션은 테스트 전 한 번 `scripts/migrate-postgres.mjs`를 자식 프로세스로 실행한다. `CI=true`에서 주소가 없으면 실패, 로컬에서는 경고하고 DB 테스트만 건너뛴다(pre-commit `moai gate`가 DB를 요구하지 않게). `runtime/node/auth`의 `getNotebookUser`를 mock해 파일마다 owner를 나누고, 파일이 끝나면 연결 풀을 닫는다. | REQ-INFRA-005·006 |
| e | 일괄 저장 동작 고정 테스트가 SQL 실패를 드러내면 run 단계를 멈추고 사용자에게 보고하며, 수정 범위는 그때 정한다. 고장 난 동작을 몰래 고정하지도, 몰래 고치지도 않는다. | REQ-INFRA-009, 멈춤 조건 S1 |
| f | CI에 별도 `docker build` 잡(빌드만, push 없음)을 두어 `.dockerignore` 검증 공백을 메운다. 단계 순서는 `tech.md` §7대로 `npm ci` → lint → 타입 검사 → 테스트(+ PostgreSQL 서비스) → Node 빌드 → Sites 빌드다. | REQ-INFRA-011·013 |
| g | 워크플로는 Node 24, `install:ci`가 아닌 `npm ci`, 트리거는 push(`main`)·pull_request·workflow_dispatch(Route A라 `main` push가 필수), node24 기반 `actions/checkout@v7`·`actions/setup-node@v7`, `cache: npm`, 두 빌드보다 먼저 타입 검사, `.github/workflows/label-sync.yml` 관례(머리 주석, 최소 권한, 이름 붙은 잡, `timeout-minutes`)를 따른다. Sites 빌드가 복사하는 `.openai/hosting.json`은 커밋한다. | REQ-INFRA-011 |
| h | `.dockerignore`는 조사 §5.3의 제외 목록과 `.gitignore`에 맞추고, `next build` 타입 검사 대상인 `.openai/`, `scripts/`, Sites 전용 파일은 남긴다. 중첩 `.env*`는 `**/` 패턴으로 뺀다. | REQ-INFRA-013 |
| i | `next build`와 vinext가 모두 `.next/types/routes.d.ts`와 `next-env.d.ts`를 쓰는 충돌은 CI 순서와, Next 타입을 먼저 다시 만드는 타입 검사 명령으로 피한다. Sites 빌드 쪽에서 그 파일을 쓴 명령은 run 단계에서 수정 시각을 재서 기록한다. | REQ-INFRA-012 |

### 2.4 확정된 기본값 (j~u)

| # | 기본값 | 이유 |
|---|---|---|
| j | 테스트 파일은 대상 옆 `<이름>.test.ts`, DB가 필요한 테스트는 `<이름>.db.test.ts`, 공용 준비 파일은 `test/`에 둔다. | SPEC-ASSIST-001이 이 SPEC의 위치·이름 규칙과 커버리지 명령을 따르겠다고 적었다(SPEC-ASSIST-001 plan.md §J 가정 A17). 파일 이름만 보고 DB 필요 여부를 알 수 있다. |
| k | 커버리지 측정 범위는 `app/note.ts`, `app/*-model.ts`, `runtime/*.ts`, `runtime/node/**/*.ts`, `db/postgres/**/*.ts`이고, `runtime/sites/**`, `runtime/selected/**`, `**/*.test.ts`는 뺀다. 화면(`.tsx`)은 넣지 않는다. 보고서는 `text`·`json-summary`·`json`, 출력 폴더는 `coverage`로 적는다. | "실행 중 불러온 파일만" 재는 기본 동작은 테스트를 더할 때마다 분모가 흔들려 하한이 불안정하다. 이번 SPEC에는 DOM 테스트가 없어 화면을 넣으면 하한이 의미를 잃는다. HTML 보고서를 빼면 `coverage/`에 JS 파일이 생기지 않고, 출력 폴더를 적어 두면 Vitest 5의 기본 출력 위치 문제가 사라진다. |
| l | 로컬 테스트 DB는 `npm run test:db`(`scripts/test-db.sh`)가 `docker run --rm`으로 127.0.0.1의 빈 포트에 띄우고, 어떤 종료 경로에서도 지운다(EXIT trap). 비밀번호는 임의 값을 쓴다. | Vitest를 호스트 Node에서 돌리므로 컨테이너 안에서 테스트하는 방식이 맞지 않는다. 정리를 보장하기 쉽고 5432 포트 충돌도 피한다. |
| m | 타입 검사 명령은 `npm run typecheck` = `next typegen && tsc --noEmit`이고, CI와 로컬이 같은 명령을 쓴다. | 생성 타입이 없는 새 체크아웃에서 맨 `tsc`가 통과한다는 것은 추론뿐이다. `next typegen` 뒤의 상태는 `next build` 뒤와 같고, 그 상태에서 `tsc`가 exit 0이었던 기록이 있다(`.moai/state/verify/bf7c1846/summary.txt:1-2`). Sites 빌드 뒤에도 Next 타입을 다시 써서 TS2305를 없앤다. |
| n | 경고 상한 `--max-warnings 9`는 `lint` 스크립트에 둔다. CI는 `npm run lint`를 부른다. | CI, 로컬, pre-commit이 같은 값을 쓴다. |
| o | ESLint 무시 목록에 `coverage/**`, `.vitest/**`, `.claude/**`, `.moai/**`를 더한다(결정점 1에서 수락). | 앞의 둘은 테스트 산출물이다. `.moai/state/**`는 git 제외라 로컬에서만 lint되어 로컬과 CI 결과가 갈릴 수 있고, `.claude/` 파일은 MoAI 템플릿 갱신으로 바뀌어 앱과 무관하게 경고 상한을 깰 수 있다. 지금 두 폴더의 지적은 0건이라 개수는 바뀌지 않는다. |
| p | 테스트 파일과 `vitest.config.ts`는 Docker 빌드 컨텍스트에 남긴다. | 빌드 단계는 `NODE_ENV=production` 없이 `npm ci`를 돌려 이미 devDependencies를 설치한다(`Dockerfile:3-5`). 남기면 `next build`의 타입 검사 범위가 CI 타입 검사와 같아지고 제외 패턴도 줄어든다. 실행 이미지(standalone)에는 들어가지 않는다. |
| q | 일괄 저장 통합 테스트는 공개 `POST`(save → commit)를 거치되, 정상 초안의 commit이 200·receipt·저장 행을 돌려주는 정상 경로를 먼저 확인한다. 정상 초안에서 409나 예외가 나오면 멈춤 조건 S1이다. 정상 경로가 통과한 뒤에만 "시험이 꽉 찼을 때 409, 부분 저장 없음"을 고정한다. | 서비스가 모든 commit 실패를 409로 바꾸므로(`runtime/assistant-service.ts:97-104`), 순서를 정하지 않으면 SQL 고장이 정상 409처럼 고정될 수 있다. Node 어댑터를 export하는 다른 안은 운영 코드 변경이다. |
| r | 스냅샷은 별도 `.snap` 파일 없이 테스트 안의 명시적 기대값으로 고정한다(긴 SQL은 inline snapshot 허용). | `CI`가 참이면 Vitest는 스냅샷을 새로 쓰지 않고, 첫 커밋 전이라 커밋된 스냅샷도 없다. 기대값이 테스트 파일에 있으면 검토가 쉽다. `quality.yaml`의 `ddd_settings.behavior_snapshots: true`는 이 기대값으로 충족한다. |
| s | 경로 별칭은 `vitest.config.ts` 최상위 `resolve.alias`로 tsconfig `paths`(`@notebook-runtime/*` → `./runtime/selected/*`, `@/*` → `./*`)를 그대로 옮긴다. | 측정 범위 파일 변환과 SPEC-ASSIST-001의 테스트에서 별칭이 필요해질 수 있다. 의존성 추가도 실험 기능도 없고, `runtime/selected/*`가 Node 런타임을 다시 내보내므로 `next build`와 같은 런타임을 받는다. |
| t | 테스트 준비 코드가 던지는 오류 문구는 영어, 코드 주석과 disable 주석의 이유는 한국어다. | `language.yaml`의 `error_messages: "en"`, `code_comments: "ko"` |
| u | "바꾸지 않았다"는 주장은 run 단계 시작 때 뜬 해시·사본 기준선으로 증명한다. | 커밋이 0개라 `git diff`를 쓸 HEAD가 없다. |

## 3. 요구사항 (GEARS, 16개, 5개 모듈)

요구사항 문구와 ID는 승인된 계획 초안 §4와 같다. 초안의 8개 묶음을 run 단계 요약의 품질 제약(요구사항 모듈 5개 이하)에 맞춰 5개 모듈로 다시 묶었다. 인수 기준과의 연결은 `acceptance.md` §3 추적표에 있다.

| 모듈 | 요구사항 | 초안의 묶음 |
|---|---|---|
| 1. lint | REQ-INFRA-001~003 | 묶음 1 |
| 2. 테스트 실행 환경, 동작 고정 테스트, 커버리지 | REQ-INFRA-004~010 | 묶음 2·3·4 |
| 3. CI와 타입 검사 | REQ-INFRA-011~012 | 묶음 5 |
| 4. Docker 빌드 컨텍스트, PostgreSQL 18, README | REQ-INFRA-013~015 | 묶음 6·7 |
| 5. 후속 기록 | REQ-INFRA-016 | 묶음 8 |

### 모듈 1 — lint

#### REQ-INFRA-001 — lint 결과와 경고 상한 [Ubiquitous]

`npm run lint`는 오류 0건, 경고 9건 이하를 보고해야 하고, 경고가 9건을 넘으면 0이 아닌 종료 코드로 끝나야 한다(shall).

- 근거: `.moai/state/verify/6a973927/lint.log:153`(지금 26건: 오류 11, 경고 15), `.moai/project/tech.md:279`(경고 목표는 이 SPEC이 정함), `.moai/config/sections/quality.yaml:94-95`(lint 오류 0), U2, 가정 b.

#### REQ-INFRA-002 — 오류 11건의 처리 방식 [Ubiquitous]

`lint.log`에 기록된 오류 11건은 보고된 위치마다 규칙 이름과 한국어 이유를 적은 `eslint-disable-next-line` 주석으로 처리되어야 한다(shall). 이 규칙은 effect 하나에서 오류를 하나만 보고하므로, `app/notebook.tsx`의 마운트 effect에는 146행 위 한 곳에만 주석을 두어야 한다(shall).

- 근거: `lint.log:8-23`, `:27-42`, `:46-61`, `:64-80`, `:83-98`, `:101-134`, `:144`; 조사 §2.1(`research_md.md:75-104`), §2.4(`:162-277`), E5(`:221-229`); U2.

#### REQ-INFRA-003 — 동작을 바꾸지 않는 정리 [Unwanted]

lint 정리는 화면과 서버의 실행 동작을 바꾸지 않아야 하고, 규칙 심각도 낮추기, 규칙을 피해 가는 우회 코드(호출을 effect 안 함수로 감싸기, `queueMicrotask`, `href={"/"}` 같은 표기), `runtime/node/assistant.ts`·`runtime/sites/protection.ts`와 여섯 고정 대상이 들어 있는 다섯 파일(`app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`)의 수정을 포함하지 않아야 한다(shall not). 경고는 쓰지 않는 import 삭제, `@typescript-eslint/no-unused-vars`의 나머지 형제 무시·`_` 인자 무시 옵션(`components/ui/**`·`hooks/use-mobile.ts`의 기존 예외는 유지), 그리고 브라우저에서 만든 `blob:`·`data:` 주소를 보여 주는 `<img>` 두 곳의 이유 있는 disable 주석으로만 줄여야 한다(shall).

- 근거: `lint.log:7`, `:43`, `:140`, `:147-151`; `eslint.config.mjs:16-25`; `app/glossary.tsx:3`; `app/input-tools.tsx:161`; `app/study-assistant.tsx:315`; `runtime/node/assistant.ts:38`, `:62`; `runtime/sites/protection.ts:3`; 조사 §2.1 받아들이면 안 되는 수정(`research_md.md:95-104`), §2.5(`:279-307`); 가정 b; F15.

### 모듈 2 — 테스트 실행 환경, 동작 고정 테스트, 커버리지

#### REQ-INFRA-004 — 테스트 실행 환경 [Ubiquitous]

저장소는 정확한 판으로 고정한 Vitest 5.1.2와 `@vitest/coverage-v8` 5.1.2를 개발 의존성으로 두고, Sites 빌드 설정(`vite.config.ts`)을 불러오지 않는 테스트 설정으로 Node 환경에서 정해진 위치의 테스트 파일만 실행하는 `npm test`를 제공해야 한다(shall). 테스트 산출물 폴더(`coverage/`, `.vitest/`)는 git, lint, Docker 빌드 컨텍스트에서 모두 제외되어야 한다(shall).

- 근거: 조사 §3.1~§3.4(`research_md.md:322-405`), §3.9(`:517-522`), G2(`:937-940`); `package.json:8-20`, `:70`; `tsconfig.json:31-34`; `.gitignore:21`; F1~F3, F9; 가정 c.

#### REQ-INFRA-005 — 테스트 DB 연결과 격리 [Where]

**Where** `TEST_DATABASE_URL`이 주어지면, 테스트 실행은 그 주소의 PostgreSQL 18에 테스트 전 한 번 PostgreSQL 마이그레이션을 적용하고, DB 테스트 파일마다 다른 owner로 데이터를 나누고, 파일이 끝나면 연결 풀을 닫아야 한다(shall). 테스트 실행은 어떤 경우에도 셸에서 물려받은 `DATABASE_URL`로 연결하지 않아야 한다(shall not).

- 근거: `db/postgres/index.ts:7-17`; `scripts/migrate-postgres.mjs:5-13`; `runtime/node/auth.ts:14-17`; `README.md:27`; `.env.example:3`; 조사 §3.7~§3.8(`research_md.md:460-515`); 가정 d.

#### REQ-INFRA-006 — 테스트 DB가 없을 때 [State-driven]

**While** 환경 변수 `CI`가 `true`이면, `TEST_DATABASE_URL`이 없을 때 테스트 실행은 그 변수를 밝히며 실패해야 한다(shall). **While** `CI`가 `true`가 아니면, 같은 경우 테스트 실행은 DB 테스트를 건너뛰었다는 경고를 보이고 DB가 필요 없는 테스트는 그대로 실행해야 한다(shall).

- 근거: 조사 G3(`research_md.md:941-944`), §3.8 조용한 skip 위험(`:514`); `.git/hooks/pre-commit:64-65`; F8; 가정 d.

#### REQ-INFRA-007 — 순수 함수 세 개 [Ubiquitous]

동작 고정 테스트는 `parseProblemPaste`(`app/note.ts:40-57`), `validAnswers`(`app/note.ts:25-28`), `previewProposal`(`app/assistant-model.ts:60-81`)의 지금 입출력을 모든 분기에 걸쳐 고정해야 한다(shall).

- 근거: `app/note.ts:25-28`, `:40-57`; `app/assistant-model.ts:60-81`; `tech.md:283`; 조사 §3.6(`research_md.md:429-447`).

#### REQ-INFRA-008 — DB를 쓰는 세 흐름 [Ubiquitous]

동작 고정 테스트는 PostgreSQL 18에서 문제 수정·삭제의 revision 불일치 409 흐름(`runtime/node/notes.ts:90-115`), 시험 출제 번호 오름차순 검사(`runtime/node/study.ts:84-85`), 도우미 일괄 저장(`runtime/assistant-store.ts:60-101`)의 지금 응답 코드·응답 본문·저장 결과를 고정하고, 일괄 저장이 만드는 SQL 문장 목록과 순서는 DB 없이도 고정해야 한다(shall).

- 근거: `runtime/node/notes.ts:90-115`; `runtime/http.ts:15-16`; `runtime/node/study.ts:50-56`, `:83-85`; `runtime/assistant-store.ts:60-101`; `runtime/node/assistant.ts:9-23`, `:71-74`; `runtime/assistant-service.ts:51-105`; `drizzle-postgres/0000_zippy_carnage.sql:15`; `drizzle-postgres/0001_assistant_drafts.sql:4`; 조사 §3.6(`research_md.md:434-458`), C5(`:892-899`); F11, F12, F16.

#### REQ-INFRA-009 — 일괄 저장 SQL이 실패할 때 [Event-driven: 원치 않는 상황 감지]

**When** 일괄 저장 동작 고정 테스트에서 정상 초안의 저장 문장이 PostgreSQL 18에서 실행되지 못하는 것이 드러나면, run 단계는 그 자리에서 멈추고 실패한 문장, PostgreSQL 오류, 재현 방법을 사용자에게 보고해야 하며(shall), 그 실패를 기대 동작으로 고정하거나 저장 SQL을 고치지 않아야 한다(shall not).

- 근거: `tech.md:327`; 조사 §3.6 위험(`research_md.md:456-458`); `runtime/assistant-service.ts:97-104`(F11); 가정 e.

#### REQ-INFRA-010 — 커버리지 하한 [Event-driven]

**When** 전체 테스트를 커버리지와 함께 실행하면, 테스트 실행은 미리 정한 측정 범위(서버 코드와 화면·서버 공용 입력 모델, 화면·Sites 전용·런타임 선택 파일 제외)의 줄·함수·분기·문장 커버리지를 재고, 그중 하나라도 기준값보다 낮으면 실패해야 한다(shall). 기준값은 동작 고정 테스트를 모두 갖춘 뒤 PostgreSQL 18과 함께 돌린 전체 테스트에서 잰 값을 정수로 내림한 것이다.

- 근거: 조사 §3.10(`research_md.md:524-548`); `quality.yaml:16`, `:20-35`; `product.md:94`; U3; 기본값 k.

### 모듈 3 — CI와 타입 검사

#### REQ-INFRA-011 — CI 워크플로 [Event-driven]

**When** `main`에 push되거나, pull request가 열리거나 갱신되거나, 워크플로를 손으로 실행하면, CI는 Node 24에서 의존성 설치(`npm ci`) → lint → 타입 검사 → PostgreSQL 18 서비스 컨테이너와 함께 테스트와 커버리지 → Node 빌드 → Sites 빌드를 이 순서로 실행하고, 한 단계라도 실패하면 실패로 끝나야 한다(shall). 워크플로는 저장소 읽기 권한만 쓰고 비밀값을 쓰지 않으며, Sites 빌드가 복사하는 `.openai/hosting.json`은 git 제외 대상이 아니어야 한다(shall).

- 근거: `tech.md:259`; `.moai/project/interview.md:23`, `:44`; 조사 §4.1~§4.8(`research_md.md:552-678`); `.github/workflows/label-sync.yml:1-43`; F4, F9; 가정 f·g.

#### REQ-INFRA-012 — Sites 빌드 뒤의 타입 검사 [Event-driven]

**When** 같은 작업 트리에서 Sites 빌드(`npm run build`)를 실행한 뒤 타입 검사 명령을 실행하면, 타입 검사는 생성 파일을 손으로 지우지 않아도 통과해야 한다(shall).

- 근거: `.moai/state/verify/6a973927/typecheck.log:1-4`(TS2305 4건); 조사 §4.5(`research_md.md:604-622`), G4(`:945-948`); F5~F8; 가정 i; 기본값 m.

### 모듈 4 — Docker 빌드 컨텍스트, PostgreSQL 18, README

#### REQ-INFRA-013 — Docker 빌드 컨텍스트 [Ubiquitous]

Docker 빌드 컨텍스트는 MoAI·Claude Code 도구 파일, 저장소 관리 파일, 루트 문서·배포·예제·원본 파일, 생성물과 테스트 산출물, 그리고 어느 깊이에 있든 로컬 비밀 파일(`.env*`, `.dev.vars*`, `*.pem`)을 제외하고, `next build`의 타입 검사에 필요한 `.openai/`, `scripts/`, Sites 전용 파일은 남겨야 하며(shall), CI는 이 컨텍스트로 이미지를 빌드하되 레지스트리에 올리지 않는 별도 잡을 두어야 한다(shall).

- 근거: `.dockerignore:1-10`; `Dockerfile:1-7`, `:12-18`; 조사 §4.9(`research_md.md:680-685`), §5(`:687-751`); 가정 f·h; 기본값 p.

#### REQ-INFRA-014 — PostgreSQL 18 정렬 [Ubiquitous]

로컬 compose의 `db`, 로컬 테스트 DB, CI 서비스 컨테이너는 모두 `postgres:18-bookworm` 이미지를 써야 하고(shall), 태그 없는 `postgres` 이미지나 다른 메이저 판은 쓰지 않아야 하며(shall not), compose의 이름 있는 볼륨은 `/var/lib/postgresql`에 붙어야 한다(shall).

- 근거: `compose.yaml:20`, `:25-26`; `interview.md:16`; `product.md:145`(OI-06); 조사 §6(`research_md.md:753-805`), §4.7(`:646`); U1.

#### REQ-INFRA-015 — README 안내 [Ubiquitous]

README는 (1) 기존 PostgreSQL 17 볼륨을 가진 사용자가 덤프·복원하거나 볼륨을 새로 만드는 방법, 바뀐 마운트 경로, 태그 없는 이미지를 쓰지 말아야 하는 이유, (2) DB 없이 도는 테스트와 테스트 DB와 함께 도는 테스트의 실행 방법, 그리고 테스트 DB 주소에는 지워져도 되는 DB만 넣어야 한다는 경고, (3) Sites 빌드 뒤의 타입 검사 방법을 안내해야 한다(shall).

- 근거: `README.md:17-27`; 조사 §6(`research_md.md:761-780`); U1; 기본값 l·m.

### 모듈 5 — 후속 기록

#### REQ-INFRA-016 — 후속 기록 [Ubiquitous]

이 SPEC은 (1) disable 주석으로 남긴 코드 개선 후보 7건(E2, E4, E6, E7, E9, E10, E11)과 선행 조건(로드맵 ② Playwright)을 담은 백로그 카드, (2) 로드맵 ②부터 켜는 "새 코드 커버리지 85% 미만이면 CI 실패" 요구와 그 전제(비교 기준이 될 git 이력, 그 기준을 가져올 수 있는 checkout 깊이), (3) SPEC-ASSIST-001의 run 단계가 이 SPEC의 동작 고정 테스트에 기대며 이 SPEC은 그 모듈을 고치지 않는다는 관계를 기록으로 남겨야 한다(shall).

- 근거: 조사 §2.4(`research_md.md:164-175`); `product.md:94`; 조사 §3.10(`research_md.md:540-541`); SPEC-ASSIST-001 spec.md §2 결정 D2와 '앞선 조건' 절, plan.md §C C-1·C-7과 §J 가정 A17; U2·U3.

## 4. 제약

1. **운영 코드 보호**: 운영 코드에 닿는 변경은 disable 주석 13곳과 `app/glossary.tsx` 3행 import 한 줄뿐이다. 보호 파일 13개(plan.md §F.6의 [EXISTING] 줄)는 내용을 바꾸지 않고, run·sync 어느 단계에서도 @MX 태그를 달지 않는다. 변경 목록 밖의 파일도 바꾸지 않는다.
2. **DDD 순서**: `quality.yaml`의 `development_mode`는 `ddd`다. 동작 고정 테스트(M1)가 운영 코드에 닿는 변경(M2)보다 먼저다.
3. **판 고정**: Vitest와 `@vitest/coverage-v8`은 5.1.2로 정확히 고정한다(`^`·`~` 없음). jsdom과 Testing Library는 들이지 않는다. CI의 Node는 24다.
4. **DB 이미지**: PostgreSQL 이미지는 `postgres:18-bookworm` 하나만 쓴다.
5. **비밀값**: CI는 `contents: read` 권한만 쓰고 비밀값을 쓰지 않는다. 서비스 컨테이너 비밀번호는 일회용 값이다. 테스트는 셸에서 물려받은 `DATABASE_URL`로 연결하지 않는다.
6. **언어**: 코드 주석과 disable 주석 이유는 한국어, 테스트 준비 코드의 오류 문구는 영어, 첫 커밋 메시지는 한국어다(`.moai/config/sections/language.yaml`).
7. **git**: 커밋이 0개라 run 단계는 마일스톤마다 커밋하지 않는다. 첫 커밋은 1단계 인수를 마친 뒤 사용자가 만든다. 기본 체크아웃에서 브랜치를 바꾸지 않고, 스테이징은 경로를 지정한다.
8. **증거**: run 단계의 모든 출력은 `.moai/state/verify/<run-세션>`에 남기고, 그 경로를 progress.md §E.2에 적는다.
9. **규모**: Tier M. 요구사항과 인수 기준은 각각 16개다. 손으로 고치는 파일 24개는 Tier M 지침(5~15개)을 넘지만, 수정 파일 가운데 6개는 주석 1~5줄짜리이고 사용자 결정 U4에 따라 Tier M으로 진행한다.
10. **다른 SPEC**: `.moai/specs/SPEC-ASSIST-001/`은 이 SPEC의 어느 단계에서도 고치지 않는다.

## 5. 제외 범위 (Out of Scope)

### Out of Scope — Playwright와 화면 테스트 (로드맵 ②)

- Playwright 도입과 e2e 흐름
- 화면 컴포넌트 테스트(jsdom, Testing Library)

### Out of Scope — 화면 동작 변경과 lint 코드 개선

- E2, E4, E6, E7, E9, E10, E11의 코드 수정(후속 카드로 넘김)과 `next/link` 도입
- 남는 경고 9건(exhaustive-deps 5, 정적 이미지 4)의 정리

### Out of Scope — 일괄 저장 SQL 수정

- 멈춤 지점에서 사용자가 승인하기 전까지는 `runtime/assistant-store.ts`를 고치지 않는다

### Out of Scope — Sites 쪽 검증

- `runtime/sites/study.ts:95-96`의 출제 번호 검사 사본(Node에서 도는 Vitest가 `cloudflare:workers` 때문에 불러오지 못함. 검증하지 않은 채로 남긴다)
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

- `components/ui/`와 Sites 전용 코드는 유지한다(`tech.md` §11 규칙 11)

### Out of Scope — 브랜치 보호와 필수 상태 검사

- git-strategy가 personal 모드라 `.github/branch-protection.json.gtmpl`은 비활성으로 둔다
