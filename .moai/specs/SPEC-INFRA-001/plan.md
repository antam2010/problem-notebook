# SPEC-INFRA-001 구현 계획

> - SPEC: SPEC-INFRA-001 · Tier M · `development_mode: ddd` · Route A(`main` 직접 push, green CI로 단계 전환)
> - 작성: manager-spec, 2026-11-30. 결정점 1에서 승인된 Phase 8 계획 초안(`.moai/state/verify/6a973927/plan-draft.md`)을 옮겼다.
> - 근거 표기: `path:line`은 저장소 루트 기준이다. "조사 §n"은 `.moai/state/verify/6a973927/research/research_md.md`의 절이다. `.moai/state/verify/`는 git 제외 대상이라 이 PC에만 있다. SPEC-ASSIST-001은 다른 세션이 고치고 있어 줄 번호 대신 결정·조건·가정 식별자로 인용한다.
> - 일정 추정은 쓰지 않는다. 마일스톤은 우선순위와 순서로만 적는다.
> - 미결 표시는 없다. 미결이던 항목은 모두 기본값으로 정해 spec.md §2.4에 올렸고, 결정점 1에서 확정됐다.

## §A 맥락

### A.1 목표

spec.md §1.2와 같다. lint 0건, 여섯 대상의 동작 고정 테스트와 커버리지 하한, 두 빌드까지 확인하는 CI, Docker 빌드 컨텍스트 정리, PostgreSQL 18 통일을 한 번에 갖춘다.

### A.2 순서의 원칙 (DDD)

- 여섯 고정 대상(`parseProblemPaste`, `validAnswers`, `previewProposal`, 문제 수정·삭제의 revision 409 흐름, 시험 출제 번호 검사, 도우미 일괄 저장)은 이 SPEC에서 고치지 않는다.
- 운영 코드에 닿는 변경은 M2의 disable 주석 13곳과 `app/glossary.tsx` 3행 import 한 줄뿐이고, 그 전에 M1이 대상 동작을 고정한다.
- 바뀔 가능성이 큰 결정은 spec.md §2에 그 순서대로 있다. 이 계획 안에서 실행 중 달라질 가능성이 가장 큰 것은 M1의 테스트 DB 준비(기본값 l)와 일괄 저장 테스트의 결과(멈춤 조건 S1)이고, 가장 기계적인 것은 M2의 주석 작업이다.

### A.3 지금 상태

| 항목 | 값 | 근거 |
|---|---|---|
| git | 커밋 0개, 원격 `origin`에 브랜치 없음 | `git ls-remote --heads origin` 결과 없음 |
| lint | 26건. 오류 11(`react-hooks/set-state-in-effect` 7, `@next/next/no-html-link-for-pages` 4), 경고 15(`@next/next/no-img-element` 6, `react-hooks/exhaustive-deps` 5, `@typescript-eslint/no-unused-vars` 4) | `lint.log:153`, 규칙 이름별 집계 |
| 타입 검사 | Node 빌드 뒤 exit 0, Sites 빌드 뒤 TS2305 4건 | `.moai/state/verify/bf7c1846/summary.txt:1-2`, `.moai/state/verify/6a973927/typecheck.log:1-4` |
| 테스트·CI | 없음 | — |
| compose `db` | `postgres:17-bookworm`, 볼륨 `/var/lib/postgresql/data` | `compose.yaml:20`, `:26` |
| 개발 방식 | `ddd` | `quality.yaml:4` |
| 백로그 | t1(AI 입력 모듈 설계), t2(이 SPEC 후속) | `moai todo` |

### A.4 Epic

독립 SPEC이다. 로드맵 ①에 해당하고, 로드맵 ②(로그인·세션, Playwright)와 SPEC-ASSIST-001의 run 단계가 이 SPEC 뒤에 온다.

## §B 알려진 문제와 처리

### B.1 계획 단계에서 직접 확인한 사실 (F1~F16)

| # | 사실 | 근거 | 처리 |
|---|---|---|---|
| F1 | npm `vitest`의 `latest`는 5.1.2다(`beta` 5.1.0-beta.1, `rc` 5.0.0-rc.4). | `npm view vitest dist-tags --json` | 5.1.2 정확 고정(REQ-INFRA-004) |
| F2 | vitest 5.1.2의 engines는 `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0`, `vite` peer는 `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0`이다. | `npm view vitest@5.1.2 engines peerDependencies --json` | CI Node 24. 저장소의 Vite 8.0.13은 peer 범위 안 |
| F3 | `@vitest/coverage-v8` 5.1.2의 peer는 `vitest: "5.1.2"`(같은 판 고정)이고 `@vitest/browser`는 선택 peer다. | `npm view @vitest/coverage-v8@5.1.2 peerDependencies peerDependenciesMeta --json` | 두 패키지를 같은 판으로 정확 고정 |
| F4 | `actions/checkout@v7`은 `using: node24`, `fetch-depth` 기본값 1이다. `actions/setup-node@v7`은 `using: 'node24'`이고 `cache` 입력이 npm을 받는다(기본값 없음). | 두 저장소의 `v7/action.yml` | 두 액션과 `cache: npm`을 쓴다. `fetch-depth` 1은 85% 게이트를 로드맵 ②로 미루는 근거 가운데 하나(§H.2) |
| F5 | Next 16.3.4에 `next typegen` 명령이 있고, 이 명령은 `.next/types/routes.d.ts`와 `.next/types/validator.ts`를 다시 쓴다. | `node_modules/next/dist/bin/next:197`, `node_modules/next/dist/cli/next-typegen.js:101-102`, `:128-129` | `npm run typecheck` = `next typegen && tsc --noEmit`(기본값 m) |
| F6 | vinext 1.0.0-beta.5에서 경로 타입을 쓰는 `generateRouteTypes`를 부르는 곳은 `vinext typegen` CLI 하나뿐이고, Sites 빌드 스크립트는 `vinext build`를 부른다. | `node_modules/vinext/dist/cli.js:10`, `:490`; `scripts/run-framework.mjs:18-23` | Sites 빌드 쪽 기록자 후보를 좁혔다. 확인은 AC-INFRA-011의 수정 시각 기록 |
| F7 | `.next/types/routes.d.ts`는 17:35, `validator.ts`는 15:20에 기록돼 있다. 17:35에 무엇이 썼는지는 모른다. | `ls -la .next/types` | 미확인으로 남긴다. AC-INFRA-011이 (6) 전후의 수정 시각을 기록한다 |
| F8 | `/moai gate` 문서는 TypeScript 프로젝트에서 `tsc --noEmit`, `eslint`, `vitest run`을 돌린다고 적고, pre-commit 훅이 `moai gate`를 부른다. CLI가 실제로 돌리는 명령은 실행하지 않아 모른다. | `.claude/skills/moai/workflows/gate.md:55`, `.git/hooks/pre-commit:64-65` | AC-INFRA-011이 같은 명령을 미리 확인한다. run 단계에서 한 번 관찰해 기록한다(R5) |
| F9 | `.openai/hosting.json`은 git 제외 대상이 아니고(종료 코드 1), `.vitest/`도 아직 제외되지 않는다(1). `coverage/`는 제외된다(0). | `git check-ignore -q <path>` | `.gitignore`에 `/.vitest/`를 더한다. `hosting.json`은 커밋한다(AC-INFRA-010) |
| F10 | lint가 지적한 13곳(오류 11, `<img>` 경고 2)이 지금 소스의 줄과 맞다. E8·E9·E10과 `<img>` 두 곳은 JSX 자식 위치이고, E11은 삼항 연산자 안이다. | 각 파일의 해당 줄 | M2의 주석 형식 표 |
| F11 | 도우미 POST의 commit 경로는 저장 실패를 409로 바꾼다(receipt가 이미 있으면 예외). "지금 동작"을 그대로 고정하면 SQL 고장이 정상 409처럼 고정될 수 있다. | `runtime/assistant-service.ts:97-104` | 기본값 q, 멈춤 조건 S1 |
| F12 | `assistant_drafts.state`는 `text`, `exam_questions.position`은 `integer NOT NULL`이다. | `drizzle-postgres/0001_assistant_drafts.sql:4`, `drizzle-postgres/0000_zippy_carnage.sql:15` | 형 없는 파라미터가 형 추론에 실패할 수 있는 지점이다(R1). 정상 경로 테스트로 판정한다 |
| F13 | `quality.yaml`의 `development_mode`는 이미 `ddd`다. 로드맵 ① 권장안의 하나(`product.md:94`)는 이미 반영돼 있다. | `.moai/config/sections/quality.yaml:4` | 변경 없음 |
| F14 | 이 PC의 Docker는 29.9.1, Docker Compose는 v5.6.0이다(`up --wait` 사용 가능). | `docker --version`, `docker compose version` | AC-INFRA-013이 `up --wait`를 쓴다 |
| F15 | `eslint.config.mjs`는 `components/ui/**`와 `hooks/use-mobile.ts`에서 `no-unused-vars`를 끈다. flat config는 뒤 항목이 앞 항목을 덮으므로, 새 옵션 객체가 이 예외 뒤에 오면 예외가 무너져 경고가 늘어난다. | `eslint.config.mjs:16-25` | 옵션 객체를 예외 앞에 둔다. AC-INFRA-002가 순서를 확인한다 |
| F16 | `study`의 `write()`는 출제 번호 검사보다 먼저 `getDb()`를 부른다. 그래서 400 경로를 확인할 때도 `DATABASE_URL`이 있어야 한다(postgres.js는 지연 연결이라 실제 접속은 없다). | `runtime/node/study.ts:56`, `:84-85`; `db/postgres/index.ts:7-17` | 출제 번호 400 경로도 DB 테스트 파일에 둔다 |

