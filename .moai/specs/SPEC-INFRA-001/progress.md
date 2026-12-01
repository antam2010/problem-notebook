# SPEC-INFRA-001 진행 기록

> 첫 절은 manager-spec(plan 단계)이 채운다. run 단계 증거와 신호는 manager-develop이, sync 단계 신호는 manager-docs가 채운다.

## §E.1 Plan-phase Audit-Ready Signal

### 계획 단계 기준선

| 항목 | 관찰값 | 명령과 근거 |
|---|---|---|
| lint 합계 | 26건(오류 11, 경고 15) | `grep -n "problems" .moai/state/verify/6a973927/lint.log` → `153:✖ 26 problems (11 errors, 15 warnings)` |
| lint 규칙별 | 오류: `react-hooks/set-state-in-effect` 7, `@next/next/no-html-link-for-pages` 4. 경고: `@next/next/no-img-element` 6, `react-hooks/exhaustive-deps` 5, `@typescript-eslint/no-unused-vars` 4 | `grep -c "react-hooks/set-state-in-effect" lint.log` → `7`, 나머지는 같은 파일의 규칙 이름별 집계 |
| 타입 검사(Sites 빌드 뒤 상태) | TS2305 4건. 모두 `.next/types/validator.ts(5,…)`에서 `./routes.js`에 `AppRoutes`·`LayoutRoutes`·`ParamMap`·`AppRouteHandlerRoutes`가 없다는 오류 | `.moai/state/verify/6a973927/typecheck.log:1-4` |
| 타입 검사(Node 빌드 뒤) | `build-node exit=0` 다음 `typecheck exit=0` | `.moai/state/verify/bf7c1846/summary.txt:1-2` |
| 기준선에서 뺀 기록 | `typecheck-no-next.log`는 0바이트이고 만든 명령 기록이 없어 쓰지 않는다 | `ls -la .moai/state/verify/6a973927/` |
| 기존 disable 주석 | AC-INFRA-002 검색 범위에서 0줄 | `grep -rn "eslint-disable" app features runtime lib hooks db worker scripts proxy.ts \| wc -l` → `0` |
| 백로그 | t1(AI 입력 모듈 설계), t2(이 SPEC 후속, queued) | `moai todo` |

### 사용자 결정

- **U1**: 로컬 compose `db`, 로컬 테스트 DB, CI 서비스 컨테이너를 모두 `postgres:18-bookworm`으로 둔다. compose 볼륨은 `/var/lib/postgresql`에 붙인다. 이 PC에는 옮길 17 볼륨이 없고, README가 다른 PC의 덤프·복원 또는 새로 만들기를 안내한다. 태그 없는 `postgres`는 쓰지 않는다.
- **U2**: lint 오류 11건은 모두 이유를 적은 disable 주석으로 처리한다. E5는 146행 한 곳에만 둔다. 코드 개선 후보 7건은 후속 카드 `t2`로 넘긴다.
- **U3**: 커버리지는 측정 기준값을 내림한 래칫 하한이다. "새 코드 커버리지 85% 미만이면 CI 실패"는 로드맵 ②부터 켠다.
- **U4**: Tier M. 요구사항과 인수 기준은 각각 16개 이하, plan-auditor 기준 0.80.

### 결정점 1 답변 (2026-11-30)

- 계획 초안을 승인했다("진행").
- 기본값 o를 받아들였다. ESLint `globalIgnores`에 `coverage/**`, `.vitest/**`, `.claude/**`, `.moai/**`를 더한다.
- 나머지 기본값 j~u와 오케스트레이터 가정 a~i는 이의 없이 확정됐다.

### plan 단계 산출물

- `spec.md`, `plan.md`, `acceptance.md`, `spec-compact.md`, `progress.md`(Tier M)
- SPEC ID 검사: `[[ "SPEC-INFRA-001" =~ ^SPEC(-[A-Z][A-Z0-9]*)+-[0-9]{3}$ ]]` → `PASS`. `.moai/specs/SPEC-INFRA-*`는 없었다(중복 없음).
- frontmatter: 필수 12칸(정해진 순서) + `tier: M` 검사 통과. snake_case 별칭 없음, `phase`는 단계 이름이 아닌 출시 목표(`"v0.1.0 target"`).
- plan-auditor 1회차: FAIL(점수 0.90, must-pass MP-7). 결함 D1~D9를 spec.md 0.1.1 개정에서 고쳤다(보고서 `.moai/reports/plan-audit/SPEC-INFRA-001-review-1.md`, git 제외).
- plan-auditor 2회차: PASS(점수 0.96). D1~D9가 모두 해결됐고 회귀는 없다(보고서 `.moai/reports/plan-audit/SPEC-INFRA-001-review-2.md`, git 제외). 계획 보고서는 `.moai/reports/plan-html/SPEC-INFRA-001-plan.html`이다.
- SPEC 품질 게이트(Phase 15): 통과. `acceptance.md` 추적표 16행, `plan.md` §I mx_plan, `moai spec lint` 지적 없음(`.moai/state/verify/6a973927/phase11-pass-check.log`).
- Implementation Kickoff Approval: 아직 받지 않았다. 사용자는 run을 새 세션에서 시작하기로 정했고(2026-11-30), 그 세션이 코드를 바꾸기 전에 승인을 받는다.

### 2회차 선택 관찰 (고치지 않고 기록만 함, 사용자 결정 2026-11-30)

- N1: AC-INFRA-012의 `grep -cxE` 검사는 같은 패턴이 두 줄 있고 다른 하나가 빠져도 `3`을 센다. run 단계는 `.dockerignore`에 세 패턴을 한 줄씩 정확히 쓴다.
- N2: AC-INFRA-011의 "합격 조건 아님" 표시가 Then 안에 있어 §1 표기 규칙과 위치가 다르다(표기 문제).
- N3: AC-INFRA-002의 disable 주석 검색 범위에서 새 파일 4개(`test/`의 세 파일, `vitest.config.ts`)가 빠져 있다. run 단계는 새 파일에 disable 주석을 달지 않고, sync 단계의 독립 검토가 이를 확인한다.
- 세 관찰 모두 `acceptance.md`를 바꾸지 않았으므로 plan 감사 캐시는 그대로 유효하다.

### audit-ready 신호

- plan_complete_at: 2026-11-30T23:02:51+09:00
- plan_status: audit-ready

## §E.2 Run-phase Evidence

### M1

- 범위: 사전 점검(plan.md §C C-2~C-5), 기준선(§E.1), 마일스톤 M1. 작업 위치는 기본 체크아웃(`main`, 커밋 0개)이고, `manager-develop` 대신 같은 지시문을 받은 일반 에이전트가 실행했다(§F 실행 주체 조정). 1차 실행이 중간에 끊겨 2026-12-01 08:44+09:00에 이어서 마쳤다. 증거 폴더는 `.moai/state/verify/d05795c5`(아래 `$V`)다.
- 단계 전환: `spec.md` frontmatter의 `status`를 `in-progress`, `updated`를 `2026-12-01`로 바꿨다. 다른 칸과 본문은 그대로다.
- git 쓰기 명령은 쓰지 않았다. 끝난 뒤 `git rev-list --all --count` → `0`, `git branch --show-current` → `main`.

#### 사전 점검과 기준선

| 항목 | 관찰값 | 증거 |
|---|---|---|
| C-2 도구 | Node v24.22.2, npm 11.19.1, Docker 29.9.1, Compose v5.6.0 | `$V/tools.txt` |
| C-3 lint | `npm run lint` → `✖ 49 problems (22 errors, 27 warnings)`. 늘어난 23건은 모두 C-4에서 뜬 화면 파일 사본(`$V/baseline/app/*.tsx`)이다. M2의 기본값 o(`.moai/**` 무시)가 들어가기 전까지 ESLint가 그 사본을 검사한다. 사본을 빼고 돌리면 `✖ 26 problems (11 errors, 15 warnings)`이고 지적 줄이 계획 단계 `lint.log`와 한 줄도 다르지 않다 | `$V/baseline-lint.log`, `$V/baseline-lint-excl-copies.log` |
| C-3 타입 검사 | `npx tsc --noEmit` exit 1, TS2305 4건(`.next/types/validator.ts`, Sites 빌드가 마지막으로 쓴 생성 타입 상태). TypeScript의 `**`는 점으로 시작하는 폴더를 건너뛰므로 사본은 검사 대상이 아니다 | `$V/baseline-tsc.log` |
| C-4 해시·사본 | 보호 파일 13개 sha256, 화면 파일 6개 사본, 전체 파일 204개 해시 | `$V/baseline.sha256`, `$V/baseline/app/`, `$V/baseline-all.sha256` |
| C-5 생성 타입 시각 | `.next/types/routes.d.ts`·`next-env.d.ts` 2026-11-30 17:35:52, `validator.ts` 15:20:31 | `$V/baseline-gen-mtimes.txt` |

#### 인수 기준 판정 (M1 몫)

| AC | 판정 | 증거와 관찰값 |
|---|---|---|
| AC-INFRA-003 | 통과(M1 몫), ESLint·`.dockerignore` 하위 확인은 M2·M3 대기 | `npx vitest --version` → `vitest/5.1.2 linux-x64 node-v24.22.2`. devDependencies → `5.1.2 5.1.2`. `grep -c "vite.config" vitest.config.ts` → `0`. `ignored=0`. `environment: "node"`(17행), `include` 명시(18행). `grep -n "coverage\|\.vitest" eslint.config.mjs .dockerignore` → 일치 없음(exit 1): M2의 무시 목록, M3의 `.dockerignore` 몫이다 |
| AC-INFRA-004 | 통과 | `DATABASE_URL=postgresql://dev-sentinel.invalid:5432/none npm run test:db` → `exit=0`, `Test Files 6 passed (6)`, `Tests 51 passed (51)`(건너뜀 0). 남은 `pn-test-pg` 컨테이너 `0`. `afterAll`이 DB 테스트 파일 3개 모두에 있다. 세 파일 모두 `newOwner()`로 owner를 새로 만들고, 행 수는 owner 범위로만 센다(코드 읽기로 확인) — `$V/test-db.log`, 이름별 결과 `$V/test-db-verbose.log` |
| AC-INFRA-005 (a) | 통과 | `exit=0`, `Test Files 3 passed \| 3 skipped (6)`, `Tests 35 passed \| 16 skipped (51)`, 경고 1회(`TEST_DATABASE_URL is not set: skipping the database tests …`). 셸의 가짜 주소로 연결하지 않았다 — `$V/test-nodb.log` |
| AC-INFRA-005 (b) | 통과 | `exit=1`, `Error: TEST_DATABASE_URL is required when CI=true: …` — `$V/test-ci-nodb.log` |
| AC-INFRA-006 | 참고 실행(판정은 M4) | acceptance.md 스크립트 → `uncovered=0`(범위 안 문장 41개, 분기 갈래 46개 모두 실행) — `$V/uncovered-m1.txt`, `$V/uncovered-m1-counts.txt` |
| AC-INFRA-007 | 통과 | a 문제 revision 흐름 8건, b 출제 번호 5건, c 일괄 저장 문장 목록 5건(DB 없음), d 일괄 저장 3건(정상 새 시험 commit, 빈자리 있는 기존 시험 commit, 위치 999 → 409·행 변화 없음·receipt 없음)이 이름 붙은 테스트로 모두 통과 — `$V/test-db-verbose.log` |
| AC-INFRA-008 | 통과(멈춤 조건 없음) | 정상 초안 commit이 PostgreSQL 18에서 200·receipt·행 생성으로 통과했다. 그 뒤에만 409 가드를 고정했고, 409 테스트는 기존 시험 commit 통과 여부를 먼저 단언한다. `runtime/assistant-store.ts` 해시 `OK` |

- 멈춤 조건: S1·S2·S3 모두 일어나지 않았다. S3 근거: `vite.config.ts`를 고치지 않고 독립 `vitest.config.ts`로 Vitest 5.1.2가 돌았다.
- 커버리지(참고, 임계값 없음): `npm run test:db -- --coverage` → lines 59.82%(274/458), functions 59.43%(63/106), branches 41.07%(184/448), statements 55.06%(310/563). 측정 파일 20개가 기본값 k와 같다 — `$V/coverage-m1.log`, `$V/coverage-m1-summary.json`
- 보존: `sha256sum -c "$V/baseline.sha256"` 13개 모두 `OK`(`$V/m1-protected-check.txt`). 전체 해시 비교에서 바뀐 파일은 `.gitignore`, `package-lock.json`, `package.json`뿐이고, 새 파일 11개는 모두 plan.md §F.6의 M1 [NEW] 줄이다(`$V/m1-all-check.txt`, `$V/m1-new-files.txt`).
- lint(M1 뒤): 새 파일 10개 `npx eslint` 지적 0건(`$V/lint-m1-new.log`). `npm run lint` 49건(기준선과 같음), `.moai/**`를 빼면 26건이고 지적 줄이 기준선과 같다(`$V/lint-m1-raw.log`, `$V/lint-m1-excl-moai.log`).
- 타입 검사(M1 뒤): 진단이 기준선과 같다(TS2305 4건뿐). 첫 실행은 exit 2였는데, `incremental` 설정 때문에 `tsconfig.tsbuildinfo`를 다시 쓴 실행이라 그렇다. 바뀐 것 없이 다시 돌리면 exit 1이다(`$V/tsc-m1.log`, `$V/tsc-m1-rerun.log`).

#### 관찰 사항

- **[사용자 결정 필요] 일괄 저장이 `notes.blank_answers`를 jsonb 문자열로 저장하는 경우가 있다.** 같은 프로세스에서 `getDb()`가 아직 불리지 않았으면, commit의 `CAST(? AS jsonb)` 인자가 postgres.js 기본 jsonb 직렬화기(`JSON.stringify`, `node_modules/postgres/src/types.js:205-206`)를 거쳐 한 번 더 문자열로 감싸진다. `getDb()`가 먼저 불리면 drizzle이 공유 클라이언트의 jsonb 직렬화기를 그대로 넘기는 함수로 바꾸므로(`node_modules/drizzle-orm/postgres-js/driver.js:21-22`) 배열로 저장된다. 도우미 핸들러는 `getConnection()`만 쓴다. PostgreSQL 18에서 공개 POST(save → commit)로 확인한 결과는 다음과 같다(`$V/probe-jsonb.log`, 재현 방법 `$V/probe/README.txt`).
  - `getDb()` 전 commit: `jsonb_typeof` = `string`, 저장값 `"[\"미토콘드리아\"]"`, `"[]"`
  - `getDb()` 뒤 commit: `jsonb_typeof` = `array`, 저장값 `["미토콘드리아"]`, `[]`
  - drizzle로 다시 읽으면(notes GET) 두 경우 모두 배열이 돌아온다. drizzle의 jsonb 읽기가 문자열을 `JSON.parse`하기 때문이라 Node 화면 경로에서는 드러나지 않는다. 직접 SQL로 읽는 쪽에서는 모양이 다르다.
  - commit 자체는 성공(200·receipt·행 생성)하므로 S1이 아니다. 기대값으로 고정하지 않았고 고치지도 않았다. `runtime/node/assistant.db.test.ts`는 이 칸의 모양을 단언하지 않으며, 그 이유를 주석으로 남겼다. 관련 파일(`runtime/node/assistant.ts`, `runtime/assistant-store.ts`)은 보호 파일이며 SPEC-ASSIST-001 범위다.