### B.2 조사 갈래 간 모순 (C1~C6)

| # | 모순 | 처리 |
|---|---|---|
| C1 | E9·E10 홈 링크를 `<Link>`로 바꾸면 동작이 바뀌는가(prefetch 차이는 미확인) | 바꾸지 않는다(U2). disable 주석을 달고 코드 개선은 카드 `t2`로 넘긴다 |
| C2 | `no-html-link-for-pages`가 `href={"/"}`도 검사하는가 | 그런 표기를 우회 코드로 금지하므로(REQ-INFRA-003) 판단할 필요가 없다 |
| C3 | effect가 부르는 함수 안에서 `await` 뒤에 하는 setState도 잡히는가 | `lint.log`가 E1·E5를 오류로 기록했으므로 그대로 disable 주석 대상이다. E5는 146행 한 곳뿐이다 |
| C4 | Vitest 설정에서 `vite.config.ts`를 써도 되는가 | 독립 `vitest.config.ts`를 쓰고 `vite.config.ts`는 고치지 않는다(보호 파일). 이 방식으로 돌지 않으면 S3 |
| C5 | 핸들러 테스트에서 무엇을 mock하는가 | DB 테스트 파일마다 최상위에서 `runtime/node/auth`를 mock한다. `next/server`가 문제를 일으킬 때만 같은 파일 최상위에서 `after`만 대신한다 |
| C6 | E11의 href 표기 | 소스는 `href="/lecture/new"`(끝 슬래시 없음). 주석 위치에만 관계하므로 따로 처리하지 않는다 |

### B.3 교차 공백 (G1~G5)

| # | 공백 | 처리 |
|---|---|---|
| G1 | lint 수정이 동작을 보존한다는 근거가 없다 | 오류는 모두 disable 주석으로 처리하고(U2), 바뀌는 코드 줄은 import 한 줄뿐이다. 기준선 사본과의 diff로 확인한다(AC-INFRA-002) |
| G2 | `.vitest/` 출력 폴더 | `.gitignore`, ESLint, `.dockerignore`에서 모두 뺀다(REQ-INFRA-004) |
| G3 | pre-commit `moai gate`와 테스트 DB | 로컬은 주소가 없으면 경고하고 DB 테스트만 건너뛰고, CI는 실패한다(REQ-INFRA-006). `TEST_DATABASE_URL`을 따로 두어 개발 DB를 지킨다(REQ-INFRA-005) |
| G4 | pre-commit `moai gate`와 생성 타입 충돌 | `npm run typecheck`(기본값 m), README 안내, 첫 커밋 점검표(M4) |
| G5 | 커버리지 목표 85%와 여섯 대상 범위 | 래칫 하한(U3). 85% 요구는 로드맵 ②부터 켠다(§H.2) |

### B.4 위험과 대응 (R1~R15)

| # | 위험 | 가능성 | 영향 | 대응 |
|---|---|---|---|---|
| R1 | 일괄 저장 SQL이 PostgreSQL 18에서 실패한다(한 번도 실행된 적 없음, 형 없는 파라미터) | 중간 | 높음 | 정상 경로를 먼저 확인하고(기본값 q), 실패하면 S1로 멈춘다 |
| R2 | Vitest 5.1.2가 이 저장소(Vite 8.0.13, ESM, `next/server` import)에서 바로 돌지 않는다 | 낮음~중간 | 중간 | 독립 설정을 쓰고, 문제가 된 모듈만 파일 최상위에서 대신한다. `vite.config.ts` 수정이나 메이저 판 변경이 필요하면 S3 |
| R3 | 주석 위치 실수(JSX 안 `//`, E5 중복)로 lint 개수가 달라진다 | 중간 | 낮음 | M2 형식 표를 따른다. AC-INFRA-001이 정확한 9건을 요구한다 |
| R4 | flat config 순서 실수로 `components/ui/**`에 `no-unused-vars`가 다시 켜진다 | 중간 | 중간 | 옵션 객체를 예외 앞에 둔다(F15). AC-INFRA-002가 순서를 확인한다 |
| R5 | pre-commit `moai gate`가 맨 `tsc`를 돌려 Sites 빌드 뒤 커밋이 막힌다 | 중간 | 낮음 | `npm run typecheck`, README, 첫 커밋 점검표. CLI 동작은 run 단계에서 한 번 관찰해 기록한다 |
| R6 | 커버리지 하한이 부분 실행이나 DB 없는 로컬 실행에서 실패한다 | 높음(예상된 동작) | 낮음 | 하한은 전체 실행 전용이라고 README에 적는다. pre-commit 경로(`vitest run`)는 커버리지를 켜지 않는다 |
| R7 | Node 부 판 차이로 CI 커버리지가 기준보다 조금 낮게 나온다 | 낮음 | 중간 | 정수 내림으로 흡수한다. AC-INFRA-016 단계에서 CI 값으로 맞출 수 있게 근거를 남긴다 |
| R8 | 첫 push 전에는 GitHub에서 워크플로를 돌릴 수 없다 | 확실 | 중간 | 두 단계 인수, 선택적 actionlint, AC-INFRA-016 |
| R9 | 서비스 컨테이너가 healthy가 되기 전에 테스트가 시작된다(문서에 보장 없음, 조사 §4.7) | 낮음 | 중간 | health 옵션과 globalSetup의 짧은 연결 재시도 |
| R10 | `.dockerignore`가 `next build`에 필요한 파일을 뺀다(TS2307) | 낮음 | 중간 | 남김 목록을 명시하고 AC-INFRA-012가 유지 항목을 검사한다 |
| R11 | 다른 PC에 PostgreSQL 17 볼륨이 남아 있다 | 중간 | 중간(그 PC 한정) | README 안내. 이 PC에는 볼륨이 없다(U1) |
| R12 | 같은 작업 트리에서 SPEC-ASSIST-001 세션과 겹친다 | 낮음 | 중간 | ASSIST의 run은 이 SPEC이 끝난 뒤다(SPEC-ASSIST-001 plan.md §C C-1). 보호 파일 해시, 이 SPEC의 사전 점검 C-1 |
| R13 | DB 테스트 연결 수(파일당 최대 5 × 워커 수) | 낮음 | 낮음 | DB 테스트 파일은 3개뿐이다. 넘치면 `maxWorkers`를 줄인다 |
| R14 | Tier M 파일 수 지침을 넘는다(24개) | 확실 | 낮음 | 요구사항과 인수 기준은 한도 안이다. 수정 파일 6개는 주석뿐이다 |
| R15 | MoAI 템플릿 갱신이 `.claude/` 파일의 lint 결과를 바꿔 경고 상한을 깬다 | 낮음 | 중간 | 기본값 o로 `.claude/**`, `.moai/**`를 lint에서 뺀다(결정점 1에서 수락) |

## §C 사전 점검 (run 단계 시작 전)

| # | 점검 | 확인 방법 | 실패하면 |
|---|---|---|---|
| C-1 | 다른 세션과 겹치지 않음 | 오케스트레이터의 Pre-Spawn Sync Check. 원격에 브랜치가 없어 `origin/main`과의 차이는 볼 수 없으므로 `moai session list` 결과로 판단한다 | 격리하거나 기다린다 |
| C-2 | 도구 | `node -v`(v24), `npm -v`, `docker --version`, `docker compose version`(`--wait` 지원) | 사용자에게 보고한다 |
| C-3 | lint·타입 기준선 | `npm run lint`(오류 11·경고 15 재현), `npx tsc --noEmit`(지금 생성 타입 상태 그대로) 출력을 `$V/baseline-*.log`로 | 개수가 다르면 원인을 확인한 뒤 진행한다 |
| C-4 | 해시·사본 기준선 | 보호 파일 13개 sha256 → `$V/baseline.sha256`, 화면 파일 6개 사본 → `$V/baseline/`, 전체 파일 해시 → `$V/baseline-all.sha256`(§E.1) | — |
| C-5 | 생성 타입 상태 | `.next/types/*`, `next-env.d.ts`의 수정 시각을 기록한다 | — |

## §D 제약

1. 보호 파일 13개(§F.6의 [EXISTING] 줄)는 내용을 바꾸지 않고, run·sync 어느 단계에서도 @MX 태그를 달지 않는다. 변경 목록(§F.6) 밖의 파일도 바꾸지 않는다.
2. Vitest와 `@vitest/coverage-v8`은 `npm install -D -E`로 5.1.2에 정확히 고정한다. 다른 메이저 판이나 `vite.config.ts` 수정이 필요해지면 S3로 멈춘다.
3. PostgreSQL 이미지는 `postgres:18-bookworm`만 쓴다.
4. 컨테이너를 띄우는 모든 작업(로컬 테스트 DB, AC-INFRA-012·013의 검증)은 정리를 보장한다. 정리는 EXIT trap처럼 어떤 종료 경로에서도 도는 방식이어야 하고, 명령 끝에 붙인 `docker rm` 한 줄은 정리 보장이 아니다.
5. 파괴적 명령은 대상이 이 SPEC이 만든 생성물이나 검증 자원뿐인지 확인한 뒤 쓴다. `rm -rf`는 AC-INFRA-011의 생성물 다섯 경로(`.next`, `dist`, `coverage`, `.vitest`, `next-env.d.ts`)에만, `down -v`는 검증용 compose 프로젝트(`pn-verify-pg18`)에만 쓴다.
6. 코드 주석과 disable 이유는 한국어, 테스트 준비 코드의 오류 문구는 영어다(기본값 t). CI 워크플로의 주석은 한국어, 잡과 단계 이름은 짧은 영어다(`label-sync.yml`과 같은 방식).
7. git: 커밋이 0개라 마일스톤마다 커밋하지 않는다. 첫 커밋은 1단계 인수 뒤 사용자가 만든다. 기본 체크아웃에서 브랜치를 바꾸지 않고(`main-checkout-branch-guard`), `git add -A`·`git add .` 대신 경로를 지정해 스테이징한다.
8. `.moai/specs/SPEC-ASSIST-001/`은 고치지 않는다.
9. 출력이 긴 명령은 파일로 돌리고 종료 코드와 끝부분만 인용한다.

## §E 자기 검증

### E.1 증거와 기준선

- 증거 폴더는 `V=.moai/state/verify/<run-세션>`이다(`**/.moai/state/`라 git 제외).
- 보호 파일 해시: 아래 13개의 sha256을 `$V/baseline.sha256`에 남긴다.
  `runtime/node/assistant.ts`, `runtime/sites/protection.ts`, `app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`, `vite.config.ts`, `Dockerfile`, `scripts/migrate-postgres.mjs`, `tsconfig.json`, `next.config.ts`, `.openai/hosting.json`
- 화면 파일 사본: `app/glossary.tsx`, `app/input-tools.tsx`, `app/lecture-editor.tsx`, `app/notebook.tsx`, `app/study-panels.tsx`, `app/study-assistant.tsx`를 `$V/baseline/app/`에 복사한다.
- 전체 파일 해시: 완료 정의의 "변경 목록 밖 파일이 바뀌지 않음"을 기계로 확인하려고 뜬다. 생성물(`next-env.d.ts`, `*.tsbuildinfo`, `.next/` 등)은 `.gitignore` 대상이라 목록에 들어가지 않는다.

```bash
git ls-files -z -co --exclude-standard -- . ':!.moai' ':!.claude' | xargs -0 sha256sum > "$V/baseline-all.sha256"
```

- 끝날 때 `sha256sum -c --quiet "$V/baseline-all.sha256"`이 FAILED로 보고하는 파일은 모두 §F.6의 [MODIFY] 줄에 있어야 하고, 기준선 뒤 새로 생긴 파일은 모두 [NEW] 줄에 있어야 한다.