- 위치 999 가드의 실제 오류: `PostgresError` 23502 `null value in column "position" of relation "exam_questions" violates not-null constraint`(`$V/probe-jsonb.log`). 409 테스트가 SQL 고장이 아니라 위치 가드를 고정한다는 근거다.
- **Vitest 5.1.2는 glob 문자가 없는 `coverage.include` 항목을 폴더로 바꾼다**(`node_modules/vitest/dist/chunks/index.6pLw0FLK.js:9112-9116`, `app/note.ts` → `app/note.ts/**`). 기본값 k의 `app/note.ts`를 글자 그대로 적으면 그 파일이 측정에서 조용히 빠진다. 그래서 `app/note.ts`와 `app/*-model.ts`를 같은 범위의 `app/{note,*-model}.ts` 하나로 적었다. 측정 파일 목록에 `app/note.ts`가 들어간 것을 `coverage-final.json`으로 확인했다.
- Vitest 5의 기본 리포터는 통과한 테스트의 콘솔 출력을 숨긴다(`silent: "passed-only"`, `cli-api.9v9AxcPO.js:10717`). 로그를 보려면 `--silent=false`를 쓴다.
- Vitest의 테스트 이름 `$변수` 치환은 뒤에 붙은 한글까지 변수 이름으로 읽는다(`$questionNumbers이면` → `undefined`). 고정 길이인 `%j`로 바꿨다.
- 이 저장소의 타입 설정(DOM + `@cloudflare/workers-types`)에서 `Response.json()`은 `unknown`을 돌려준다. DB 테스트는 형을 지정한 작은 도우미로 본문을 읽는다.
- `npm install -D -E`는 vitest·`@vitest/coverage-v8`를 더하면서, 이미 올라가 있던 간접 의존성 7개를 semver 범위 안에서 올렸다(`@babel/parser`·`@babel/types`·`@babel/helper-string-parser` 7.29.15, `@babel/helper-validator-identifier` 7.29.7, `@jridgewell/sourcemap-codec` 1.6.0, `tinyglobby` 0.2.17, `es-module-lexer` 2.3.2). 두 빌드는 M1에서 다시 돌리지 않았고 M4의 AC-INFRA-011이 확인한다 — `$V/npm-install.log`, `$V/npm-install-diff.txt`
- C5: `next/server`는 Vitest Node 환경에서 그대로 불러와져 `after`를 대신할 필요가 없었다. `./auth`만 각 DB 테스트 파일 최상위에서 mock했다.
- R9: 닿지 않는 주소(`127.0.0.1:1`)를 주면 globalSetup이 10번 재시도한 뒤 6초 만에 실패하고, 주소는 비밀번호를 가려서 밝힌다(`postgresql://probe:***@127.0.0.1:1/none`, 비밀번호 노출 0건) — `$V/test-unreachable.log`. R13: 연결 수 초과는 관찰되지 않아 `maxWorkers`는 손대지 않았다.
- `postgres:18-bookworm` 이미지를 처음 받아 왔다. 컨테이너와 볼륨은 남지 않았고, 실제 `problem-notebook_postgres_data` 볼륨은 이 PC에 없으며 건드리지 않았다.
- 확인하지 못한 것: Docker가 없을 때 `npm run test:db`가 이유를 밝히고 실패하는 경로(코드에는 있으나 실행하지 않음), CI에서의 실행(첫 push 전이라 불가, R8), 간접 의존성 갱신 뒤의 두 빌드(M4).

#### MX 태그 보고 — M1

- 추가(4): `test/setup.ts` `@MX:WARN`+`@MX:REASON`(전역 `DATABASE_URL` 덮기), `test/db.ts` `@MX:ANCHOR`+`@MX:REASON`(불러오는 파일 3개라 ANCHOR), `test/global-setup.ts` `@MX:NOTE`(CI 실패·로컬 건너뜀 정책, 자식 프로세스 환경 전달), `runtime/node/assistant.db.test.ts` `@MX:NOTE`(정상 경로 먼저, 409 가드 나중). 모두 `[AUTO]` 접두사, 한국어 설명, `@MX:SPEC: SPEC-INFRA-001`.
- 미룸(1): `vitest.config.ts`의 임계값 `@MX:NOTE`는 M4에서 단다. `scripts/test-db.sh`의 정리 trap에는 MX 태그 대신 한국어 주석을 달았다.
- 제거·갱신: 0. 보호 파일 13개와 §I.3 후보 파일에는 태그를 달지 않았다.

### M2

- 범위: 마일스톤 M2(lint 정리). 작업 위치는 기본 체크아웃(`main`, 커밋 0개)이고, manager-develop 역할 지시를 받은 일반 에이전트가 실행했다(§F 실행 주체 조정). 앞선 M2 위임은 사전 점검 직후 끊겼으므로(§G) 사전 점검부터 다시 했다. 증거 폴더는 `$V`(`.moai/state/verify/d05795c5`)다.
- 바꾼 파일: 화면 파일 6개(disable 주석 13줄, `app/glossary.tsx` 3행 import에서 `X` 삭제), `eslint.config.mjs`(무시 목록 4개, `no-unused-vars` 옵션 객체와 한국어 주석 2줄), `package.json`(`lint` 스크립트 끝에 `--max-warnings 9`). 그 밖의 파일은 건드리지 않았다.
- git 쓰기 명령은 쓰지 않았다. 끝난 뒤 `git rev-list --all --count` → `0`, `git branch --show-current` → `main`.

#### 사전 점검

| 항목 | 관찰값 | 증거 |
|---|---|---|
| 기준선 사본 | `$V/baseline/app/`에 6개. 편집 전 화면 파일 6개와 `cmp` 결과가 모두 같다 | `ls "$V/baseline/app/"` |
| 보호 파일 | 13/13 `OK` | `sha256sum -c "$V/baseline.sha256"` |
| lint 시작 상태 | `npx eslint . --ignore-pattern '.moai/**'` → `exit=1`, `✖ 26 problems (11 errors, 15 warnings)`. `$V/baseline-lint-excl-copies.log`와 `diff` 차이 없음 | `$V/m2-pre-lint.log` |

#### disable 주석 13곳

"lint.log"는 계획 단계의 지적 위치이고, "주석"과 "대상"은 수정 뒤 줄 번호다.

| # | 파일 | lint.log | 주석 | 대상 줄 | 규칙 | 형식 |
|---|---|---|---|---|---|---|
| E1 | `app/glossary.tsx` | 34 | 34 | 35 `void refresh();` | `set-state-in-effect` | `//` |
| E2 | `app/input-tools.tsx` | 42 | 42 | 43 `setImageUrl(url);` | `set-state-in-effect` | `//` |
| E3 | `app/lecture-editor.tsx` | 108 | 108 | 109 `void load();` | `set-state-in-effect` | `//` |
| E4 | `app/lecture-editor.tsx` | 150 | 151 | 152 `setFocusId("");` | `set-state-in-effect` | `//` |
| E5 | `app/notebook.tsx` | 146 | 146 | 147 `void refresh();` | `set-state-in-effect` | `//` |
| E6 | `app/notebook.tsx` | 173 | 174 | 175 `setNoteFocus(null);` | `set-state-in-effect` | `//` |
| E7 | `app/notebook.tsx` | 211 | 213 | 214 `setFocusNewNote(false);` | `set-state-in-effect` | `//` |
| E8 | `app/lecture-editor.tsx` | 232 | 234 | 235 `<a className="lecture-back" href="/#courses">` | `no-html-link-for-pages` | `{/* */}` |
| E9 | `app/notebook.tsx` | 402 | 405 | 406 `<a … className="brand" href="/" onClick={goHome}>` | `no-html-link-for-pages` | `{/* */}` |
| E10 | `app/notebook.tsx` | 409 | 413 | 414 `<a … className="topbar-title" href="/" onClick={goHome}>` | `no-html-link-for-pages` | `{/* */}` |
| E11 | `app/study-panels.tsx` | 160 | 160 | 161 `: <a className="primary" href="/lecture/new">`(삼항 안) | `no-html-link-for-pages` | `//` |
| W1 | `app/input-tools.tsx` | 161 | 162 | 163 `<img src={imageUrl} …>`(blob: 미리보기) | `no-img-element` | `{/* */}` |
| W2 | `app/study-assistant.tsx` | 315 | 315 | 316 `<img src={draft.image} …>`(data: 주소) | `no-img-element` | `{/* */}` |

- E5: 마운트 effect(136~166행) 안의 `set-state-in-effect` 주석은 146행 하나뿐이고, `void refreshStudy();`(148행) 위에는 없다.
- 이유 문구는 plan.md M2 표의 "이유 요지"를 한 줄로 옮겼다. E10은 표에 "E9와 같다"로만 적혀 있어, 코드만 읽어도 뜻이 통하도록 E9의 문구를 그대로 썼다. E5 요지의 "(147행에는 달지 않음)"은 배치 지시라 주석에 넣지 않았다.
- 후속 카드 `t2`의 7건은 위 표의 E2·E4·E6·E7·E9·E10·E11 줄이다. AC-INFRA-015 기록은 M4에서 한다.

#### 인수 기준 판정 (M2 몫)

| AC | 판정 | 증거와 관찰값 |
|---|---|---|
| AC-INFRA-001 | 통과 | `npm run lint > "$V/lint.log" 2>&1; echo "exit=$?"` → `exit=0`, 끝 줄 `✖ 9 problems (0 errors, 9 warnings)`. 경고 9건은 `react-hooks/exhaustive-deps` 5건(`app/glossary.tsx` 38:15, `app/lecture-editor.tsx` 110:28·111:6, `app/notebook.tsx` 158:22·159:20)과 `@next/next/no-img-element` 4건(`app/study-assistant.tsx` 31:5·262:7·271:13·322:17, 정적 이미지)뿐이다. 쓰이지 않는 disable 주석 경고 0건. acceptance.md의 첫 grep → `1`, 둘째 grep → `17:    ".claude/**",`과 `18:    ".moai/**",` — `$V/lint.log` |
| AC-INFRA-002 | 통과 | `disable.txt` 13줄(`set-state-in-effect` 7, `no-html-link-for-pages` 4, `no-img-element` 2). 13줄 모두 `eslint-disable-next-line <규칙> -- <한국어 이유>` 형식이다(규칙 이름과 ` -- ` 뒤 한글을 함께 찾는 `grep -cP` → `13`). JSX 자식 위치 5곳(E8·E9·E10·W1·W2)은 `{/* */}`, 나머지 8곳은 `//`. `ui.diff`의 추가 줄 14개는 disable 주석 13개와 `app/glossary.tsx` 3행의 새 import 1개이고, 삭제 줄은 옛 import(`X` 포함) 1개뿐이다. 보호 파일 13/13 `OK`. `eslint.config.mjs` grep → 24행(옵션 객체), 28행(예외 객체의 `files`), 32행(예외의 `no-unused-vars` off), 34행(예외의 `set-state-in-effect` off). 두 오류 규칙을 언급하는 곳은 34행 하나뿐이고, 옵션 객체(24행)가 예외 객체(28행)보다 앞이다 — `$V/disable.txt`, `$V/ui.diff` |
| AC-INFRA-003 (ESLint 하위 확인) | 통과(ESLint 몫), `.dockerignore`는 M3 대기 | `eslint.config.mjs`의 `coverage`·`.vitest` grep → 15행 `"coverage/**"`, 16행 `".vitest/**"` |

#### 동작·보존·범위 확인

- `npm test > "$V/test-m2.log" 2>&1; echo "exit=$?"` → `exit=0`, `Test Files 3 passed | 3 skipped (6)`, `Tests 35 passed | 16 skipped (51)`, 건너뜀 경고 1회. M1과 같다(`CI`·`TEST_DATABASE_URL` 모두 설정 안 됨).
- `npx tsc --noEmit` → 진단이 `$V/baseline-tsc.log`와 같다(TS2305 4건). 첫 실행은 `tsconfig.tsbuildinfo`를 다시 써서 exit 2, 바뀐 것 없이 다시 돌리면 exit 1이다(M1과 같은 현상) — `$V/tsc-m2.log`, `$V/tsc-m2-rerun.log`
- 보호 파일 13/13 `OK`, 커밋 0개.
- 전체 해시 비교(`sha256sum -c --quiet "$V/baseline-all.sha256"`): FAILED 10개는 M1의 `.gitignore`·`package-lock.json`·`package.json`과 M2의 화면 파일 6개·`eslint.config.mjs`이고, 모두 plan.md §F.6의 [MODIFY] 줄이다. 새 파일은 11개로 M1 목록과 같다(M2에서 만든 파일 없음) — `$V/m2-all-check.txt`, `$V/m2-new-files.txt`
- M1 테스트 파일 11개: 수정 시각(00:28~08:48)이 M2 편집(09:05~09:08)보다 앞서므로 손대지 않았고, lint 지적도 0건이다. 테스트와 런타임 모듈은 화면 파일 6개를 불러오지 않는다(import 검색).
- `package.json`: 81줄 그대로이고, `scripts`에서는 `lint` 값만 바뀌었다(`node -p`로 확인).

#### 추가 확인 (합격 조건 아님)

- `npx eslint --print-config app/study-panels.tsx`: `react/jsx-no-comment-textnodes` = `[2]`(error), `@typescript-eslint/no-unused-vars` = `[1,{"ignoreRestSiblings":true,"argsIgnorePattern":"^_"}]`, `reportUnusedDisableDirectives` = `1`. JSX 자식 위치에 `//`가 글자로 남았다면 오류가 났을 것이다. 또 `//` 주석 8개가 모두 대상 오류를 실제로 지웠으므로 모두 주석으로 읽혔다.
- `components/ui/accordion.tsx`의 실제 값은 `[0,…]`(off)이다. 기존 예외가 그대로 적용된다(F15·R4).
- `runtime/node/assistant.ts`의 경고 2건과 `runtime/sites/protection.ts`의 경고 1건은 옵션으로 사라졌고, 두 파일 해시는 `OK`다.
- 이제 그냥 `npm run lint`도 9건이다. 무시 목록의 `.moai/**`가 기준선 사본(23건)을 뺐다.