### E.2 마일스톤별 확인

| 마일스톤 | 끝 조건 | 핵심 증거 |
|---|---|---|
| M1 | AC-INFRA-003, 004, 005, 007, 008 통과. AC-INFRA-006을 한 번 돌려 둔다 | `$V/test-db.log`, `$V/test-nodb.log`, `$V/test-ci-nodb.log` |
| M2 | AC-INFRA-001, 002 통과, `npm test` 재통과 | `$V/lint.log`, `$V/disable.txt`, `$V/ui.diff`, `sha256sum -c` 출력 |
| M3 | AC-INFRA-010, 012, 013, 014 통과 | `ci.yml` 줄 번호, `$V/docker-build.log`, `$V/docker-ctx.txt`, `server_version` 출력 |
| M4 | AC-INFRA-006, 009, 011, 015 통과 → 1단계 완료 | `$V/uncovered.txt`, `$V/coverage-baseline.json`, `$V/coverage.log`, `$V/repro-*.log`, `moai todo` 출력 |

### E.3 progress.md §E.2에 남길 것

- 인수 기준마다 판정과 증거 경로
- 멈춤 조건(S1~S6) 발생 여부와, 발생했다면 사용자 결정
- AC-INFRA-006에서 도달할 수 없다고 판단한 분기와 그 근거(있을 때만)
- AC-INFRA-011 (6) 전후의 `.next/types/routes.d.ts`·`next-env.d.ts` 수정 시각
- `moai gate`가 실제로 돌린 명령(관찰 기록, R5)
- 카드 `t2`와 7건(E2, E4, E6, E7, E9, E10, E11)의 파일·위치·문맥(줄 번호는 `lint.log` 기준)
- 전체 파일 해시 비교 결과(§E.1)
- MX 태그 보고(§I.4)

### E.4 정리 확인

- 로컬 테스트 DB 컨테이너(`pn-test-pg*`), AC-INFRA-012의 이미지 두 개, AC-INFRA-013의 compose 프로젝트(`pn-verify-pg18`)는 실패한 경로에서도 지운다.
- 끝난 뒤 `docker ps -a`, `docker images`, `docker volume ls`에 이 SPEC이 만든 것이 남지 않았는지 확인한다. 실제 `problem-notebook_postgres_data` 볼륨은 건드리지 않는다.

## §F 마일스톤

M1 → M2 → M3 → M4 순서로 진행한다. M1이 M2보다 먼저인 것은 DDD 순서 때문이다(동작을 고정한 뒤에 운영 코드에 닿는다).

### M1 — 테스트 실행 환경과 동작 고정 테스트 (Priority High)

- **목표**: 운영 코드를 고치지 않고 여섯 대상의 지금 동작을 테스트로 고정한다.
- **작업**
  1. `npm install -D -E vitest@5.1.2 @vitest/coverage-v8@5.1.2`(lockfile 갱신), `npx vitest --version` 확인.
  2. `vitest.config.ts`: `vitest/config`의 `defineConfig`, 앱 플러그인 없음, `environment: "node"`, `include`는 `{app,runtime,db}/**/*.test.ts`, `globalSetup`·`setupFiles` 지정, 최상위 `resolve.alias`(기본값 s), `coverage`(provider v8, 범위는 기본값 k, reporter `text`·`json-summary`·`json`, `reportsDirectory: "coverage"`). 임계값은 M4에서 넣는다.
  3. `test/setup.ts`: `DATABASE_URL`을 `TEST_DATABASE_URL` 값(없으면 빈 값)으로 덮고, `LITELLM_*` 변수를 지워 규칙 모드로 만든다(`runtime/node/assistant.ts:26-35`).
  4. `test/global-setup.ts`: 주소가 없으면 `CI=true`일 때 실패하고, 아니면 경고하고 돌아간다. 주소가 있으면 짧게 재시도하며 연결을 기다린 뒤 `node scripts/migrate-postgres.mjs`를 저장소 루트에서 자식 프로세스로 실행하고, 주소는 그 프로세스 환경으로 넘긴다(Vitest의 `test.env`는 globalSetup에 전달되지 않음, 조사 §3.7). 종료 코드가 0이 아니면 실패한다.
  5. `test/db.ts`: DB 사용 가능 여부, owner 만들기, 풀 닫기 도우미.
  6. `scripts/test-db.sh`(기본값 l)와 `package.json` 스크립트(`test`: `vitest run`, `test:coverage`: `vitest run --coverage`, `test:db`: `bash scripts/test-db.sh`). `test:db`는 받은 인자를 Vitest에 넘긴다. `.gitignore`에 `/.vitest/`를 더한다.
  7. 순수 대상: `app/note.test.ts`, `app/assistant-model.test.ts`.
  8. 일괄 저장 단위: `runtime/assistant-store.test.ts`(가짜 query·batch, `crypto.randomUUID` 고정).
  9. DB 테스트를 `runtime/node/notes.db.test.ts` → `runtime/node/study.db.test.ts` → `runtime/node/assistant.db.test.ts` 순서로 쓴다. 일괄 저장은 정상 경로를 먼저 돌려 멈춤 조건 S1을 판정하고, 통과했을 때만 위치 999 가드를 고정한다(기본값 q). 각 파일 최상위에서 `./auth`를 mock한다(Vitest 5는 최상위가 아닌 `vi.mock`을 막는다). `next/server` import가 문제를 일으키면 같은 파일 최상위에서 `after`만 대신한다(save·commit 경로는 `after`를 부르지 않음, 조사 §3.5). 출제 번호 400 경로도 `getDb()`가 먼저 돌므로 DB 테스트 파일에 둔다(F16).
- **Vitest 5 주의점**(조사 §3.1): `clearMocks` 기본값이 true다. await하지 않은 `resolves`/`rejects`는 실패한다. 상위 폴더 설정을 찾지 않는다. 보고서 산출물은 `.vitest/`에 생긴다.
- **끝 조건**: AC-INFRA-003, 004, 005, 007, 008 통과. AC-INFRA-006의 커버리지 확인을 한 번 돌려 둔다.

### M2 — lint 정리 (Priority High)

- **목표**: 오류 0건, 경고 9건. 실행 동작은 그대로다.
- **작업**
  1. 아래 표의 13곳에 disable 주석을 단다. 이유 문구는 조사 §2.4의 "하는 일·의도"를 한 줄로 줄인 한국어다.
  2. `app/glossary.tsx:3`에서 `X`를 지운다.
  3. `eslint.config.mjs`: `@typescript-eslint/no-unused-vars`를 `warn`과 `{ ignoreRestSiblings: true, argsIgnorePattern: "^_" }`로 두는 객체를 `components/ui/**` 예외 **앞에** 넣는다(F15). `globalIgnores`에 `coverage/**`, `.vitest/**`, `.claude/**`, `.moai/**`를 더한다(기본값 o, 결정점 1에서 수락).
  4. `lint` 스크립트에 `--max-warnings 9`를 더한다(기본값 n).
- **끝 조건**: AC-INFRA-001, 002 통과. `npm test`가 여전히 통과한다.

| # | 위치(`lint.log` 기준) | 규칙 | 주석 형식 | 이유 요지 |
|---|---|---|---|---|
| E1 | `app/glossary.tsx:34` | set-state-in-effect | `//` | 마운트 뒤 브라우저에서만 용어를 불러온다(상대 경로 fetch). setState는 await 뒤에만 있다 |
| E2 | `app/input-tools.tsx:42` | set-state-in-effect | `//` | object URL을 만들고 cleanup에서 revoke해야 해서 렌더 중에 계산할 수 없다 |
| E3 | `app/lecture-editor.tsx:108` | set-state-in-effect | `//` | sessionStorage 초안과 URL 해시는 hydration 뒤에만 읽을 수 있다 |
| E4 | `app/lecture-editor.tsx:150` | set-state-in-effect | `//` | 새 블록 포커스 요청을 렌더 뒤 한 번 처리하고 지운다 |
| E5 | `app/notebook.tsx:146` | set-state-in-effect | `//` | 해시로 화면을 맞추고 문제·학습 목록을 처음 불러온다. setState는 await 뒤에만 있다(147행에는 달지 않음) |
| E6 | `app/notebook.tsx:173` | set-state-in-effect | `//` | 카드가 생긴 뒤 포커스 요청을 한 번 처리하고 지운다 |
| E7 | `app/notebook.tsx:211` | set-state-in-effect | `//` | 편집기를 쓸 수 있을 때 포커스 요청을 한 번 처리하고 지운다 |
| E8 | `app/lecture-editor.tsx:232` | no-html-link-for-pages | `{/* */}` | 전체 페이지 이동이어야 beforeunload 경고와 pagehide 초안 저장이 동작한다 |
| E9 | `app/notebook.tsx:402` | no-html-link-for-pages | `{/* */}` | goHome이 일반 클릭을 그 자리에서 처리하고 수정키 클릭은 브라우저에 맡긴다 |
| E10 | `app/notebook.tsx:409` | no-html-link-for-pages | `{/* */}` | E9와 같다 |
| E11 | `app/study-panels.tsx:160` | no-html-link-for-pages | `//`(삼항 안) | 새 강의 편집기를 전체 페이지 로드로 연다(옆 강의 링크 둘과 같은 방식) |
| W1 | `app/input-tools.tsx:161` | no-img-element | `{/* */}` | 브라우저에서 만든 blob: 미리보기 주소라 next/image로 최적화할 수 없다 |
| W2 | `app/study-assistant.tsx:315` | no-img-element | `{/* */}` | canvas가 만든 data: 주소라 next/image로 최적화할 수 없다 |

### M3 — PostgreSQL 18, CI, Docker, README (Priority Medium)

- **작업**
  1. `compose.yaml`: `image: postgres:18-bookworm`, 볼륨 `postgres_data:/var/lib/postgresql`.
  2. `package.json`에 `typecheck`(= `next typegen && tsc --noEmit`, 기본값 m).
  3. `.github/workflows/ci.yml`: 검증 잡(서비스 컨테이너 `postgres:18-bookworm`과 `pg_isready` 상태 확인, 단계 순서, Node 24, `cache: npm`, 잡 환경 `NEXT_TELEMETRY_DISABLED=1`·`TEST_DATABASE_URL`, `timeout-minutes: 15`)과 Docker 잡(`docker build`와 컨텍스트 검사, push 없음, `timeout-minutes: 15`). 서비스 컨테이너의 `POSTGRES_PASSWORD`는 일회용 값이다(GitHub 공식 예시와 같은 방식, 비밀값 아님). 주석은 한국어, 잡과 단계 이름은 짧은 영어다. 동시 실행 취소나 `.next/cache` 캐시는 넣지 않는다.
  4. `.dockerignore`를 아래 표대로 다시 쓴다.
  5. README: PostgreSQL 18 전환(덤프·복원, 볼륨 새로 만들기와 그 경고, 마운트 경로, 태그 없는 이미지 금지), 테스트 실행(`npm test`, `npm run test:db`, `TEST_DATABASE_URL`, 커버리지 하한은 전체 실행 전용), Sites 빌드 뒤 `npm run typecheck`, CI 한 줄 설명.
- **끝 조건**: AC-INFRA-010, 012, 013, 014 통과.

| 묶음 | `.dockerignore` 패턴 |
|---|---|
| 기존(유지) | `.git`, `.next`, `node_modules`, `dist`, `.vinext`, `.wrangler`, `.sites-runtime`, `outputs`, `.env*`, `*.tar.gz` |
| 로컬 비밀(깊이 무관) | `**/.env*`, `**/.dev.vars*`, `**/*.pem`. 세 패턴은 주석이나 공백 없이 한 줄에 하나씩 적는다(AC-INFRA-012가 줄 전체 일치로 세어 `3`을 기대한다) |
| 도구 | `.claude`, `.moai`, `.mcp.json`, `.mcp.json.lock`, `.claude.json.bak-*`, `.claudeignore`, `.worktreeinclude`, `.agents`, `.codex` |
| 저장소 관리 | `.github`, `.git_hooks` |
| 문서·배포·예제·원본 | `*.md`(루트만), `deploy`, `examples`, `vendor`, `work` |
| 생성물·테스트 산출물 | `*.tsbuildinfo`, `next-env.d.ts`, `coverage`, `.vitest` |
| 그 밖(`.gitignore`와 맞춤) | `.DS_Store`, `npm-debug.log*` |
| **남김(제외 금지)** | `.openai/`, `scripts/`, `vite.config.ts`, `worker/`, `runtime/sites/`, `drizzle/`, `cloudflare-env.d.ts`, `lib/`, `components/`, `public/`, `drizzle-postgres/`, `.npmrc`, `package.json`, `package-lock.json`, 테스트 파일과 `vitest.config.ts`(기본값 p) |

### M4 — 커버리지 하한, 전체 로컬 재현, 후속 기록 (Priority Medium)

- **작업**
  1. 임계값 없이 기준값을 재고(`npm run test:db -- --coverage`), `vitest.config.ts`에 네 임계값을 내림한 값으로 넣는다. `thresholds.autoUpdate`는 켜지 않는다.
  2. AC-INFRA-011의 재현 순서를 돈다.
  3. 후속 카드는 결정점 1 승인 뒤 오케스트레이터가 카드 `t2`로 이미 추가했다(문구는 §H.3). run 단계는 카드 번호 `t2`와 7건(파일과 문맥, 줄 번호는 `lint.log` 기준)을 progress.md §E.2에 적는다.
  4. 첫 커밋 준비 점검표(커밋은 사용자가 한다): `product.md:110-119` 절차, `npm run typecheck`를 한 번 돌려 생성 타입 정리, `git status --short --untracked-files=all`로 올라갈 파일 확인(`.openai/hosting.json`, `package-lock.json` 포함, `coverage/`·`.vitest/`·`.moai/state/` 없음), 경로 지정 스테이징, `git branch --show-current`가 `main`.
- **끝 조건**: AC-INFRA-006, 009, 011, 015 통과 → 1단계 완료. 첫 push 뒤 AC-INFRA-016을 확인하고 sync로 넘어간다.

### F.5 Git과 수명 주기