#### 멈춤 조건

- S4: 일어나지 않았다. 남은 9건은 모두 계획 단계 `lint.log`에 있던 지적이고, 위에 주석이 들어간 만큼 줄 번호만 1씩 밀렸다(glossary 37→38, lecture-editor 109·110→110·111, notebook 157·158→158·159, study-assistant 321→322). 새 규칙의 지적은 없다.

#### MX 태그 보고 — M2

- 추가·제거·갱신 0. AC-INFRA-002가 화면 파일 diff의 추가 줄을 disable 주석으로만 허용하므로 화면 파일에는 태그를 달지 않았다. `eslint.config.mjs`는 함수가 없는 설정 파일이라 대상이 아니다.

#### 확인하지 못한 것

- 화면을 실제로 띄워 본 확인은 없다(Playwright는 로드맵 ②). 근거는 주석만 더한 diff, JSX 빈 표현식은 컴파일 때 빠진다는 점, 위 lint 확인이다.
- 두 빌드(`build:node`, `build`)와 `npm run test:db`는 M2에서 다시 돌리지 않았다. 빌드는 M4의 AC-INFRA-011이 확인한다.
- M1 테스트 파일이 그대로라는 근거는 수정 시각이다. M1 끝 시점의 해시 기록은 없다.

### M3

- 범위: 마일스톤 M3(PostgreSQL 18, CI, Docker 빌드 컨텍스트, README). 작업 위치는 기본 체크아웃(`main`, 커밋 0개)이고, manager-develop 역할 지시를 받은 일반 에이전트가 실행했다(§F 실행 주체 조정). 증거 폴더는 `$V`(`.moai/state/verify/d05795c5`)다.
- 바꾼 파일: `compose.yaml`(20행 이미지 태그, 26행 볼륨 경로), `package.json`(`typecheck` 스크립트 한 줄), `.dockerignore`(계획 표대로 다시 씀), `README.md`(58줄 추가, 기존 줄은 그대로), `.github/workflows/ci.yml`(새 파일). 그 밖의 파일은 건드리지 않았다. `label-sync.yml`은 기준선 해시와 같다.
- git 쓰기 명령은 쓰지 않았다. 끝난 뒤 `git rev-list --all --count` → `0`, `git branch --show-current` → `main`.

#### 사전 점검

| 항목 | 관찰값 | 증거 |
|---|---|---|
| 보호 파일 | 13/13 `OK`, 커밋 0개 | `sha256sum -c "$V/baseline.sha256"` |
| 시작 상태 | `compose.yaml` 20행 `postgres:17-bookworm`, 26행 `postgres_data:/var/lib/postgresql/data`, `.dockerignore` 10줄, `typecheck` 스크립트 없음 | `$V/m3-pre.txt` |
| Docker 상태 | 컨테이너·볼륨·이미지 목록을 남겼다. `pn-verify-pg18_postgres_data`와 실제 `problem-notebook_postgres_data`는 없다 | `$V/m3-docker-before.txt` |
| 동시 세션 | 세션 목록은 이 세션(`d05795c5`) 하나다. 기록된 PID 755680은 종료됐고, 같은 폴더의 claude 프로세스는 이 세션을 이어 받은 PID 4255뿐이다 | `moai session list --json`, `/proc/<pid>/cmdline` |

#### 바꾼 내용

- `compose.yaml`: 20행 `image: postgres:18-bookworm`, 26행 `- postgres_data:/var/lib/postgresql`. 두 줄만 되돌린 내용의 해시가 기준선 해시(`21ac2148…`)와 같아 다른 줄은 바뀌지 않았다 — `$V/m3-diff-proof.txt`
- `package.json`: `"typecheck": "next typegen && tsc --noEmit"`(기본값 m)를 `lint` 다음 줄에 더했다. 스크립트 15개, 82줄.
- `.dockerignore`: 계획 표의 묶음 순서대로 한국어 주석과 함께 다시 썼다(52줄, 패턴 35줄). 기존 10줄은 6~15행에 그대로 있고, 비밀 파일 세 패턴은 주석과 공백 없이 한 줄씩이다(관찰 N1: 패턴마다 `grep -cxF` → `1`). 남김 목록의 경로와 일치하는 패턴 줄은 없다.
- `.github/workflows/ci.yml`(110줄): 검증 잡 `verify`(이름 `Verify`)와 Docker 잡 `docker`(이름 `Docker build`). 서비스 컨테이너 이름을 `db`로 두어 AC-INFRA-013의 `postgres:` 검색에 이미지 참조만 잡히게 했다. 서비스 비밀번호 `ci-throwaway`는 일회용 값이다. 동시 실행 취소, `.next/cache` 캐시, 비밀값, 레지스트리 로그인·업로드는 없다.
- `README.md`: 로컬 개발 절 끝에 "PostgreSQL 18로 옮기기" 하위 절을, 그 뒤에 "테스트"와 "타입 검사와 CI" 절을 더했다(58줄). 추가한 블록을 빼면 기준선 해시(`f27183fc…`)와 같아 기존 줄은 바뀌지 않았다.

#### 인수 기준 판정 (M3 몫)

| AC | 판정 | 증거와 관찰값 |
|---|---|---|
| AC-INFRA-010 | 통과 | 트리거 16~20행(`push`의 `branches: [main]`, `pull_request`, `workflow_dispatch`). 최상위 `permissions`는 22~23행 `contents: read` 하나, `secrets.` 0건. `actions/checkout@v7`(53·88행), `actions/setup-node@v7`(56행)의 `node-version: 24`(58행)·`cache: npm`(59행), `timeout-minutes: 15`(29·85행). acceptance.md의 단계 grep → `62 npm ci`, `65 npm run lint`, `69 npm run typecheck`, `73 npm run test:coverage`, `76 npm run build:node`, `80 npm run build`(6줄). 여섯 줄 모두 검증 잡(26~81행) 안이고 Docker 잡은 82행부터다. 서비스 `image: postgres:18-bookworm`(34행), `options`에 `--health-cmd pg_isready`(43행)와 interval·timeout·retries(44~46행). 잡 환경 `NEXT_TELEMETRY_DISABLED: 1`(48행), `TEST_DATABASE_URL`(50행). 머리 주석 1~12행(목적·트리거·기준 문서·액션 참조), 잡 이름 `Verify`(27행)·`Docker build`(83행). `git check-ignore -q .openai/hosting.json; echo "exit=$?"` → `exit=1` — `$V/ac010.txt`, YAML 구조 `$V/ci-yaml-parse.txt` |
| AC-INFRA-012 | 통과 | `docker build -t problem-notebook:infra-001 .` → `exit=0`(컨텍스트 전송 682.68kB, 조사 §5.1의 6.32MB에서 줄었다). `docker build --target build -t pn-infra-ctx .` → `exit=0`(5단계 캐시). 컨텍스트 검사 → `0`(빈 파일). `grep -cxE` → `3`. push·로그인 grep → `0`. `docker image rm problem-notebook:infra-001 pn-infra-ctx` → 두 이미지 `Untagged`·`Deleted`, 남은 태그 없음. EXIT trap으로 실패 경로에서도 두 이미지를 지우게 했다 — `$V/ac012.log`, `$V/docker-build.log`, `$V/docker-ctx-build.log`, `$V/docker-ctx.txt` |
| AC-INFRA-013 | 통과 | `grep -n "postgres:"` → `compose.yaml:20`, `scripts/test-db.sh:2`·`:39`, `.github/workflows/ci.yml:34`, 모두 `postgres:18-bookworm`. `grep -n "postgres_data:"` → 26행 `- postgres_data:/var/lib/postgresql`(35행은 볼륨 선언). `up -d --wait db` → `up-exit=0`(`Healthy`). `show server_version` → `18.7 (Debian 18.7-1.pgdg12+5)`. `down -v` → `down-exit=0`, 뒤의 `docker volume ls`에서 `pn-verify-pg18_postgres_data` 0개, 컨테이너 0개. 프로젝트 이름은 acceptance.md대로 `pn-verify-pg18`이고, `down -v`는 EXIT trap으로도 걸었다 — `$V/ac013.log` |
| AC-INFRA-014 | 통과 | `$V/readme.txt`에 아홉 패턴이 모두 있다(`postgres:18-bookworm` 31·65·72행, `/var/lib/postgresql` 31·41행, `pg_dumpall` 43행, `docker volume rm` 47·63행, `down -v` 59·63행, `TEST_DATABASE_URL` 71·75·77·79행, `npm test` 71·75행, `npm run test:db` 72·73·79행, `npm run typecheck` 83·85행). npm 스크립트 교차 확인 → `missing:` 0줄(README의 `npm run` 10종이 모두 `package.json`에 있다). 경고 문장: "`docker compose down -v`와 `docker volume rm`은 볼륨을 지웁니다. 볼륨에 저장된 문제, 시험, 강의 노트와 용어가 모두 사라지고 되돌릴 수 없습니다."(63행), "`image: postgres`처럼 태그를 붙이지 않은 이미지는 쓰지 않습니다. 태그를 빼면 그때그때의 최신 메이저 판(지금은 19)을 받으므로…"(65행), "`TEST_DATABASE_URL`에는 내용이 지워지거나 바뀌어도 되는 테스트 전용 DB만 넣습니다."(77행) — `$V/readme.txt`, `$V/readme-scripts.txt` |
| AC-INFRA-003 (`.dockerignore` 하위 확인) | 통과 → AC-INFRA-003 전체 통과 | `grep -n "coverage\|\.vitest" eslint.config.mjs .dockerignore` → `eslint.config.mjs:15 "coverage/**"`, `:16 ".vitest/**"`, `.dockerignore:47 coverage`, `:48 .vitest`. M1·M2 몫과 합쳐 전체 통과다 — `$V/m3-static-checks.txt` |

#### 회귀·보존·범위 확인

- `npm run lint > "$V/lint-m3.log" 2>&1; echo "exit=$?"` → `exit=0`, `✖ 9 problems (0 errors, 9 warnings)`(`react-hooks/exhaustive-deps` 5, `@next/next/no-img-element` 4). M2와 같다.
- `unset CI TEST_DATABASE_URL && npm test` → `exit=0`, `Test Files 3 passed | 3 skipped (6)`, `Tests 35 passed | 16 skipped (51)`, 건너뜀 경고 1회 — `$V/test-m3.log`
- 보호 파일 13/13 `OK`, 커밋 0개, 브랜치 `main` — `$V/m3-protected-check.txt`
- 전체 해시 비교(`sha256sum -c --quiet "$V/baseline-all.sha256"`): FAILED 13개는 M1·M2의 10개(`.gitignore`, `package-lock.json`, `package.json`, 화면 파일 6개, `eslint.config.mjs`)와 M3의 `compose.yaml`·`.dockerignore`·`README.md`다. `package.json`은 M1·M2 목록에 이미 있고 M3에서 한 줄이 더 바뀌었다. 새 파일 12개는 M1의 11개와 `.github/workflows/ci.yml`이고, 사라진 파일은 없다. 모두 plan.md §F.6의 [MODIFY]·[NEW] 줄이다 — `$V/m3-all-check.txt`, `$V/m3-new-files.txt`
- Docker 상태(`$V/m3-docker-after.txt`): 볼륨과 이미지 목록은 시작 때와 같다(집합 비교, 순서만 다름). 새로 받은 베이스 이미지는 없다. `node:24-bookworm-slim`은 로컬에 있던 digest(`dc26ae92…`)로 풀렸고, `postgres:17-bookworm`·`postgres:18-bookworm`은 이미 있었다. actionlint 이미지는 받아서 쓴 뒤 지웠다. 컨테이너는 `landing-test-db-c1-test-db-1` 하나가 사라졌다. 이 컨테이너는 다른 프로젝트(`landing-v2-admin-backend`)의 테스트 DB이고, 그 폴더에는 별도의 claude 세션(PID 4281)이 돌고 있다. M3의 Docker 명령은 `pn-verify-*`, `problem-notebook:infra-001`, `pn-infra-ctx`, `rhysd/actionlint:latest`만 이름으로 지정했다. Docker 이벤트 버퍼(최근 256건, 09:50:01부터)에는 그 컨테이너의 삭제 기록이 남아 있지 않아, 다른 세션이 지웠다는 판단은 정황에 기댄 것이다.

#### 멈춤 조건

- S5: 일어나지 않았다. 새 볼륨에서 compose `db`가 `Healthy`가 됐고 `server_version`이 18.7이다.
- S6: 일어나지 않았다. 두 이미지 빌드가 모두 `exit=0`이다.

#### 추가 확인 (합격 조건 아님)

- actionlint(선택 확인): 공식 컨테이너 `rhysd/actionlint` 1.7.12(shellcheck 0.11.0 포함)로 `ci.yml`을 검사해 지적 0건(`actionlint-exit=0`, verbose `Found total 0 errors`). 첫 실행은 잘못된 플래그(`-color=never`)로 실행되지 않아 `-no-color`로 다시 돌렸다. 이미지는 EXIT trap으로 지웠고 남지 않았다 — `$V/actionlint.log`
- `npm run typecheck` 실행 확인: Sites 빌드 뒤 상태(기준선 `tsc` TS2305 4건)에서 두 번 모두 `exit=0`. `next typegen`이 `next-env.d.ts`(vinext augmentation import가 빠지고 `root-params.d.ts` import가 들어감), `.next/types/routes.d.ts`, `validator.ts`를 다시 써서 세 파일의 수정 시각이 17:35·15:20에서 09:42로 바뀌었다. 모두 git 제외 생성물이고, AC-INFRA-011은 M4에서 생성물을 지우고 시작하므로 영향이 없다 — `$V/typecheck-m3.log`
- README의 17→18 이전 절차 검증(검증 전용 자원만 사용, EXIT trap으로 정리): (A) 옛 compose와 같은 마운트의 17 볼륨에 표본 행을 넣었다. (B) 그 볼륨을 새 compose처럼 `/var/lib/postgresql`에 붙여 18 이미지를 띄우면 `exit=1`과 `Error: in 18+, these Docker images are configured to store database data in a format which is compatible with "pg_ctlcluster"…`로 끝난다. (C) `POSTGRES_PASSWORD` 없이 17 임시 컨테이너로 `pg_dumpall` → `exit=0`. (E) compose로 띄운 새 18 `db`에 `psql -U notebook -d postgres`로 복원 → ERROR는 `role "notebook" already exists`와 `database "notebook" already exists` 두 줄뿐이고, 표본 행이 복원됐다(`1|mitochondria`, 18.7). 첫 실행에서는 `docker run --rm`으로 띄운 덤프 컨테이너를 `docker stop`한 직후 `docker volume rm`이 `volume is in use`로 실패했다(자동 삭제가 끝나기 전). README는 `--rm` 없이 `docker stop` 다음 `docker rm`을 하도록 적었고, 그 순서로 다시 확인해 `volume rm exit=0`이었다 — `$V/m3-pg17to18-check.log`, `$V/m3-pg17to18-check2.log`