- 첫 커밋 전의 plan→run 전환 방식(plan-auditor PASS와 Implementation Kickoff Approval)과 push 기반 전환의 시작 시점(첫 push, AC-INFRA-016)은 spec.md §1.1에 적었다.
- 커밋이 0개라 run 단계는 마일스톤마다 커밋하지 않는다. `draft → in-progress` 전환은 manager-develop이 M1을 시작할 때 frontmatter에 적고, 커밋 제목 규칙(`feat(SPEC-INFRA-001): M{N} …`)은 첫 커밋부터 쓴다.
- 첫 커밋은 1단계 인수를 마친 뒤 사용자가 만든다(OI-12 = B). lint 오류가 0이므로 `SKIP_MOAI_PRECOMMIT`은 쓰지 않는다. pre-commit의 `moai gate`가 도는 범위(F8의 문서 기준: `tsc --noEmit`, `eslint`, `vitest run`)는 AC-INFRA-011이 미리 확인한다.
- 첫 push 뒤 AC-INFRA-016을 확인하고 sync로 넘어간다(Route A: `main` push와 green CI).
- 기본 체크아웃에서 브랜치를 바꾸지 않는다(`main-checkout-branch-guard`).

### F.6 파일 변경 목록 (delta 표시)

| 표시 | 파일 | 내용 | 줄 수(추정) | 마일스톤 |
|---|---|---|---|---|
| [NEW] | `vitest.config.ts` | 독립 테스트 설정, 커버리지 범위와 하한, 별칭 | 45 | M1, M4 |
| [NEW] | `test/global-setup.ts` | 주소 확인, CI 실패·로컬 건너뜀, 마이그레이션 자식 프로세스 | 40 | M1 |
| [NEW] | `test/setup.ts` | `DATABASE_URL` 덮기, `LITELLM_*` 비우기 | 15 | M1 |
| [NEW] | `test/db.ts` | DB 사용 가능 여부, owner, 풀 닫기 | 25 | M1 |
| [NEW] | `scripts/test-db.sh` | 임시 `postgres:18-bookworm`, 정리 보장 | 40 | M1 |
| [NEW] | `app/note.test.ts` | `parseProblemPaste`, `validAnswers` | 110 | M1 |
| [NEW] | `app/assistant-model.test.ts` | `previewProposal` | 80 | M1 |
| [NEW] | `runtime/assistant-store.test.ts` | commit 문장 목록(DB 없음) | 110 | M1 |
| [NEW] | `runtime/node/notes.db.test.ts` | revision 409 흐름 | 110 | M1 |
| [NEW] | `runtime/node/study.db.test.ts` | 출제 번호 오름차순 | 90 | M1 |
| [NEW] | `runtime/node/assistant.db.test.ts` | 일괄 저장 통합 | 120 | M1 |
| [NEW] | `.github/workflows/ci.yml` | 검증 잡과 Docker 잡 | 80 | M3 |
| [MODIFY] | `package.json` | devDependencies 2, scripts 4 추가, lint 플래그 | +7 | M1~M3 |
| [MODIFY] | `package-lock.json` | 설치로 생성(손으로 고치지 않음) | 생성 | M1 |
| [MODIFY] | `eslint.config.mjs` | `no-unused-vars` 옵션 객체, 무시 목록 | +12 | M2 |
| [MODIFY] | `.gitignore` | `/.vitest/` | +2 | M1 |
| [MODIFY] | `.dockerignore` | 제외 목록 확장 | +32 | M3 |
| [MODIFY] | `compose.yaml` | 이미지 태그, 볼륨 경로 | ±2 | M3 |
| [MODIFY] | `README.md` | PostgreSQL 18 전환, 테스트, 타입 검사 | +40 | M3 |
| [MODIFY] | `app/glossary.tsx` | `X` 삭제, 주석 1 | ±2 | M2 |
| [MODIFY] | `app/input-tools.tsx` | 주석 2 | +2 | M2 |
| [MODIFY] | `app/lecture-editor.tsx` | 주석 3 | +3 | M2 |
| [MODIFY] | `app/notebook.tsx` | 주석 5 | +5 | M2 |
| [MODIFY] | `app/study-panels.tsx` | 주석 1 | +1 | M2 |
| [MODIFY] | `app/study-assistant.tsx` | 주석 1 | +1 | M2 |
| [EXISTING] | `runtime/node/assistant.ts`, `runtime/sites/protection.ts`, `app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`, `vite.config.ts`, `Dockerfile`, `scripts/migrate-postgres.mjs`, `tsconfig.json`, `next.config.ts`, `.openai/hosting.json` | 바꾸지 않는다(해시로 확인). @MX 태그도 달지 않는다 | 0 | — |

- **합계**: 새 파일 12개(약 865줄, 그중 테스트 약 620줄), 수정 파일 12개(약 110줄)와 `package-lock.json`(생성). 손으로 쓰는 양은 약 975줄이다.
- **Tier 지침과의 차이**: Tier M 지침(파일 5~15개, 300~1,000줄)과 비교하면 줄 수는 위쪽 끝이고 파일 수는 넘는다. 수정 파일 가운데 6개는 주석 1~5줄짜리다. 요구사항과 인수 기준 수는 Tier M 한도 안이다. 사용자 결정 U4를 따른다.

## §G 하지 말 것

### G.1 멈춤 조건 (S1~S6)

| # | 조건 | 할 일 |
|---|---|---|
| S1 | 정상 초안의 일괄 저장 commit이 PostgreSQL 18에서 실패한다(가정 e) | 멈추고 실패한 문장, 오류, 재현 방법을 보고한다. 수정 범위는 사용자가 정한다 |
| S2 | 다른 고정 대상이 PostgreSQL 18에서 도메인 응답이 아닌 예외를 낸다 | 같은 방식으로 멈추고 보고한다 |
| S3 | Vitest 5.1.2가 `vite.config.ts` 수정이나 다른 메이저 판 없이는 돌지 않는다 | 멈추고 보고한다. 판을 몰래 바꾸지 않는다 |
| S4 | 승인된 주석과 설정만으로 오류 0건·경고 9건이 되지 않거나, §F.6의 [NEW] 줄 밖의 파일에서 `lint.log`에 없던 규칙의 지적이 나온다 | 멈추고 보고한다. 승인 목록 밖의 disable 주석을 더하지 않는다. 이 SPEC의 새 파일([NEW] 줄)에서 나온 지적은 멈춤 조건이 아니라 그 자리에서 고칠 대상이며, 새 파일은 lint 지적 0건으로 만든다 |
| S5 | 새 볼륨에서 `postgres:18-bookworm` compose `db`가 healthy가 되지 않는다 | 멈추고 보고한다. 17로 되돌리지 않는다 |
| S6 | 두 빌드 가운데 하나가 변경 뒤 실패하고, 원인이 변경 목록 밖에 있다 | 멈추고 보고한다 |

멈춘 뒤에는 progress.md §E.2에 조건 번호, 관찰한 출력, 재현 명령을 적고 blocker 보고로 돌아간다. 재개는 사용자 결정이 기록된 뒤에 한다.

### G.2 금지 목록