#### 관찰 사항

- AC-INFRA-013의 `exec`와 `down -v`도 compose 파일을 읽기 때문에 `POSTGRES_PASSWORD`·`DATABASE_URL`·`NOTEBOOK_PASSWORD`가 있어야 한다. 이 PC에는 `.env`가 없어서, `up` 줄과 같은 세 값을 그 셸에 내보낸 뒤 acceptance.md의 세 명령을 그대로 돌렸다 — `$V/m3-compose-interp.txt`
- CI 서비스의 상태 확인은 GitHub 공식 예시처럼 인자 없는 `pg_isready`다. 컨테이너의 OS 사용자(`root`) 이름으로 접속을 시도하므로 서비스 로그에 `role "root" does not exist`가 찍힐 수 있다(추론, 동작에는 영향 없음, CI에서 확인 전).
- Docker 빌드 안의 `npm ci`가 `npm warn install-scripts 6 packages have install scripts not yet covered by allowScripts`를 낸다(조사 §4.2의 경고와 같음).
- 빌드 단계 이미지에는 `tsconfig.tsbuildinfo`가 없고, Next는 `/app/.next/cache/.tsbuildinfo`를 쓴다(조사 §5.3과 같음). 빌드 단계 `/app`에는 남김 목록의 경로가 모두 있다.
- BuildKit 빌드 캐시는 남아 있다(`docker images`에는 나오지 않음). 캐시 정리 명령은 다른 프로젝트의 캐시까지 지우므로 손대지 않았다.
- 세션 scratchpad에 이전 절차 검증용 덤프 파일 2개(`notebook-pg17.sql`, `notebook-pg17-2.sql`, 검증용 비밀번호의 해시와 표본 행만 들어 있음)와 로그 2개가 남아 있다. 지우는 명령이 Claude Code 안전 검사(변수 경로의 `rm`)에 막혀 지우지 않았다.

#### MX 태그 보고 — M3

- 추가·제거·갱신 0. 바꾼 파일이 YAML·JSON·ignore·Markdown이라 MX 태그 대상 언어가 아니다(plan.md §I.1: `ci.yml`은 머리 주석만 둔다).

#### 확인하지 못한 것

- GitHub에서의 실제 CI 실행(첫 push 전이라 불가, R8 → AC-INFRA-016).
- 생성 타입이 없는 새 트리에서의 `npm run typecheck`(AC-INFRA-011 (3), M4).
- 호스트의 두 빌드(`build:node`, `build`)는 M3에서 다시 돌리지 않았다. Docker 안의 `next build`는 통과했다. 두 빌드는 M4의 AC-INFRA-011이 확인한다.
- README의 커버리지 하한 문장은 M4가 `vitest.config.ts`에 임계값을 넣은 뒤에 사실이 된다.

### M4

- 범위: 마일스톤 M4(커버리지 하한, CI 순서 전체 로컬 재현, 후속 기록, 첫 커밋 준비 점검표)와 §E.3 신호. 작업 위치는 기본 체크아웃(`main`, 커밋 0개)이고, manager-develop 역할 지시를 받은 일반 에이전트가 실행했다(§F 실행 주체 조정). 증거 폴더는 `$V`(`.moai/state/verify/d05795c5`)이고, 단계마다 시각과 종료 코드를 `$V/m4-steps.txt`에 바로 남겼다.
- 중단과 재개: 10:04쯤 Claude Code 프로세스가 끝나 AC-INFRA-009 확인 실행이 시작 직후 끊겼다(`$V/coverage.log` 0바이트). 재개한 뒤 `vitest.config.ts`를 다시 읽어 임계값과 MX 주석을 확인하고, 확인 실행부터 다시 했다. 끊기기 전에 끝난 사전 점검과 기준값 측정 파일(10:00~10:03)은 그대로 썼다.
- 바꾼 파일: `vitest.config.ts`(29~36행에 `@MX:NOTE`·`@MX:SPEC` 두 줄과 `thresholds` 여섯 줄을 더함)와 이 파일(§E.2 `### M4`, §E.3). 그 밖의 파일은 손대지 않았다. 재현이 다시 만든 `node_modules`, `.next`, `dist`, `coverage`, `next-env.d.ts`, `tsconfig.tsbuildinfo`는 모두 git 제외 생성물이다.
- git 쓰기 명령은 쓰지 않았다. 끝난 뒤 `git rev-list --all --count` → `0`, `git branch --show-current` → `main`.

#### 사전 점검

| 항목 | 관찰값 | 증거 |
|---|---|---|
| 보호 파일 | 13/13 `OK`, 커밋 0개, 브랜치 `main` | `sha256sum -c "$V/baseline.sha256"` |
| `vitest.config.ts` 시작 해시 | `2642e096…`(임계값 없음) | `$V/m4-vitest-config-before.sha256` |
| Docker 상태 | 컨테이너 31개, 볼륨 14개, 이미지 58개 목록 | `$V/m4-docker-before.txt` |
| 환경 | `CI`·`TEST_DATABASE_URL`·`DATABASE_URL` 모두 설정 안 됨, Node v24.22.2, npm 11.19.1 | 셸 확인 |
| 동시 세션 | 세션 목록은 이 세션(`d05795c5`) 하나이고, 기록된 PID 755680은 종료된 원래 프로세스다 | `moai session list --json` |

#### 커버리지 하한 (AC-INFRA-009)

- 기준값(임계값 없음): `npm run test:db -- --coverage` → `exit=0`, `Test Files 6 passed (6)`, `Tests 51 passed (51)`, lines 59.82%(274/458), functions 59.43%(63/106), branches 41.07%(184/448), statements 55.06%(310/563). M1 값과 같다 — `$V/coverage-m4-baseline-run.log`, `$V/coverage-baseline.json`
- 내림값: acceptance.md의 둘째 명령 → `lines=59 functions=59 branches=41 statements=55` — `$V/coverage-baseline-floor.txt`
- 설정: `grep -nE "lines|functions|branches|statements" vitest.config.ts` → `32: lines: 59,`, `33: functions: 59,`, `34: branches: 41,`, `35: statements: 55,`. 네 값이 내림값과 같다. `thresholds.autoUpdate`는 쓰지 않았다. 29~36행을 지운 내용의 해시가 시작 해시 `2642e096…`와 같아 다른 줄은 바뀌지 않았다 — `$V/m4-thresholds-proof.txt`
- 측정 범위: `coverage-final.json`의 파일 20개가 기본값 k의 glob(`app/note.ts`, `app/*-model.ts`, `runtime/*.ts`, `runtime/node/**/*.ts`, `db/postgres/**/*.ts`, 제외 `runtime/sites/**`·`runtime/selected/**`·`**/*.test.ts`)을 디스크에서 펼친 20개와 정확히 같다(`equal=true`, 한쪽에만 있는 파일 0). 설정에는 `app/{note,*-model}.ts` 한 줄로 적었다(M1 관찰 사항: Vitest 5.1.2는 glob이 없는 항목을 폴더로 바꾼다) — `$V/coverage-fileset-k.txt`
- 확인 실행: `npm run test:db -- --coverage > "$V/coverage.log" 2>&1; echo "exit=$?"` → `exit=0`, 51개 통과, 임계값 오류 없음, 남은 `pn-test-pg` 컨테이너 0 — `$V/coverage.log`
- 보조 확인(합격 조건 아님): 실험 직전 해시 `ab7eb310…`를 뜬 뒤 `lines`를 60으로 올려 돌렸다 → `exit=1`. 테스트 51개는 모두 통과했고 오류는 `ERROR: Coverage for lines (59.82%) does not meet global threshold (60%)` 하나다. 59로 되돌린 뒤 `sha256sum -c` → `vitest.config.ts: OK` — `$V/coverage-aux-raised.log`, `$V/m4-vitest-config-thresholds.sha256`, `$V/m4-aux-restore-check.txt`

#### CI 순서 로컬 재현 (AC-INFRA-011)

- 생성물 정리: 지우기 전에 `git check-ignore -v`로 확인했다. `.next`(`.gitignore:14 /.next/`), `dist`(`:13 /dist/`), `coverage`(`:21 /coverage/`), `next-env.d.ts`(`:17`)는 제외 대상이고, `.vitest`는 없었다. 그 뒤 `rm -rf .next dist coverage .vitest next-env.d.ts` → `exit=0`, 다섯 경로 모두 없어졌다. 다른 경로는 지우지 않았다 — `$V/repro-0-check-ignore.txt`, `$V/repro-0-rm.txt`
- `npm ci`가 `node_modules`를 지우므로 먼저 `npm ping`으로 레지스트리 연결을 확인했다(`PONG 181ms`) — `$V/repro-0-npm-ping.log`
- 일곱 단계는 CI 잡 환경(`ci.yml` 48행)에 맞춰 `NEXT_TELEMETRY_DISABLED=1`을 내보낸 셸에서 차례로 돌렸다. `CI`·`TEST_DATABASE_URL`·`DATABASE_URL`은 설정하지 않았다 — `$V/repro-summary.txt`

| 단계 | 명령 | 종료 코드 | 관찰값 | 로그 |
|---|---|---|---|---|
| (1) | `npm ci` | 0 | 708개 설치(16초). 설치된 판: next 16.3.4, vitest 5.1.2, @vitest/coverage-v8 5.1.2, eslint 9.39.4, typescript 5.9.3, vinext 1.0.0-beta.5 | `$V/repro-1-npm-ci.log`, `$V/repro-1-versions.txt` |
| (2) | `npm run lint` | 0 | `✖ 9 problems (0 errors, 9 warnings)` | `$V/repro-2-lint.log` |
| (3) | `npm run typecheck` | 0 | 생성 타입이 없는 트리에서 `next typegen`이 `.next/types/routes.d.ts`·`next-env.d.ts`를 만들고 `tsc --noEmit`이 통과했다(plan.md §H.4의 넷째 항목) | `$V/repro-3-typecheck.log` |
| (4) | `npm run test:db -- --coverage` | 0 | 6개 파일, 51개 통과. 합계가 기준값과 같고 임계값을 넘었다. 남은 컨테이너 0 | `$V/repro-4-test-db-coverage.log`, `$V/repro-4-coverage-final.json` |
| (5) | `npm run build:node` | 0 | 경로 8개와 Proxy | `$V/repro-5-build-node.log` |
| (6) | `npm run build` | 0 | vinext 5단계 빌드, `dist/standalone/` 생성 | `$V/repro-6-build.log` |
| (7) | `npm run typecheck` | 0 | TS2305 0건 | `$V/repro-7-typecheck.log` |

- (6) 전후 수정 시각(기록용, 합격 조건 아님 — F6·F7·plan.md §H.4). 괄호 안은 sha256 앞 8자리다.

| 파일 | (6) 전 | (6) 뒤 | (7) 뒤 |
|---|---|---|---|
| `.next/types/routes.d.ts` | 10:11:37.245 (`3db2a516`) | 10:11:58.525 (`9f08b365`) | 10:12:47.294 (`3db2a516`) |
| `next-env.d.ts` | 10:10:59.069 (`1862ac4b`) | 10:11:58.527 (`217ce934`) | 10:12:47.287 (`1862ac4b`) |
| `.next/types/validator.ts` | 10:11:37.245 (`98a2b9c5`) | 바뀌지 않음 | 10:12:47.294 (`98a2b9c5`) |

- Sites 빌드(`npm run build`)가 `routes.d.ts`와 `next-env.d.ts`를 다시 쓴다. 계획 단계에서 미확인으로 남긴 F7(17:35의 기록자)의 답이다. vinext가 쓴 `routes.d.ts`에는 `AppRoutes`·`LayoutRoutes`·`ParamMap`·`AppRouteHandlerRoutes`가 없는데, 그대로 남은 `validator.ts` 5행은 이 넷을 가져온다. `next-env.d.ts`에는 `import "vinext/types/augmentations";`가 들어가고 `import "./.next/types/root-params.d.ts";`가 빠진다 — `$V/repro-6-next-env.diff`, `$V/repro-6-routes.diff`
- 이 상태에서 맨 `tsc --noEmit`을 돌리면 `exit=2`와 TS2305 4건이 난다(보조 확인, 계획 단계 `typecheck.log`와 같은 네 줄) — `$V/repro-6b-bare-tsc.log`. (7)의 `next typegen`이 두 파일을 (6) 전과 같은 내용(해시 같음)으로 되돌리므로 TS2305가 사라진다.
- `next build`는 `next-env.d.ts`를 다시 쓰지 않았고(10:10:59 그대로), `routes.d.ts`와 `validator.ts`만 다시 썼다.

#### 인수 기준 판정 (M4 몫)

| AC | 판정 | 증거와 관찰값 |
|---|---|---|
| AC-INFRA-006 | 통과 | AC-INFRA-011 (4)가 만든 `coverage/coverage-final.json`(사본 `$V/repro-4-coverage-final.json`, `cmp`로 같음을 확인)에 acceptance.md 스크립트를 그대로 돌렸다 → `uncovered=0` 한 줄. 빈 검사가 아님: 범위 안의 문장과 분기 갈래가 `app/note.ts` 21개·22개, `app/assistant-model.ts` 20개·24개이고 모두 실행됐다(M1과 같은 41개·46개). 도달할 수 없는 갈래가 남지 않아 ignore 주석도 따로 적을 근거도 없다. 테스트 이름: 빈칸 없음 `app/note.test.ts:6`(`validAnswers`는 82·87행), 빈칸 수와 번호가 맞음 `:14`, 번호가 어긋남 `:68`, 줄 수가 다름 `:64`, 구분 표기 없음 `:54`, 전각 콜론 `:38`, `정답:` 표기 `:46`, 스키마 실패 `:76`, 응답 문구 3종 `app/assistant-model.test.ts:16`(1)·`:24`·`:32`(2)·`:40`(3), `exam` 그대로 통과 `:40`, 앞의 두 분기에서 받은 `proposal` 그대로 반환 `:16`·`:24`·`:32` — `$V/uncovered.txt`, `$V/uncovered-counts.txt`, `$V/ac006-test-names.txt` |
| AC-INFRA-009 | 통과 | 위 "커버리지 하한". 임계값 네 개가 내림값(59·59·41·55)과 같고, 측정 범위가 기본값 k와 같으며, 확인 실행이 `exit=0`이다 |
| AC-INFRA-011 | 통과 | 위 "CI 순서 로컬 재현". 일곱 단계 모두 `exit=0`, (7)에 TS2305 0건, (6) 전후 수정 시각을 기록했다 — `$V/repro-summary.txt` |
| AC-INFRA-015 | 통과 | `moai todo \| grep "^t2"` → `t2 queued 로드맵 ① 후속(SPEC-INFRA-001): … E2 … E4 … E6·E7 … E9·E10 … E11 … 선행: 로드맵 ② Playwright(화면 동작 보호). …`로 7건과 선행 조건이 있다 — `$V/ac015-todo.txt`. progress.md grep은 아래 "후속 카드 `t2`와 7건" 표의 일곱 줄과 카드 번호를 잡는다 — `$V/ac015-progress-grep.txt`. plan.md grep → 28줄. 85% 요구는 §H.2(325~332행: 시작 시점 로드맵 ②, 전제 1 git 이력 330행, 전제 2 `fetch-depth` 331행), SPEC-ASSIST-001 관계는 35행과 §H.1(317~323행), 카드 `t2`는 31·155·236·334행이다 — `$V/ac015-plan-grep.txt` |

#### 후속 카드 `t2`와 7건

카드 번호는 `t2`(상태 queued, `moai todo`)다. `lint.log` 위치는 계획 단계 `.moai/state/verify/6a973927/lint.log`의 줄과 그 줄에 적힌 `파일:행:열`이고, "지금"은 M2에서 주석을 넣은 뒤의 주석 줄 → 대상 줄이다.

| # | 파일 | `lint.log` 위치 | 지금 | 규칙 | 문맥 | `t2`에서 할 일 |
|---|---|---|---|---|---|---|
| E2 | `app/input-tools.tsx` | 35행 `42:5` | 42 → 43 | `react-hooks/set-state-in-effect` | effect 안 `setImageUrl(url);`. object URL을 만들고 cleanup에서 revoke한다 | 이미지 URL state를 하나로 합치기 |
| E4 | `app/lecture-editor.tsx` | 72행 `150:5` | 151 → 152 | `react-hooks/set-state-in-effect` | `setFocusId("");`. 새 블록 포커스 요청을 렌더 뒤 한 번 처리하고 지운다 | 포커스 요청을 ref로 |
| E6 | `app/notebook.tsx` | 109행 `173:9` | 174 → 175 | `react-hooks/set-state-in-effect` | `setNoteFocus(null);`. 카드가 생긴 뒤 포커스 요청을 한 번 처리한다 | 포커스 요청을 ref로 |
| E7 | `app/notebook.tsx` | 125행 `211:7` | 213 → 214 | `react-hooks/set-state-in-effect` | `setFocusNewNote(false);`. 편집기를 쓸 수 있을 때 포커스 요청을 처리한다 | 포커스 요청을 ref로 |
| E9 | `app/notebook.tsx` | 133행 `402:9` | 405 → 406 | `@next/next/no-html-link-for-pages` | 상단 로고 `<a … className="brand" href="/" onClick={goHome}>` | 홈 링크를 `<Link>`로 |
| E10 | `app/notebook.tsx` | 134행 `409:13` | 413 → 414 | `@next/next/no-html-link-for-pages` | 상단 제목 `<a … className="topbar-title" href="/" onClick={goHome}>` | 홈 링크를 `<Link>`로 |
| E11 | `app/study-panels.tsx` | 144행 `160:13` | 160 → 161 | `@next/next/no-html-link-for-pages` | 삼항 안 `<a className="primary" href="/lecture/new">`(강의 추가) | 강의 링크 세 곳을 `<Link>`로 |

- 선행 조건은 로드맵 ② Playwright(화면 동작 보호)이고, 고친 곳의 disable 주석은 함께 지운다(카드 문구).

#### `moai gate` 관찰 (F8, R5, plan.md §H.4)

- 읽은 것: `.git/hooks/pre-commit` 64~65행이 `moai gate`를 인자 없이 부르고, `SKIP_MOAI_PRECOMMIT=1`이면 3·7행에서 건너뛴다. `moai gate --help`(moai-adk 3.1.2)의 플래그는 `-h`뿐이라 고치기 모드도 미리보기 모드도 없다. 훅이 쓰는 기본 실행이 유일한 모드이고, `/moai gate` 문서도 기본은 보고만 한다고 적는다(`--fix`는 스킬 쪽 옵션이다).
- 실행(기본 모드, 저장소 루트, `CLAUDE_PROJECT_DIR` 없음): 1회차 `exit=0`, 출력 0바이트 — `$V/moai-gate.log`. 성공하면 아무것도 출력하지 않아 무엇을 돌렸는지 알 수 없었다. 2회차는 같은 모드로 돌리면서 50 ms마다 프로세스 표를 떠서 그 자손만 추렸다(표본 106개) → `exit=0`.
- 실제로 돈 명령: `npx eslint .`(→ `node_modules/.bin/eslint .`)과 `npm test -- --passWithNoTests`(→ `vitest run --passWithNoTests`와 워커) 두 가지뿐이다. `tsc` 프로세스는 표본 어디에도 없었다(0줄) — `$V/moai-gate-commands.txt`, `$V/moai-gate-ps-raw.txt`. F8이 문서로 적은 `tsc --noEmit`, `eslint`, `vitest run`과 다르다.
- 뜻: (가) R5(Sites 빌드 뒤 커밋하면 게이트의 맨 `tsc`가 TS2305로 막힘)는 이 판의 게이트에서는 일어나지 않는다. 타입 검사는 CI와 `npm run typecheck`가 맡는다. (나) 게이트의 `eslint .`에는 `--max-warnings 9`가 없으므로 경고 상한은 `npm run lint`와 CI에서만 걸린다. 빌드 뒤 `.next/`와 `dist/`가 있는 트리에서도 게이트의 `eslint .`는 통과했다(`dist/**`는 `eslint.config.mjs` 9행의 무시 목록에 있다). (다) 게이트의 `vitest run`은 커버리지를 켜지 않아 하한(R6)에 걸리지 않고, `CI`와 `TEST_DATABASE_URL`이 없으면 DB 테스트를 건너뛴다.
- 쓰기 확인: 1회차 직전에 표식 파일을 두고 그보다 새 파일을 찾았다 → 저장소 파일은 0개다. 그 시간에 바뀐 것은 Vitest 결과 캐시(`node_modules/.vite/vitest/…/results.json`), 이 세션의 훅 기록(`.moai/logs/trace-d05795c5-….jsonl`), `.moai/state/github/counts.json`(10:13:38, 키 `open_issues`·`open_prs`·`fetched_at`)이다. counts.json은 1회차 실행 중(10:13:34~10:13:40)에 쓰였지만 2회차(10:14:55~10:15:01)에서는 다시 쓰이지 않아, 게이트와 세션 상태 표시줄 가운데 누가 썼는지 가리지 못했다 — `$V/moai-gate-writes.txt`
- ast-grep 단계(`gate.yaml`의 `ast_grep_gate.enabled: true`)의 `sg` 프로세스는 표본에 없었다. 50 ms 안에 끝났는지 건너뛰었는지는 확인하지 못했다.

#### 회귀·보존·범위 확인

- `npm run lint > "$V/lint-m4.log" 2>&1` → `exit=0`, `✖ 9 problems (0 errors, 9 warnings)`(`react-hooks/exhaustive-deps` 5, `@next/next/no-img-element` 4), 쓰이지 않는 disable 주석 경고 0. 빌드 뒤 트리에서 돌렸다.
- `unset CI TEST_DATABASE_URL && npm test > "$V/test-m4.log" 2>&1` → `exit=0`, `Test Files 3 passed | 3 skipped (6)`, `Tests 35 passed | 16 skipped (51)`, 건너뜀 경고 1회.
- 보호 파일 13/13 `OK`(재현 (5)·(6)·(7) 뒤에도 각각 확인했다), 커밋 0개, 브랜치 `main` — `$V/m4-protected-check.txt`. 두 빌드는 `tsconfig.json`을 바꾸지 않았다.
- 전체 해시 비교(plan.md §E.1, `sha256sum -c --quiet "$V/baseline-all.sha256"`): FAILED 13개는 `.dockerignore`, `.gitignore`, `README.md`, 화면 파일 6개, `compose.yaml`, `eslint.config.mjs`, `package-lock.json`, `package.json`이고, 모두 §F.6의 [MODIFY] 줄(12줄과 `package-lock.json`)이다. 기준선 뒤 새 파일 12개는 `vitest.config.ts`, `test/`의 세 파일, `scripts/test-db.sh`, 테스트 파일 6개, `.github/workflows/ci.yml`로 모두 [NEW] 줄이다. 사라진 파일은 없다. M3 끝과 목록이 같고, `vitest.config.ts`는 새 파일이라 기준선 해시가 없다. `package-lock.json`의 수정 시각은 M1 설치 때(00:20:11) 그대로라 `npm ci`가 바꾸지 않았다 — `$V/m4-all-check.txt`, `$V/m4-new-files.txt`, `$V/m4-removed-files.txt`
- 커버리지 합계는 M1, M4 기준값, 확인 실행, 보조 실행, 재현 (4)의 다섯 번이 모두 같았다(274/458, 63/106, 184/448, 310/563). 같은 트리에서는 측정이 흔들리지 않았다.
- Docker(`$V/m4-docker-compare.txt`): `pn-*` 컨테이너와 볼륨 0개, `problem-notebook`·`pn-*` 이미지 0개. M4가 Docker를 쓴 것은 `npm run test:db` 네 번(기준값, 확인, 보조, 재현 (4))뿐이고, 매번 EXIT trap이 `pn-test-pg-*` 컨테이너를 지웠다. 볼륨 목록은 시작 때와 같다. 컨테이너 차이(`landing-*` 작업 컨테이너 교체, `landing-test-db-c1-test-db-1`·`landing-test-db-m1rewrite-test-db-1` 사라짐)와 늘어난 이미지 2개(`rewrite-check-admin:latest`, `rewrite-check-client:latest`)는 다른 프로젝트의 것이고, M4의 명령은 그 이름을 쓰지 않았다. 새로 받은 베이스 이미지는 없다(`postgres:18-bookworm`과 `node:24-bookworm-slim`은 시작 때부터 있었다).

#### 멈춤 조건

- S6: 일어나지 않았다. 두 빌드 모두 `exit=0`이다. S1~S5도 일어나지 않았다(DB 테스트 51개 통과, lint 9건 유지).

#### MX 태그 보고 — M4

- 추가(1): `vitest.config.ts` 29~30행 `@MX:NOTE`(`[AUTO]`, 한국어. 임계값은 PostgreSQL 18 전체 실행 측정값의 정수 내림인 래칫 하한(U3)이고, `thresholds.autoUpdate`는 켜지 않으며 근거 없이 낮추지 않는다. DB 테스트를 건너뛰거나 일부 파일만 도는 실행이 하한 때문에 실패하는 것은 정상이다(R6))와 `@MX:SPEC: SPEC-INFRA-001`. M1에서 미룬 항목이다.
- 제거·갱신 0, 주의 필요 0.
- SPEC 전체(plan.md §I.4): 새 파일의 태그는 계획 §I.2의 다섯 줄과 같다. `test/setup.ts` WARN+REASON, `test/db.ts` ANCHOR+REASON, `test/global-setup.ts` NOTE, `vitest.config.ts` NOTE, `runtime/node/assistant.db.test.ts` NOTE이고 모두 `@MX:SPEC: SPEC-INFRA-001`을 단다. 보호 파일 13개의 `@MX:`는 0건이고, §I.3 후보에는 달지 않았다 — `$V/m4-mx-tags.txt`

#### 첫 커밋 준비 점검표 (커밋은 사용자가 한다)

1. `product.md:110-119` 절차의 1단계(`.gitignore`의 MoAI 항목)는 이미 반영돼 있다: `.claude/settings.local.json`(52행), `.claude/settings.local.json.lock`(54행), `.claude/agent-memory/`(58행), `**/.moai/state/`(76행), `.moai/cache/`(77행), `.moai/logs/`(80행).
2. 방식은 B(OI-12 = B, 정리 뒤 첫 커밋)다. lint 오류가 0이므로 `SKIP_MOAI_PRECOMMIT`은 쓰지 않는다. pre-commit의 `moai gate`는 지금 트리에서 두 번 모두 `exit=0`이었다(위 관찰).
3. 커밋 직전에 `npm run typecheck`를 한 번 돌려 생성 타입을 Next 쪽으로 맞춘다. 지금 트리는 재현 (7) 뒤라 이미 맞춰져 있지만, 그 뒤에 `npm run build`를 다시 돌렸다면 반드시 돌린다.
4. `git status --short --untracked-files=all`(지금 689줄)로 올라갈 파일을 파일 단위로 본다. 지금 결과에는 `.openai/hosting.json`과 `package-lock.json`이 있고, `coverage/`, `.vitest/`, `.moai/state/`는 없다(`.next/`, `dist/`, `node_modules/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`, `.claude/agent-memory/`, `.claude/settings.local.json`, `.moai/cache/`, `.moai/logs/`도 없다) — `$V/m4-git-status.txt`. 루트의 `.claude.json.bak-2026-11-30T09-42-13Z`는 Claude Code 설정 백업 파일이므로(내용은 열어 보지 않았다) 스테이징할지 따로 정한다 — `$V/m4-git-status-root.txt`
5. `git add -A`·`git add .` 대신 경로를 지정해 스테이징한다.
6. 커밋 직전에 `git branch --show-current`가 `main`인지 확인한다(지금 `main`).
7. 커밋 제목은 `feat(SPEC-INFRA-001): …` 형식이고, 메시지는 한국어다(`git_commit_messages: ko`).
8. 첫 push 뒤 AC-INFRA-016(`gh run list --workflow ci.yml --branch main --limit 1 …`)을 확인하고 sync로 넘어간다.

#### 관찰 사항

- `npm ci`가 `npm warn install-scripts 6 packages have install scripts not yet covered by allowScripts`(esbuild 네 판, `unrs-resolver`, `workerd`)를 냈다. M3의 Docker 빌드와 같은 경고이고, 뒤의 lint·테스트·두 빌드가 모두 통과해 이번 재현에는 영향이 없었다.
- README 79행의 커버리지 하한 문장은 이제 실제 임계값과 맞는다(M3에서 남긴 확인 항목).

#### 확인하지 못한 것