1. 규칙 심각도 낮추기, 규칙 끄기(기존 `components/ui/**`·`hooks/use-mobile.ts` 예외 밖).
2. 규칙을 피해 가는 우회 코드: 호출을 effect 안 함수로 감싸기, `queueMicrotask`, `href={"/"}` 같은 표기.
3. 승인된 13곳 밖의 disable 주석, 같은 effect에 두 번째 주석(E5).
4. 보호 파일 13개 수정(@MX 태그 포함)과 변경 목록 밖 파일 수정.
5. 일괄 저장 실패를 기대 동작으로 고정하기, 저장 SQL을 몰래 고치기.
6. Vitest·`@vitest/coverage-v8` 판을 몰래 바꾸기, `vite.config.ts` 수정, jsdom·Testing Library 도입.
7. 도달할 수 없는 분기를 커버리지 ignore 주석으로 숨기기, `thresholds.autoUpdate` 켜기, 근거 없이 임계값 낮추기.
8. `.snap` 스냅샷 파일 만들기(기본값 r).
9. PostgreSQL 17로 되돌리기, 태그 없는 `postgres` 이미지 쓰기.
10. CI에 비밀값, 레지스트리 로그인·push, 동시 실행 취소, `.next/cache` 캐시 넣기.
11. 정리 보장 없이 컨테이너 띄우기.
12. 기본 체크아웃에서 브랜치 바꾸기, `git add -A`·`git add .`, `SKIP_MOAI_PRECOMMIT`, 에이전트가 첫 커밋 만들기.
13. `.moai/specs/SPEC-ASSIST-001/` 수정.

## §H 교차 참조와 후속

### H.1 SPEC-ASSIST-001

- SPEC-ASSIST-001의 run 단계는 이 SPEC이 끝난 뒤(status `completed`, `npx vitest --version` 0, `npm run lint` 0)에 시작한다(SPEC-ASSIST-001 plan.md §C C-1, spec.md §2 결정 D2와 '앞선 조건' 절).
- 이 SPEC의 동작 고정 테스트 가운데 `previewProposal`(`app/assistant-model.ts`)과 일괄 저장 commit(`runtime/assistant-store.ts`)이 SPEC-ASSIST-001이 고칠 모듈을 보호한다. 이 SPEC은 그 모듈들과 `runtime/node/assistant.ts`를 고치지 않는다(해시 확인). `runtime/node/assistant.ts`의 경고 2건은 lint 옵션으로 풀어 파일을 건드리지 않는다.
- SPEC-ASSIST-001이 기다리는 규칙(테스트 파일 위치·이름, 커버리지 명령, SPEC-ASSIST-001 plan.md §J 가정 A17)은 기본값 j와 `npm test`·`npm run test:coverage`·`npm run test:db`다.
- SPEC-ASSIST-001의 frontmatter에 `depends_on: [SPEC-INFRA-001]`을 더하는 정정(SPEC-ASSIST-001 plan.md §C C-7)은 이 SPEC에서 하지 않는다. 그 SPEC은 다른 세션이 계획 중이다.
- SPEC-ASSIST-001이 새 코드를 더하면 커버리지 합계가 바뀐다. TDD로 만드는 새 모듈은 보통 합계를 올리지만, 내려가면 이 SPEC의 하한에 걸린다.
- `tech.md:162`의 "SPEC마다 `cycle_type`을 따로 지정하는 절차" 확인은 새 모듈을 TDD로 만드는 SPEC-ASSIST-001에서 처음 의미가 생긴다. 이 SPEC은 `ddd`로 진행한다.
- 보호 파일 가운데 SPEC-ASSIST-001이 고칠 모듈의 MX 태그 후보는 §I.3에 권고로 남겼다.

### H.2 새 코드 커버리지 85% 요구 (로드맵 ②부터)

- 요구: `product.md:94`의 "새 코드 커버리지 85% 미만이면 CI 실패"(`quality.yaml:16`의 `test_coverage_target: 85`).
- 시작 시점: 로드맵 ②. 이 SPEC은 측정 기준값의 래칫 하한만 둔다(U3).
- 전제 두 가지:
  1. 비교 기준이 될 git 이력. 지금은 커밋이 0개다.
  2. 그 기준을 CI에서 가져올 수 있는 checkout 깊이. `actions/checkout@v7`의 `fetch-depth` 기본값은 1이라(F4), 새 코드만 재는 `coverage.changed`를 쓰려면 비교 대상 커밋까지 받도록 `fetch-depth`를 1보다 크게 둬야 한다.
- 로드맵 ②의 SPEC이 두 전제를 갖춘 뒤 게이트를 켠다.

### H.3 후속 카드 `t2`

결정점 1 승인 뒤 오케스트레이터가 추가했다(`moai todo`로 확인, 상태 queued). 문구:

> 로드맵 ① 후속(SPEC-INFRA-001): lint 오류를 disable 주석으로 남긴 곳의 코드 개선. E2 input-tools.tsx 이미지 URL state 하나로 합치기, E4 lecture-editor.tsx 포커스 요청을 ref로, E6·E7 notebook.tsx 포커스 요청을 ref로, E9·E10 notebook.tsx 홈 링크를 <Link>로, E11 study-panels.tsx 강의 링크 세 곳을 <Link>로. 선행: 로드맵 ② Playwright(화면 동작 보호). 고친 곳의 disable 주석은 함께 지운다.

같은 백로그의 t1(AI 입력 모듈 설계)은 이 SPEC과 관계없다.

### H.4 run 단계가 측정으로 확인할 항목

사용자 결정이 아니라 측정으로 정해지는 것들이다.

- `moai gate` CLI가 이 프로젝트에서 실제로 돌리는 명령(F8)
- Sites 빌드가 `.next/types/routes.d.ts`를 쓰는지(F6·F7, AC-INFRA-011)
- 일괄 저장 SQL이 PostgreSQL 18에서 실행되는지(S1)
- 생성 타입이 없는 새 트리에서의 타입 검사(AC-INFRA-011 (3))

### H.5 공통 근거 파일

| 파일 | 쓰인 곳 |
|---|---|
| `.moai/state/verify/6a973927/plan-draft.md` | 이 SPEC의 승인된 계획 초안(결정점 1) |
| `.moai/state/verify/6a973927/research/research_md.md` | 전체(조사 §2~§8) |
| `.moai/state/verify/6a973927/lint.log` | REQ-INFRA-001~003 |
| `.moai/state/verify/6a973927/typecheck.log` | REQ-INFRA-012 |
| `.moai/state/verify/bf7c1846/summary.txt`, `verify.sh` | 기본값 l·m, 기준선 |
| `.moai/project/tech.md:158-165`, `:246-283`, `:327` | 테스트 전략, CI, 품질 기준 |
| `.moai/project/product.md:94`, `:110-119`, `:145`, `:151` | 로드맵 ①, 첫 커밋 절차, OI-06, OI-12 |
| `.moai/project/interview.md:16`, `:23`, `:35`, `:44` | 결정 원문 |
| `.moai/config/sections/quality.yaml:4`, `:16`, `:20-35`, `:94-95`, `:105-106` | 개발 방식, 커버리지, lint 기준 |
| `.moai/config/sections/language.yaml` | 문서·주석·커밋 한국어, 오류 문구 영어 |

## §I mx_plan — MX 태그 계획 (Phase 14)