- GitHub에서의 CI 실행(첫 push 전이라 불가, AC-INFRA-016).
- CI 러너의 커버리지 값(R7). 정수 내림이 1점 안쪽 차이를 흡수하는지는 첫 push 뒤에 본다.
- M4 뒤에는 Docker 이미지를 다시 빌드하지 않았다. 바뀐 `vitest.config.ts`는 `tsconfig.json`의 `**/*.ts`에 들어가므로 재현 (3)·(5)·(7)의 타입 검사를 거쳤다.
- vinext 빌드 안에서 `routes.d.ts`를 쓰는 코드 위치(F6이 좁힌 후보)는 추적하지 않았다.
- `moai gate`의 ast-grep 단계 실행 여부와 `.moai/state/github/counts.json`을 쓴 주체.

### D-2 대기 보강

- 범위: 사용자 결정 D-2("지금 고치기")에 따른 `npm run test:db` 간헐 실패 수정. 재현·원인 확인 → 수정 → 확인 순서로 했다. 작업 위치는 기본 체크아웃(`main`, 커밋 0개)이고, manager-develop 역할 지시를 받은 일반 에이전트가 실행했다(§F 실행 주체 조정). 증거 폴더는 `$V/d2/`다.
- 바꾼 파일: `scripts/test-db.sh`와 이 파일(이 절, §E.3 한 줄). `test/global-setup.ts`는 바꾸지 않았다(`sha256sum -c "$V/d2-before.sha256"` → `test/global-setup.ts: OK`). 이유는 아래 "바꾼 내용"에 적었다.
- git 쓰기 명령은 쓰지 않았다. 끝난 뒤 `git rev-list --all --count` → `0`, `git branch --show-current` → `main`.

#### 재현과 원인

- 정상 경로 측정: `$V/d2/probe.mjs`가 `test-db.sh`와 같은 설정으로 컨테이너를 30번 띄우고, 실행마다 컨테이너 안 `pg_isready --host 127.0.0.1` 성공, 호스트 `127.0.0.1:<게시 포트>`의 연결 수락과 PostgreSQL 응답(SSLRequest), 호스트의 `select 1` 성공 시점과 컨테이너 로그 시각을 쟀다. 실패는 재현되지 않았다. 시점(ms, `docker run` 직전 = 0)은 다음과 같다 — `$V/d2/probe-summary.txt`, 원자료 `$V/d2/probe-runs.jsonl`

| 시점 | 최소 | 중앙 | 최대 |
|---|---|---|---|
| `docker run` 반환 | 267 | 297 | 344 |
| 호스트 포트가 연결을 받기 시작 | 320 | 352 | 398 |
| 호스트 포트로 PostgreSQL 응답 | 916 | 949 | 1012 |
| 호스트 `select 1` 성공 | 950 | 978 | 1108 |
| 컨테이너 안 확인 성공(exec 왕복 포함) | 1064 | 1105 | 1153 |

- 정상 경로에서는 30번 모두 호스트 쪽이 컨테이너 안 확인보다 먼저 준비됐다(차이 -148~-23ms). 호스트 응답은 최종 서버의 `listening on IPv4 address "0.0.0.0"` 로그 뒤 0~25ms에 왔다(29번, 나머지 1번은 로그 시각이 약 1초 어긋남). PostgreSQL이 준비되기 전에는 포트 전달기가 연결을 받았다가 끊어 `ECONNRESET`(180회)과 `57P03`(2회)만 났고, 호스트 TCP 시도 726회 가운데 `ECONNREFUSED`는 0회였다.
- 실패한 실행의 Docker Desktop 백엔드 기록(`%LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log.20261201-102504.987`, 해당 줄 사본 `$V/d2/dd-failed-run-50110.txt`, 관찰 당시 기계 기록 `$V/d2/dd-expose-failures.txt`):
  - `01:23:56.92Z [wsl-bootstrap.vpnkitcontrol] adding docker-containers/b58eee11… tcp4 forward from 127.0.0.1:50110 to 172.17.0.2:5432`
  - `01:23:56.92Z [wsl-bootstrap][W] failed to expose port: listen tcp4 127.0.0.1:50110: bind: address already in use`
  - 그 뒤 이 포트를 다시 열려는 줄은 없고, 7초 뒤 `01:24:03.85Z … removing … 127.0.0.1:50110`(EXIT trap의 컨테이너 삭제)뿐이다. 관찰 당시 남아 있던 오늘 기록(01:13~01:36 UTC)에서 `failed to expose port`는 이 한 줄뿐이었다. 원본 파일은 Docker Desktop의 로그 회전으로 10:53 무렵 지워졌다.
- 강제 충돌(보조 확인, 포트를 정해 게시): WSL 쪽에서 듣지 않는 소켓(커널이 임시 포트를 준 연결)이 잡은 포트로 게시하면 `docker run`이 `exit 125`, `ports are not available: exposing port TCP 127.0.0.1:57456 -> 127.0.0.1:0: /forwards/expose returned unexpected status: 500`으로 바로 실패했다 — `$V/d2/collide-2.log`. 듣는 소켓이 잡은 포트로 게시하면 `docker run`은 성공하고, 소켓을 푼 뒤에 포트 전달이 열렸다 — `$V/d2/collide-1.log`. 포트를 정해 주면 Docker Desktop이 `docker-proxy-port-approver` 단계로 WSL 쪽을 먼저 확인하지만, `test-db.sh`처럼 포트를 Docker에 맡기면 이 단계가 없다(실패한 실행의 50110 기록에 approver 줄이 없다).
- 원인: 이 PC의 Docker는 Docker Desktop(WSL2 통합)이고, 게시 포트는 WSL 배포판 안의 Docker Desktop 전달기(`docker-desktop-user-distro proxy`)가 `127.0.0.1:<포트>`로 연다. Docker가 무작위로 고른 포트가 그 순간 WSL 쪽에서 이미 쓰이고 있으면 전달기는 포트를 열지 못하고(`bind: address already in use`) 다시 시도하지 않는다. 그래도 `docker run`과 `docker port`는 성공하고 컨테이너 안 PostgreSQL도 준비되므로 컨테이너 안 확인은 통과한다. 그 컨테이너가 사는 동안 호스트 포트에는 듣는 소켓이 없어 연결이 모두 거절된다(`ECONNREFUSED`).
- 원인인지 증상인지 한 번 따져 봄:
  - PostgreSQL 시작 순서는 아니다. 공식 이미지의 임시 초기화 서버는 `listen_addresses=''`로 유닉스 소켓만 연다(`$V/d2/docker-entrypoint.sh` 297행). 그래서 컨테이너 안 `--host 127.0.0.1` 확인은 최종 서버가 TCP를 연 뒤에만 통과한다. PostgreSQL이 아직 준비되지 않은 동안 호스트가 받는 오류도 `ECONNRESET`이지 `ECONNREFUSED`가 아니다(위 726회).
  - 늦게 열리는 지연도 아니다. 실패한 실행에서는 포트 노출이 한 번 실패한 뒤 다시 시도되지 않았다. 따라서 globalSetup이나 스크립트에서 더 오래 기다려도 그 컨테이너로는 풀리지 않는다.
  - 그 순간 WSL 쪽에서 50110을 잡고 있던 소켓은 기록이 없어 밝히지 못했다. 연결이 거절됐으므로 듣는 소켓은 아니었다(듣는 소켓이었다면 연결이 그 소켓에 붙었다). WSL의 임시 포트 범위(32768~60999)가 Docker Desktop이 고른 포트(이번 측정 50827~65436)와 겹치므로, 잠깐 쓰인 로컬 연결의 임시 포트와 겹쳤을 가능성이 가장 높다(추론).

#### 바꾼 내용

- `scripts/test-db.sh`(공백을 무시하고 비교하면 41줄 추가, 지운 줄 0 — `$V/d2/e2-test-db-ignore-whitespace.diff`, 전체 diff `$V/d2/e2-test-db.diff`, 수정 전 사본 `$V/d2/before/`):
  - `host_port_answers`: 호스트 `127.0.0.1:<포트>`로 PostgreSQL SSLRequest 8바이트를 보내 한 바이트 응답(`N` 또는 `S`)을 1초 안에 받으면 성공이다. bash의 `/dev/tcp`만 쓰므로 새 의존성은 없다.
  - 컨테이너 시작과 두 단계 대기를 최대 3번 도는 반복으로 감쌌다. 컨테이너 안 확인(최대 60회, 기존 그대로)을 통과하면 호스트 응답을 10초까지 기다리고, 응답이 없으면 그 컨테이너를 지우고 새로 띄워 다른 포트를 받는다. 세 번 모두 실패하면 이유를 밝히고 `exit 1`로 끝낸다. 호스트 응답을 기다리는 동안 컨테이너가 멈추면 기존과 같은 문구로 끝낸다.
  - 오류 문구는 영어이고 비밀번호를 담지 않는다. EXIT·INT·TERM·HUP trap은 그대로다. 다시 띄울 때는 앞 컨테이너를 먼저 지우고, 같은 이름을 다시 쓰므로 지우지 못했다면 `docker run`이 이름 충돌로 실패해 EXIT trap이 정리한다.
- 고르지 않은 안: `test/global-setup.ts`의 대기를 늘리는 것. 실패한 실행에서 포트는 끝내 열리지 않았으므로 더 기다려도 소용이 없고, 컨테이너를 다시 띄울 수 있는 곳은 컨테이너를 만든 `test-db.sh`뿐이다. 정상 경로에서는 Vitest가 시작할 때 호스트 포트가 이미 응답하므로 globalSetup의 첫 시도가 통과한다. 그래서 `test/global-setup.ts`와 그 `@MX:NOTE`는 그대로 두었다.

#### 확인

| 확인 | 결과 | 증거 |
|---|---|---|
| `host_port_answers` 단위 확인(Docker 없이 네 가지 서버) | 닫힌 포트 실패 4ms, 답하지 않는 서버 실패 1004ms, 받자마자 끊는 서버 실패 3ms, `N` 응답 성공 2ms | `$V/d2/check-fn.log`(함수는 실제 파일에서 뽑았다, `$V/d2/fn.sh`) |
| 다시 띄우기 경로 | 첫 컨테이너만 PostgreSQL이 듣지 않는 컨테이너 포트(5433)를 게시하는 사본 → 안내 문구 1회 뒤 두 번째 컨테이너로 `Test Files 6 passed (6)`, `Tests 51 passed (51)`, `exit=0`, 15.3초, 남은 컨테이너 0 | `$V/d2/recover-run.log`, 사본과의 차이 `$V/d2/test-db-first-port-dead.diff`(저장소 경로·게시 포트 세 줄 변경, 한 줄 추가) |
| 포기 경로 | 세 컨테이너 모두 5433 게시 → 안내 2회와 최종 오류, Vitest 시작 0, `exit=1`, 35.1초, 남은 컨테이너 0 | `$V/d2/giveup-run.log` |
| `npm run test:db -- --coverage` 연속 5회 | 5번 모두 `exit=0`, `Tests 51 passed (51)`, 임계값 오류 0, 다시 띄우기 문구 0, 3.7~3.9초. 커버리지 합계 55.06/41.07/59.43/59.82로 기준값과 같다. 끝난 뒤 `pn-test-pg` 0개 | `$V/d2/e3-summary.txt`, `$V/d2/e3-run-1.log`~`e3-run-5.log` |
| AC-INFRA-005 (a) | `exit=0`, `3 passed \| 3 skipped (6)`, `35 passed \| 16 skipped (51)`, 경고 1회, 가짜 주소 조회 0 | `$V/d2/e4-005a-test-nodb.log` |
| AC-INFRA-005 (b) | `exit=1`, `Error: TEST_DATABASE_URL is required when CI=true: …` | `$V/d2/e4-005b-test-ci-nodb.log` |
| AC-INFRA-004 | `exit=0`, `6 passed (6)`, `51 passed (51)`, 남은 컨테이너 0, `afterAll` 파일 3개 | `$V/d2/e4-004-test-db.log` |
| 닿지 않는 주소(`127.0.0.1:1`, `CI=true npm test`) | `exit=1`, 5.0초(Vitest `Duration 5.12s`), `postgresql://probe:***@127.0.0.1:1/none`, 비밀번호 노출 0 | `$V/d2/e4-unreachable.log` |
| lint·타입 | `npx eslint scripts test` 지적 0, `npm run lint` `exit=0` `✖ 9 problems (0 errors, 9 warnings)`, `npm run typecheck` `exit=0`, `bash -n scripts/test-db.sh` `exit=0` | `$V/d2/e5-*.log` |
| 범위 | 보호 파일 13/13 `OK`. 전체 해시 비교의 FAILED는 M4와 같은 13개. 기준선 뒤 새 파일은 M4와 같은 12개(`scripts/test-db.sh`, `test/global-setup.ts` 포함)이고 사라진 파일은 0개. 커밋 0개 | `$V/d2/e6-*.txt` |

#### MX 태그

- 변경 없음. `test/global-setup.ts`의 `@MX:NOTE`가 설명하는 정책은 바뀌지 않았고, `scripts/test-db.sh`에는 M1처럼 MX 태그 대신 한국어 주석을 달았다(계획 §I.2의 다섯 태그 그대로).

#### 확인하지 못한 것

- 실제 충돌(무작위 포트가 WSL 쪽에서 쓰이는 포트와 겹침)은 측정 중 다시 일어나지 않아, 수정한 스크립트 안에서 그 경로를 직접 겪어 보지 못했다. 다시 띄우기 경로는 듣지 않는 컨테이너 포트를 게시한 사본으로, 호스트 확인 함수는 연결 거절을 포함한 네 경우로 따로 확인했다.
- 50110을 잡고 있던 WSL 쪽 소켓의 정체.
- 다른 환경(Linux 기본 Docker, macOS Docker Desktop, macOS의 bash 3.2)에서의 실행. 새 코드는 bash의 `/dev/tcp`를 쓰므로, 그 기능을 빼고 빌드한 bash에서는 호스트 확인이 늘 실패해 세 번 다시 띄운 뒤 오류로 끝난다.
- CI는 `test-db.sh`를 쓰지 않으므로(서비스 컨테이너와 상태 확인) 이번 수정의 영향을 받지 않는다.

## §E.3 Run-phase Audit-Ready Signal

- run_complete_at: 2026-12-01T10:22:04+09:00
- run_status: audit-ready
- 인수 기준: 1단계 15/15 통과(AC-INFRA-001~015). AC-INFRA-016은 첫 push 뒤 확인하는 2단계라 보류한다.
- 증거 폴더: `.moai/state/verify/d05795c5`
- D-2 대기 보강: 2026-12-01T10:54:29+09:00에 `scripts/test-db.sh` 수정과 자체 확인을 마쳤다(§E.2 `### D-2 대기 보강`). 오케스트레이터의 연속 3회 재확인과 최종 독립 검사는 아직이다.

## §E.4 Sync-phase Audit-Ready Signal

```yaml
sync_complete_at: 2026-12-01T16:35:13+09:00
sync_commit_sha: eae46b9bbc6335aca721537b902369bfe78d0dd7
sync_parent_sha: baa27a025714c7455062a41f804dab11ee161f13
sync_status: audit-ready
b12_self_test_a: "CHANGELOG.md 없음(grep exit 2) → 중복 0, 새로 만듦"
b12_self_test_b: "acceptance.md 고유 AC 16개 = CHANGELOG의 '인수 기준 16개'"
b12_self_test_c: "CHANGELOG에 적은 저장소 경로 14개 모두 있음(ls)"
changelog_entry_position: "CHANGELOG.md [Unreleased], 새 파일의 첫 항목"
frontmatter_status_transitions:
  spec.md: "in-progress → completed(implemented는 같은 sync 커밋 안에서 거침). updated는 2026-12-01 그대로"
  plan.md: "frontmatter 없음, 해당 없음"
  acceptance.md: "frontmatter 없음, 해당 없음"
  progress.md: "frontmatter 없음, 해당 없음"
canary_compliance_check: "해당 없음"
sync_audit: "PASS 92.3, 막는 결함 0건. 막지 않는 지적 N1~N4·N6은 반영했고, N5(sync 커밋 전 drift)는 close 커밋 제목으로 해소한다. 보고서 .moai/reports/sync-audit/SPEC-INFRA-001-sync-review-1.md"
```

- `sync_complete_at`과 `sync_audit`은 독립 검사를 마친 뒤 sync 커밋 직전에 채웠다. 커밋은 자기 SHA를 알 수 없으므로, `sync_commit_sha`는 sync 커밋에 자리 표시만 두고 바로 뒤 기록 커밋에서 채운다.
- 증거 폴더: `.moai/state/verify/70e428c1`(아래 `$S`).

### 인수 기준 최종 판정

- 1단계 15/15 통과(§E.3).
- 2단계 AC-INFRA-016 통과. `gh run list --workflow ci.yml --branch main --limit 1 --json headSha,status,conclusion` → `[{"conclusion":"success","headSha":"baa27a025714c7455062a41f804dab11ee161f13","status":"completed"}]`. 실행 46578330986의 `Verify`와 `Docker build` 잡이 모두 성공했다 — `$S/ac-infra-016.txt`, `$S/ci-run-46578330986.log`
- 합계 16/16(acceptance.md 기준).
- CI의 테스트(`Test Files 6 passed (6)`, `Tests 51 passed (51)`)와 커버리지(문장 55.06, 분기 41.07, 함수 59.43, 줄 59.82)가 로컬 기준값과 같다. acceptance.md §4의 "1점 이상 차이 나면 CI 측정값으로 하한을 고친다"는 일어나지 않았다.
- §E.3의 "오케스트레이터의 연속 3회 재확인과 최종 독립 검사는 아직이다"는 §F "미결 사용자 결정"의 D-2 재확인 기록과 최종 독립 검사 기록(sync-auditor PASS 87.9)으로 끝났다.

### sync 단계 확인 (2026-12-01)

| 확인 | 결과 | 증거 |
|---|---|---|
| lint(문서 반영 전, 오케스트레이터) | `npm run lint` exit 0, `✖ 9 problems (0 errors, 9 warnings)` | `$S/sync-lint.log` |
| 타입 검사(문서 반영 전, 오케스트레이터) | `npm run typecheck` exit 0 | `$S/sync-typecheck.log` |
| 테스트(문서 반영 전, 오케스트레이터) | `npm test` exit 0, `3 passed \| 3 skipped (6)`, `35 passed \| 16 skipped (51)` | `$S/sync-test.log` |
| lint(문서 반영 뒤) | exit 0, `✖ 9 problems (0 errors, 9 warnings)` | `$S/sync-b-lint.log` |
| README 검사(AC-INFRA-014 명령) | 아홉 패턴 모두 있음, `missing:` 0줄 | `$S/sync-b-readme.txt`, `$S/sync-b-readme-scripts.txt` |
| 보호 파일 | `sha256sum -c .moai/state/verify/d05795c5/baseline.sha256` 13/13 `OK` | `$S/sync-b-protected.txt` |
| SPEC lint | `moai spec lint .moai/specs/SPEC-INFRA-001/spec.md` → `No findings`, exit 0 | `$S/sync-b-spec-lint.txt` |
| 새로 적은 인용 | 경로 33개 모두 있음, 인용한 줄의 내용 확인 | `$S/sync-b-citations.txt` |
| 바뀐 파일 | 아래 "문서 동기화"의 12개, 스테이징 0 | `$S/sync-b-diff-stat.txt` |

- 오케스트레이터 확인: run 단계 독립 검사(`.moai/reports/sync-audit/SPEC-INFRA-001-run-review-1.md`, PASS 87.9) 뒤로 추적 소스 파일은 바뀌지 않았다.
- 의존성 점검 후속은 백로그 t4.

### MX 태그 검증 (sync 하위 단계)

- `git grep -nE "@MX:(NOTE|WARN|ANCHOR|TODO|DEBT)" -- . ':!.claude' ':!.moai' ':!CLAUDE.md'` → 5개(`test/setup.ts` WARN, `test/db.ts` ANCHOR, `test/global-setup.ts`·`vitest.config.ts`·`runtime/node/assistant.db.test.ts` NOTE). plan.md §I.2의 다섯 줄과 같다 — `$S/sync-b-mx.txt`
- `test/db.ts` ANCHOR를 가져오는 파일은 3개(notes·study·assistant DB 테스트)라 기준(`fan_in_anchor: 3`)을 채운다. WARN과 ANCHOR에는 `@MX:REASON`이 있고, 다섯 태그 모두 `[AUTO]`, 한국어 설명, `@MX:SPEC: SPEC-INFRA-001`을 단다.
- 보호 파일 13개의 `@MX:`는 0건이다. plan.md §I.3 후보 파일에는 달지 않았다.
- 추가·제거·갱신 0, 주의 필요 0.

### 계획과 실제의 차이 (sync 분석)

| 분류 | 내용 | 처리 |
|---|---|---|
| 범위 확장 | D-2로 `scripts/test-db.sh`에 호스트 포트 응답 확인과, 응답이 없으면 새 포트로 컨테이너를 다시 띄우는 반복(처음 띄우는 것까지 합쳐 최대 3번)이 들어갔다(계획 약 40줄, 실제 106줄). 사용자 결정 D-2 | 기본값 l과 맞는다. 본문 변경 없음 |
| 계획 밖 추가 | `npm install -D -E`가 간접 의존성 7개를 semver 범위 안에서 올렸다. 백로그 t3(D-1)이 생겼다. 계획 밖 파일은 0개다(§E.2 M4·D-2의 전체 해시 비교) | 두 빌드와 CI 통과 |
| 미룬 항목 | 새 코드 85% 게이트(로드맵 ②, U3), E2·E4·E6·E7·E9·E10·E11(t2), 경고 9건, 독립 검사 제안 F1~F7·F12(사용자 결정), Sites 출제 번호 사본과 `git archive` 경로(제외 범위) | 계획대로 |
| 구조 변화 | 새 폴더 `test/`, `.github/workflows/ci.yml`, 테스트 파일을 대상 옆에 두는 규칙(기본값 j). 커버리지 범위를 `app/{note,*-model}.ts`로 적었다(Vitest 5.1.2가 glob 없는 항목을 폴더로 바꾸기 때문이며, 측정 파일 집합은 기본값 k와 같다). 실행 주체를 general-purpose 에이전트로 바꿨다(§F) | 프로젝트 문서와 codemaps에 반영 |

- spec.md·plan.md·acceptance.md 본문을 바꿔야 할 차이는 없다.
- SPEC 본문의 `tech.md:NNN` 같은 줄 인용은 계획 단계 파일 기준이다. 이번 sync로 `tech.md`의 줄이 밀렸으므로, 그 인용은 `git show a6532b3:.moai/project/tech.md`로 본다. `product.md`는 줄 수가 그대로다.

### 문서 동기화

- 새 파일: `CHANGELOG.md`(`[Unreleased]`에 이 SPEC의 변경).
- 고친 파일: `README.md`(83행의 `moai gate` 안내), `.moai/project/product.md`, `.moai/project/structure.md`, `.moai/project/tech.md`, `.moai/project/codemaps/`의 `dependencies.md`·`entry-points.md`·`modules.md`·`overview.md`·`data-flow.md`, 이 SPEC의 `spec.md`(frontmatter `status`만)와 `progress.md`(§E.4만).
- codemaps는 다시 만들지 않았다. 운영 모듈 사이의 의존은 그대로이고, 운영 코드에서 테스트를 가져오는 곳이 없기 때문이다.
- 백업: `.moai/backups/sync-20261201T155437/`(git 제외).
- sync 보고서(로컬, git 제외): `.moai/reports/sync-audit/SPEC-INFRA-001-sync-report.md`, `.moai/reports/plan-html/SPEC-INFRA-001-sync.html`.

### CI 첫 실행 관찰

- 서비스 컨테이너 로그에 `FATAL: role "root" does not exist`가 5초마다 찍혔다(`$S/ci-run-46578330986.log` 880~883행). 인자 없는 `pg_isready` 상태 확인이 컨테이너의 OS 사용자 이름으로 접속하기 때문이며, 동작에는 영향이 없다. §E.2 M3 관찰 사항의 추론이 맞았고, 독립 검사 제안 F3과 같은 내용이다.
- `actions/checkout@v7`은 `3d3c42e5aac5ba805825da76410c181273ba90b1`, `actions/setup-node@v7`은 `949feb2413d6458794dcd2491c4babbbce0c15c1`로 풀렸다. 독립 검사 제안 F1(SHA 고정)에 쓸 수 있는 값이다.

### 후속

- 백로그: t2(disable 주석으로 남긴 곳의 코드 개선), t3(D-1 jsonb), t4(의존성 점검 후속).
- 독립 검사 제안 F1~F7·F12는 이번에도 반영하지 않았다(2026-12-01 사용자 결정).

## §G Run-phase Entry Gates

### Phase 1 Plan Audit Gate (2026-12-01, 세션 d05795c5)

- depends_on 사전 점검: spec.md frontmatter에 `depends_on`이 없어 통과
- audit_verdict: PASS
- audit_report: .moai/reports/plan-audit/SPEC-INFRA-001-review-2.md
- audit_score: 0.96 (Tier M 기준 0.80 이상)
- audit_cache_hit: true
- cached_audit_at: 2026-11-30T22:52:16+09:00
- plan_artifact_hash: 4dc798d2282628d3e13c98f51e2a00ba65131fdd200e0316471cf85c7360095e (`mcp__moai__audit_cache compute_hash`, 2026-12-01T00:02+09:00)
- 해시 대상 불변 근거: 해시 대상인 `spec.md`·`plan.md`·`acceptance.md`의 수정 시각이 모두 2026-11-30 22:42:10이고, 2회차 감사 보고서(22:52:16)보다 앞선다. `tasks.md`·`design.md`·`research.md`는 없다. 감사 당시의 해시는 기록되지 않아 수정 시각 순서로 판단했다.
- 판단: 세 조건(PASS, 점수 0.80 이상, 감사 뒤 해시 대상 변경 없음)을 모두 만족해 plan-auditor를 다시 부르지 않았다.
- 동시 세션 점검: 같은 폴더의 claude 프로세스 1개(이 세션, PID 755680). 세션 목록의 `73b1eb29`(PID 1349843)는 `kill -0` 실패로 종료 확인. 커밋 0개, 원격 브랜치 없음이라 `origin/main` 차이 비교는 할 수 없다(plan.md §C C-1).

### Implementation Kickoff Approval (2026-12-01T00:05+09:00)

- 결정: run 시작 승인("시작해 주세요"). plan.md를 이번 run의 실행 계획으로 확정한다(run 단계 Phase 5 계획과 결정점 1은 plan 단계 산출물과 2026-11-30 결정점 1 승인으로 갈음).
- 진행 방식: 자율 진행("끝까지 이어서"). M1→M4를 이어서 진행하고, 멈춤 조건 S1~S6이나 오케스트레이터 재확인 실패가 생기면 그 자리에서 멈추고 묻는다. `/moai goal`은 걸지 않는다(오케스트레이터가 세션 안에서 마일스톤을 잇는다).
- 커밋 정책: 에이전트는 커밋·스테이징·push를 하지 않는다. 첫 커밋은 1단계 인수 뒤 사용자가 한다(OI-12 = B, plan.md §D 7).

## §F Phase 4 Mode Selection

Decision: serial (`--solo` 강제, 근거는 아래)

### 입력값

- tier: M (`spec.md` frontmatter)
- harness level: standard (자동 판정: 파일 4개 이상·여러 영역. thorough 조건인 보안·결제 키워드, critical 우선순위, auth·payment·migration·public_api 영역은 없음)
- scope: 새 파일 12개, 수정 파일 12개, `package-lock.json`(plan.md §F.6)
- domain count: 6(테스트 환경, lint·화면 주석, CI, Docker, PostgreSQL, 문서)
- file language mix: TypeScript(설정·테스트), 셸(`scripts/test-db.sh`), YAML(CI·compose), Markdown(README), ignore 파일
- concurrency benefit: 낮음(코딩 중심, 마일스톤 순서 의존 M1→M2→M3→M4)
- 실행 플래그: `--solo`(serial 강제)
- Agent Teams: 요청 없음

### 모드 평가

| 모드 | 판정 | 이유 |
|---|---|---|
| direct | 선택 안 함 | 파일 24개, 사소한 변경이 아니다 |
| serial | **선택** | `--solo` 강제, 코딩 중심 작업, 마일스톤 순서 의존 |
| fanout | 선택 안 함 | 조사 중심이 아니고 코딩 중심이다. `--solo`와도 맞지 않는다 |
| sweep | 선택 안 함 | 한 가지 기계적 변환이 아니다. Workflow 사용 동의도 없다 |
| agent-team | 선택 안 함 | 명시 요청 없음 |

Decision: serial (규모 표: Full Pipeline 묶음, 파일 24개·영역 6개)

### 근거

`--solo`가 serial을 강제하고, 작업도 코딩 중심이라 serial이 맞다(코딩 작업은 병렬로 나눌 수 있는 부분이 적다는 Anthropic 지침). 마일스톤마다 manager-develop 하나를 순서대로 부르고, 마일스톤 사이에 오케스트레이터가 증거를 다시 읽고 확인한다. 쓰기 권한이 있는 에이전트를 둘 이상 동시에 돌리지 않는다.

### 단계 처리 기록