### I.1 범위와 원칙

- **경량 스캔**: 새 코드가 대부분이고 기존 코드는 고치지 않으므로, 여섯 대상과 그 주변의 공개 함수만 훑었다. 실행한 것은 기존 `@MX:` 태그 검색(0건), 대상 함수를 부르는 파일 수 세기, 대상 모듈의 해당 줄 읽기, `.moai/config/sections/mx.yaml`의 임계값·언어 확인이다.
- **보호 파일**: 보호 파일 13개와 변경 목록 밖 파일에는 이 SPEC의 run·sync 어느 단계에서도 태그를 달지 않는다(해시 기준선과 범위를 지키기 위해서다). 그 후보는 §I.3에 권고로만 남긴다.
- **표기**: 태그 설명과 `@MX:REASON`은 한국어(`code_comments: ko`)이고, 에이전트가 단 태그에는 `[AUTO]` 접두사와 `@MX:SPEC: SPEC-INFRA-001`을 붙인다. WARN과 ANCHOR에는 `@MX:REASON`이 있어야 한다(`mx.yaml`의 `require_reason_for`).
- **기준**: `fan_in_anchor: 3`, 파일당 ANCHOR 3개·WARN 5개·NOTE 10개 이하(`mx.yaml`).
- **대상 언어**: 셸 스크립트는 `mx.yaml`의 언어 목록에 없다. `scripts/test-db.sh`의 정리 trap에는 MX 태그 대신 일반 한국어 주석을 단다. `.github/workflows/ci.yml`도 태그 대상이 아니다(머리 주석만 둔다).

### I.2 이 SPEC의 새 파일에 달 태그

| 우선 | 파일 | 태그 | 내용 | 조건 |
|---|---|---|---|---|
| P1 | `test/setup.ts` | `@MX:WARN` + `@MX:REASON` | 전역 `DATABASE_URL`을 `TEST_DATABASE_URL`로 덮어쓴다. 이 처리를 지우거나 늦추면 테스트가 셸의 개발 DB에 연결된다 | 항상(전역 상태 변경) |
| P1 | `test/db.ts` | `@MX:ANCHOR` + `@MX:REASON` | DB 테스트 파일들이 기대는 owner 분리와 풀 닫기 계약이다. 바꾸면 파일 사이에 데이터가 섞이거나 연결이 남는다 | 실제로 불러오는 파일이 3개 이상이면 ANCHOR, 그보다 적으면 NOTE |
| P2 | `test/global-setup.ts` | `@MX:NOTE` | `CI=true`면 실패하고 로컬이면 경고 뒤 DB 테스트만 건너뛰는 정책(REQ-INFRA-006), 그리고 주소를 자식 프로세스 환경으로 넘기는 이유(`test.env`는 globalSetup에 전달되지 않음) | 항상 |
| P2 | `vitest.config.ts` | `@MX:NOTE` | 커버리지 임계값은 측정 기준값의 정수 내림(래칫, U3)이고 `thresholds.autoUpdate`는 끈다. 부분 실행에서 하한 때문에 실패하는 것은 정상이다 | 항상(매직 상수) |
| P2 | `runtime/node/assistant.db.test.ts` | `@MX:NOTE` | 정상 경로를 먼저 확인하고 409 가드는 그 뒤에 고정한다. 서비스가 모든 commit 실패를 409로 바꾸므로(F11) 순서를 바꾸면 SQL 고장이 정상 응답으로 고정될 수 있다 | 항상 |

### I.3 보호 파일·범위 밖 파일의 후보 (이 SPEC에서는 달지 않는다)

| 위치 | 후보 | 근거 | 권고 대상 |
|---|---|---|---|
| `runtime/assistant-store.ts:60-101`(commit) | `@MX:WARN` | 형 없는 `?` 파라미터로 만든 일괄 저장 SQL이다. PostgreSQL에서 실행을 확인하기 전이고(`tech.md:327`), `NULLIF(?, '')`·`CAST(? AS jsonb)`처럼 형 추론에 기대는 곳이 있다 | SPEC-ASSIST-001 |
| `runtime/assistant-store.ts:91-97` | `@MX:NOTE` | 시험 문항 상한(200개, 위치 999)이 SQL 안에만 있는 업무 규칙이다 | SPEC-ASSIST-001 |
| `runtime/assistant-service.ts:97-104` | `@MX:WARN` | commit 실패를 모두 409로 바꿔 SQL 고장이 정상 충돌처럼 보인다(F11) | SPEC-ASSIST-001 |
| `runtime/node/assistant.ts:26-35` | `@MX:NOTE` | `LITELLM_BASE_URL`·`LITELLM_MODEL`이 없으면 규칙 모드(`previewProposal`)로 떨어진다. 이 SPEC의 테스트가 이 전환에 기댄다 | SPEC-ASSIST-001 |
| `app/assistant-model.ts:60-81`(`previewProposal`) | `@MX:NOTE` | 규칙 모드의 응답 문구와 분기다. 부르는 파일이 2개(`runtime/node/assistant.ts`, `runtime/sites/assistant.ts`)라 ANCHOR 기준(3)에 못 미친다 | SPEC-ASSIST-001 |
| `app/note.ts:25-28`(`validAnswers`) | `@MX:ANCHOR` | 부르는 파일 4개(`app/assistant-model.ts`, `app/notebook.tsx`, `runtime/node/notes.ts`, `runtime/sites/notes.ts`) | 다음에 `app/note.ts`를 고치는 SPEC |
| `app/note.ts:40-57`(`parseProblemPaste`) | `@MX:ANCHOR` | 부르는 파일 3개(`app/assistant-model.ts`, `app/notebook.tsx`, `features/problems/problem-editor.tsx`) | 다음에 `app/note.ts`를 고치는 SPEC |
| `runtime/node/notes.ts:90-115` | `@MX:NOTE` | revision이 맞을 때만 수정·삭제하고 아니면 409를 돌려주는 낙관적 동시성 규칙 | 다음에 이 파일을 고치는 SPEC |
| `runtime/node/study.ts:84-85` | `@MX:NOTE` | 출제 번호 오름차순 규칙. Sites 사본(`runtime/sites/study.ts:95-96`)과 함께 바뀌어야 한다 | 다음에 이 파일을 고치는 SPEC |
| `runtime/node/auth.ts:14-17`(`getNotebookUser`) | `@MX:ANCHOR` | 부르는 파일 4개(`runtime/node/assistant.ts`, `runtime/node/glossary.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`). 이 SPEC의 DB 테스트가 mock하는 경계라 모양이 바뀌면 그 테스트도 함께 바뀌어야 한다 | 로드맵 ②의 로그인·세션 SPEC |
| `db/postgres/index.ts:7-17` | `@MX:WARN` | 모듈 전역 연결을 지연 생성한다. 테스트가 풀을 닫는 방식과 파일 격리에 영향을 준다 | 다음에 이 파일을 고치는 SPEC |

### I.4 보고

run 단계는 태그를 단 뒤 MX 태그 보고(추가·제거·갱신·주의 필요)를 progress.md §E.2에 남긴다. sync 단계의 MX 검증도 §I.3의 파일에는 태그를 더하지 않는다.