- Phase 2(메모리 보호): `quality.yaml` `memory_guard.enabled: false`라 건너뜀
- Phase 3(언어): TypeScript(`package.json`의 `typescript` 5.9.3) → `.claude/rules/moai/languages/typescript.md` 자동 적용
- Phase 5·결정점 1: plan 단계 `plan.md`(plan-auditor PASS 0.96, 결정점 1 승인 2026-11-30)와 시작 승인으로 갈음
- Phase 6: `tasks.md`는 만들지 않는다. plan-audit 해시 대상이라 만들면 감사 캐시가 깨진다. Drift Guard는 plan.md §F.6 변경 목록을 계획 파일 목록으로 쓴다
- Phase 7: 인수 기준 16개를 작업 목록에 등록
- Phase 8: 새 파일 스텁을 따로 만들지 않고 각 마일스톤에서 만든다. 기준선은 M1 사전 점검(plan.md §C C-3~C-5, §E.1)이 남긴다
- Phase 9: 고칠 기존 파일 12개의 `@MX:` 태그 0건(`grep -c '@MX:'`) → MX 문맥 지도는 비어 있음
- Phase 10: standard라 건너뜀
- 증거 폴더: `V=.moai/state/verify/d05795c5`
- 실행 주체 조정(2026-12-01): `manager-develop` 생성이 실패했다(`Failed to resolve base branch "HEAD": git rev-parse returned no commit for HEAD`). 원인은 `.claude/agents/moai/manager-develop.md` frontmatter의 `isolation: worktree`로, 커밋 0개 저장소에서는 worktree를 만들 수 없다. 첫 커밋을 앞당기거나(OI-12 = B 위반) 에이전트 정의를 고치는 대신, `general-purpose` 에이전트에 manager-develop 역할 지시와 같은 Section A~E 지시문을 넣어 기본 체크아웃에서 실행한다. 쓰기 에이전트는 한 번에 하나만 둔다.

### M1 오케스트레이터 재확인 (2026-12-01T08:54+09:00)

- AC-INFRA-005 (a) `exit=0`, `Test Files 3 passed | 3 skipped (6)`, `Tests 35 passed | 16 skipped (51)`, 경고 1회 (`$V/orch-m1-nodb.log`)
- AC-INFRA-005 (b) `exit=1`, `Error: TEST_DATABASE_URL is required when CI=true: …` (`$V/orch-m1-ci-nodb.log`)
- AC-INFRA-004·007·008 `npm run test:db` `exit=0`, `Test Files 6 passed (6)`, `Tests 51 passed (51)`, 남은 `pn-test-pg` 0개 (`$V/orch-m1-db.log`)
- AC-INFRA-003(M1 몫) `vitest/5.1.2`, `5.1.2 5.1.2`, `vite.config` 0, `ignored=0`, `environment: "node"`, `include` 명시. ESLint·`.dockerignore` 하위 확인은 M2·M3 대기
- 보호 파일 13/13 OK, 커밋 0개, 전체 해시 비교 FAILED는 `.gitignore`·`package-lock.json`·`package.json`뿐, 새 파일 11개 모두 §F.6 M1 줄
- 새 파일 lint 0건(`$V/orch-m1-lint-new.log`), `tsc --noEmit` 진단은 기준선과 같은 TS2305 4건(`$V/orch-m1-tsc.log`)
- jsonb 관찰의 근거 줄 확인: `node_modules/postgres/src/types.js:205-206`(jsonb 기본 직렬화기 등록), `node_modules/drizzle-orm/postgres-js/driver.js:21-22`(drizzle 초기화 때 114·3802 직렬화기를 그대로 넘기는 함수로 교체)

### 미결 사용자 결정

- D-1 도우미 일괄 저장의 `notes.blank_answers` jsonb 문자열 저장(§E.2 M1 "주의", `$V/probe-jsonb.log`): 지금 고칠지, SPEC-ASSIST-001이나 후속 카드로 넘길지. 보호 파일·SPEC-ASSIST-001 범위라 M2~M4와 독립이다. 자율 진행 선택에 따라 M4 뒤 최종 보고에서 다른 확인 사항과 묶어 묻는다.
- M2 위임 중단(2026-12-01): M2 에이전트가 사전 점검 직후 API 오류로 종료됐다(`API Error: Opus 5.5's safeguards flagged this message`, Details `[reasoning_extraction]`, Request ID `req_011Cha26ZGfKnoogpLYSKwAd`). 결과 보고는 없었다. 읽기 전용 확인 결과 바뀐 파일은 M1의 `.gitignore`·`package-lock.json`·`package.json`뿐이고, 화면 파일 6개·`eslint.config.mjs`·`lint` 스크립트는 그대로다(보호 파일 13/13 OK, 커밋 0개, `$V/m2-pre-lint.log`만 남음). 재개 방식은 사용자에게 묻는다.
- M2 재시도 완료와 오케스트레이터 재확인(2026-12-01): `npm run lint` `exit=0`, `✖ 9 problems (0 errors, 9 warnings)`(exhaustive-deps 5, no-img-element 4, `$V/orch-m2-lint.log`). disable 주석 13줄·형식 13/13(`$V/orch-m2-disable.txt`). 화면 diff 추가 14줄(주석 13 + import 1)·삭제 1줄(옛 import), 코드 변경은 `app/glossary.tsx` import 한 줄뿐(`$V/orch-m2-ui.diff`). `no-unused-vars` 옵션 객체 24행이 예외 객체 28행보다 앞. `npm test` `exit=0`(35 passed, 16 skipped). 보호 파일 13/13 OK, 커밋 0개, 바뀐 파일 10개·새 파일 11개로 계획 범위 안. 편집기의 `FormEvent`·`returnValue` deprecated 힌트는 기준선 사본과 사용 횟수가 같아(10·1) 기존 코드의 것이다.
- M3 완료와 오케스트레이터 재확인(2026-12-01): AC-INFRA-010 `ci.yml` 머리 주석·트리거 3종·`permissions: contents: read`·`secrets.` 0·`checkout@v7`/`setup-node@v7`(24, npm 캐시)·`timeout-minutes: 15`·단계 순서 62<65<69<73<76<80(verify 잡 안)·`postgres:18-bookworm`·`--health-cmd pg_isready`·`TEST_DATABASE_URL`, `check-ignore exit=1`. AC-INFRA-012 빌드 2회 `exit=0`·컨텍스트 검사 0줄·비밀 패턴 3·push/login 0·두 이미지 삭제(`$V/orch-m3-docker-*.log`, `$V/orch-m3-docker-ctx.txt`). AC-INFRA-013 이미지 참조 모두 `postgres:18-bookworm`·볼륨 `postgres_data:/var/lib/postgresql`·`pn-verify-pg18` `up --wait` `exit=0`·`server_version` `18.7 (Debian 18.7-1.pgdg12+5)`·`down -v` 뒤 볼륨 0. AC-INFRA-014 항목 모두 있음·`missing:` 0·경고 3곳(63·65·77행). AC-INFRA-003 `.dockerignore:47-48`로 전체 통과. 회귀: lint `exit=0` 9 warnings, `npm test` 35 passed/16 skipped. 보호 파일 13/13, 바뀐 파일 13개·새 파일 12개 모두 §F.6 목록 안, 커밋 0개, 우리 컨테이너 0개.
- M3 중 다른 프로젝트 컨테이너 `landing-test-db-c1-test-db-1`이 사라졌다는 에이전트 보고 조사: M3 에이전트 명령 가운데 `landing`을 언급한 것 0개, `prune` 0개, 삭제 대상은 `problem-notebook:infra-001`·`pn-infra-ctx`와 README 절차 검증 볼륨뿐. 그 컨테이너는 `landing-v2-admin-backend/tests/db/compose.yaml` 정의이고, 같은 폴더의 별도 claude 세션(PID 4281)이 작업 중이며, 2026-12-01 09:51:37에 다시 생성돼 healthy 상태다. 이 SPEC의 작업이 원인이라는 근거는 없다.
- 남은 scratch 파일(M3 에이전트의 `rm`이 Claude Code 안전 검사에 막힘): 세션 scratchpad의 `notebook-pg17.sql`, `notebook-pg17-2.sql`(검증용 해시·표본 행), `oldvol.out`, `restore.out`. 삭제 여부는 최종 보고에서 사용자에게 알린다.
- M4 위임 중단과 재개(2026-12-01): 10:04 무렵 Claude Code 프로세스가 끝나 M4 에이전트가 보고 없이 멈췄다. 읽기 전용 확인 결과 기준값 측정과 임계값 설정까지 끝났고, 하한 확인 실행은 시작 직후 끊겼으며(`$V/coverage.log` 0바이트), 재현(AC-INFRA-011)은 시작 전이었다(`node_modules` 정상, 남은 컨테이너 0). 같은 에이전트를 이어서 실행해 M4를 마쳤다.
- M4 완료와 오케스트레이터 재확인(2026-12-01): 재현 2~7단계를 같은 순서로 다시 돌렸다(`npm ci`와 생성물 삭제는 에이전트 기록 `$V/repro-summary.txt`로 확인). lint `exit=0`(9 warnings), typecheck `exit=0`, build:node `exit=0`, build `exit=0`, 마지막 typecheck `exit=0`·TS2305 0건(`$V/orch-m4-*.log`). 임계값 59/59/41/55가 `$V/coverage-baseline.json` 내림값과 같다. AC-INFRA-015: 카드 `t2` 있음, progress.md·plan.md grep 결과 있음. §E.3 `run_status: audit-ready`. MX 태그 5개(계획 §I.2와 같음), 보호 파일 태그 0, 보호 파일 13/13, 커밋 0개.
- 오케스트레이터 재확인에서 나온 불안정 실행: 첫 `npm run test:db -- --coverage`가 `exit=1`이었다. `Cannot connect to TEST_DATABASE_URL (…127.0.0.1:50110…) after 10 attempts: connect ECONNREFUSED`로 테스트 0개, 커버리지 0%라 하한 4개가 걸렸다(`$V/orch-m4-4-testdb-cov.log`). 곧바로 다시 돌린 실행은 `exit=0`, 6 files·51 tests, 커버리지 59.82/59.43/41.07/55.06이었다(`$V/orch-m4-4b-testdb-cov.log`). 이 실행의 커버리지로 AC-INFRA-006 `uncovered=0`(`$V/orch-m4-uncovered-b.txt`). `scripts/test-db.sh`는 컨테이너 안 `pg_isready --host 127.0.0.1`을 최대 60초 기다리지만, 실패한 실행에서는 그 뒤에도 호스트의 게시 포트 연결이 globalSetup의 10회×500ms 동안 거절됐다. 원인(WSL2 포트 전달 지연 등)은 확인하지 못했다. CI는 서비스 컨테이너 상태 확인을 거쳐 영향이 없다.
- D-2(새 미결 결정): 이 불안정을 지금 고칠지(M1 새 파일 `scripts/test-db.sh`·`test/global-setup.ts`의 대기 보강), 위험으로 기록하고 넘어갈지. 오케스트레이터 재확인이 한 번 기준에 못 미쳤으므로 진행 방식(자율 진행이되 재확인 실패 시 멈춤)에 따라 지금 묻는다.
- D-2 사용자 결정(2026-12-01): "지금 고치기". `scripts/test-db.sh`·`test/global-setup.ts`의 대기를 보강한다. 순서는 재현·원인 확인 → 수정 → `npm run test:db -- --coverage` 연속 3회 통과를 오케스트레이터가 재확인 → 최종 독립 검사.
- D-2 수정 완료와 오케스트레이터 재확인(2026-12-01): 원인은 대기 부족이 아니라 Docker Desktop(WSL2)이 무작위 게시 포트를 열지 못하고 다시 시도하지 않은 것(`failed to expose port: listen tcp4 127.0.0.1:50110: bind: address already in use`, `$V/d2/dd-failed-run-50110.txt`). `scripts/test-db.sh`만 고쳤다(호스트 포트 SSLRequest 응답 확인, 응답이 없으면 새 포트로 컨테이너 재시작 최대 3회). `test/global-setup.ts`는 바뀌지 않았다(`$V/d2-before.sha256` OK). 오케스트레이터 재확인: `npm run test:db -- --coverage` 연속 3회 모두 `exit=0`·51 passed·임계값 오류 0·재시작 0, 커버리지 55.06/41.07/59.43/59.82(`$V/orch-d2-run1..3.log`), AC-INFRA-004 형태 `exit=0`, 남은 컨테이너 0, `bash -n` OK, 보호 파일 13/13, 커밋 0개.
- 보안 경고 확인: MoAI Security Guardian의 `hardcoded-secret (critical) line 21`은 `scripts/test-db.sh:21`의 `password="$(od -An -tx1 -N16 /dev/urandom …)"`(실행마다 무작위 생성)로, 하드코딩된 비밀값이 아니다. SPEC 파일의 고정 비밀번호 문자열은 계획에서 승인한 CI 서비스용 일회용 값 `ci-throwaway`(`.github/workflows/ci.yml:37`, `:50`)뿐이다.
- 최종 독립 검사(Phase 16·17, 2026-12-01): sync-auditor 판정 PASS, 가중 조화평균 87.9(기능 95, 보안 92, 품질 72, 일관성 90). 막는 결함 0건. 품질 차원은 프로필의 커버리지 85% 문구 기준 FAIL이나 필수 차원이 아니고 SPEC이 85% 게이트를 미뤘다(U3). 1단계 AC 15/15 PASS(대부분 재실행). 제안 F1~F7·F12, 범위 밖 F9~F11·F13·F14. 보고서는 오케스트레이터가 `.moai/reports/sync-audit/SPEC-INFRA-001-run-review-1.md`에 옮겨 저장(에이전트 정의상 sync-auditor는 파일을 만들지 않음). 감사 출력 `$V/audit-sa1/`. 검사 뒤 보호 파일 13/13, 커밋 0개, Docker 잔여물 0.
- M3가 남겼다고 보고한 scratch 덤프 파일 4개는 프로세스 재시작 뒤 세션 scratchpad에 없음(목록에 `specrecon`만 남음). 추가 조치 필요 없음.
- 최종 사용자 결정(2026-12-01): D-1은 백로그 카드 `t3`로 남겼다(`moai todo` 확인, queued; 원인·근거 줄·재현 기록 경로·보호 파일 관계 포함). 독립 검사의 막지 않는 제안(F1~F7, F12)은 반영하지 않고 기록만 둔다. sync 단계나 후속 작업에서 고른다(전체 목록 `.moai/reports/sync-audit/SPEC-INFRA-001-run-review-1.md`).
- run 1단계 종료: 다음은 사용자의 첫 커밋(OI-12 = B, §E.2 M4 "첫 커밋 준비 점검표") → `git push origin main` → AC-INFRA-016 확인 → `/moai sync SPEC-INFRA-001`.
