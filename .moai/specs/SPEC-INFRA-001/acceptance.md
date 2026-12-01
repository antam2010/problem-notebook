# SPEC-INFRA-001 인수 기준

> - 대상: spec.md §3의 요구사항 16개. 인수 기준은 16개(1단계 15개, 2단계 1개)다.
> - 형식: 인수 기준마다 Given / When(검증 명령) / Then(관찰할 수 있는 기대 결과)으로 적는다. 요구사항 문구는 spec.md에만 둔다.
> - 줄 번호가 붙은 화면 파일 위치는 run 단계 시작 때의 소스 기준이다. M2에서 주석을 넣으면 그 수만큼 밀린다.

## 1. 공통 전제

- **증거 위치**: run 단계의 모든 출력은 `V=.moai/state/verify/<run-세션>`에 남긴다(`**/.moai/state/`라 git 제외). 출력이 길면 파일로 돌리고 종료 코드와 끝부분만 인용한다.
- **두 단계**: 1단계는 작업 트리에서 로컬로 확인한다(AC-INFRA-001~015). 2단계는 첫 push 뒤에 확인한다(AC-INFRA-016, 보류). 2단계는 Route A의 run → sync 전환 조건이다.
- **기준선**: run 시작 때 보호 파일 해시(`$V/baseline.sha256`)와 수정할 화면 파일 6개의 사본(`$V/baseline/`)을 뜬다(spec.md §2.4 기본값 u, plan.md §E.1).
- **판정**: 인수 기준은 Then의 모든 항목이 참일 때만 통과다. 명령을 돌리지 않았거나 출력을 남기지 않은 항목은 통과가 아니라 미확인이다. Then 밖에 "합격 조건 아님"으로 표시한 확인은 판정에 넣지 않고 progress.md §E.2에 기록만 한다.

## 2. 인수 기준

### AC-INFRA-001 — lint 0건, 경고 9건 (REQ-INFRA-001)

- **Given** M2를 마친 작업 트리
- **When**
  - `npm run lint > "$V/lint.log" 2>&1; echo "exit=$?"`
  - `grep -c -- '--max-warnings 9' package.json`
  - `grep -nE '\.claude/\*\*|\.moai/\*\*' eslint.config.mjs`
- **Then**
  - `exit=0`이고 출력 끝이 `✖ 9 problems (0 errors, 9 warnings)`이다.
  - 경고 9건은 `react-hooks/exhaustive-deps` 5건(`app/glossary.tsx` 1, `app/lecture-editor.tsx` 2, `app/notebook.tsx` 2)과 `@next/next/no-img-element` 4건(`app/study-assistant.tsx`의 정적 이미지)뿐이고, 쓰이지 않는 disable 주석 경고는 없다.
  - 첫 번째 `grep` 출력이 `1`이다.
  - 두 번째 `grep` 출력에 `.claude/**`와 `.moai/**`가 모두 있다(기본값 o).

### AC-INFRA-002 — 동작을 바꾸지 않은 정리 (REQ-INFRA-002, REQ-INFRA-003)

- **Given** M2를 마친 작업 트리와 run 시작 때 뜬 기준선
- **When**
  - `grep -rn "eslint-disable" app features runtime lib hooks db worker scripts proxy.ts > "$V/disable.txt"; wc -l < "$V/disable.txt"`
  - `for f in app/glossary.tsx app/input-tools.tsx app/lecture-editor.tsx app/notebook.tsx app/study-panels.tsx app/study-assistant.tsx; do diff -u "$V/baseline/$f" "$f"; done > "$V/ui.diff"`
  - `sha256sum -c "$V/baseline.sha256"`
  - `grep -n "set-state-in-effect\|no-html-link-for-pages\|no-unused-vars\|components/ui" eslint.config.mjs`
- **Then**
  - `disable.txt`는 13줄(오류 11, `<img>` 2)이고 모두 `eslint-disable-next-line <규칙> -- <한국어 이유>` 형식이다. `app/notebook.tsx`의 마운트 effect에는 `react-hooks/set-state-in-effect` 주석이 하나뿐이다. 같은 검색 범위의 disable 주석은 plan 단계에서 0줄이었다.
  - `ui.diff`의 추가 줄은 모두 disable 주석이고, 바뀐 코드 줄은 `app/glossary.tsx` 3행 import(`X` 삭제) 하나뿐이다.
  - 보호 파일 13개(`runtime/node/assistant.ts`, `runtime/sites/protection.ts`, `app/note.ts`, `app/assistant-model.ts`, `runtime/node/notes.ts`, `runtime/node/study.ts`, `runtime/assistant-store.ts`, `vite.config.ts`, `Dockerfile`, `scripts/migrate-postgres.mjs`, `tsconfig.json`, `next.config.ts`, `.openai/hosting.json`)의 해시가 모두 `OK`다.
  - `eslint.config.mjs`에서 두 오류 규칙(`react-hooks/set-state-in-effect`, `@next/next/no-html-link-for-pages`)을 언급하는 곳은 기존 `components/ui/**` 예외의 한 줄뿐이고, `no-unused-vars` 옵션 객체는 그 예외 객체보다 앞에 있다(줄 번호가 더 작다).

### AC-INFRA-003 — 테스트 실행 환경 (REQ-INFRA-004)

- **Given** M1을 마친 작업 트리
- **When**
  - `npx vitest --version`
  - `node -p "const d=require('./package.json').devDependencies; d.vitest+' '+d['@vitest/coverage-v8']"`
  - `grep -c "vite.config" vitest.config.ts`
  - `git check-ignore -q coverage/x && git check-ignore -q .vitest/x; echo "ignored=$?"`
  - `grep -n "coverage\|\.vitest" eslint.config.mjs .dockerignore`
  - `grep -n "environment\|include" vitest.config.ts`
- **Then**
  - 첫 출력이 `vitest/5.1.2`로 시작한다.
  - 두 번째 출력이 `5.1.2 5.1.2`다(앞에 `^`·`~` 없음).
  - 세 번째 출력이 `0`이다.
  - 네 번째 출력이 `ignored=0`이다.
  - 두 설정 파일 모두 `coverage`와 `.vitest`를 제외한다.
  - 테스트 설정의 실행 환경은 `node`이고 `include`가 명시돼 있다.

### AC-INFRA-004 — 테스트 DB 격리 (REQ-INFRA-005)

- **Given** Docker가 있는 로컬, 셸에 개발 DB를 흉내 낸 주소가 있다.
- **When**
  - `DATABASE_URL=postgresql://dev-sentinel.invalid:5432/none npm run test:db > "$V/test-db.log" 2>&1; echo "exit=$?"`
  - `docker ps -a --filter name=pn-test-pg --format '{{.Names}}' | wc -l`
  - `grep -ln "afterAll" runtime/node/*.db.test.ts`
- **Then**
  - `exit=0`이고 DB 테스트 파일 3개가 건너뜀 없이 통과한다(셸 주소를 썼다면 이름 풀이 실패로 떨어진다).
  - 끝난 뒤 남은 컨테이너는 0개다.
  - DB 테스트 파일 3개 모두 owner를 새로 만들고 `afterAll`에서 풀을 닫으며, owner 범위 밖의 전체 행 수를 세는 단언이 없다(마지막 항목은 코드 읽기로 확인한다).

### AC-INFRA-005 — 테스트 DB가 없을 때 (REQ-INFRA-006)

- **Given** `TEST_DATABASE_URL`이 없는 셸
- **When (a)** `unset CI TEST_DATABASE_URL && DATABASE_URL=postgresql://dev-sentinel.invalid:5432/none npm test > "$V/test-nodb.log" 2>&1; echo "exit=$?"`
- **Then (a)** `exit=0`이고, 건너뛴 DB 테스트가 1개 이상이며, `TEST_DATABASE_URL`이 없어 DB 테스트를 건너뛴다는 경고가 한 번 보인다. 순수 테스트는 통과한다. 셸의 가짜 주소로 연결하지 않는다(연결했다면 이름 풀이 실패로 떨어진다).
- **When (b)** `unset TEST_DATABASE_URL && CI=true npm test > "$V/test-ci-nodb.log" 2>&1; echo "exit=$?"`
- **Then (b)** 종료 코드가 0이 아니고, 출력에 `TEST_DATABASE_URL`을 밝힌 오류가 있다.

### AC-INFRA-006 — 순수 함수 세 개 (REQ-INFRA-007)

- **Given** `app/note.test.ts`, `app/assistant-model.test.ts`와 전체 실행의 커버리지 결과(`coverage/coverage-final.json`, AC-INFRA-011 (4)에서 생성)
- **When** 아래 스크립트로 `app/note.ts` 25~28행·40~57행, `app/assistant-model.ts` 60~81행에서 실행 횟수가 0인 문장과 분기 갈래를 뽑는다.

```bash
node -e '
const cov = require("./coverage/coverage-final.json");
const want = { "app/note.ts": [[25, 28], [40, 57]], "app/assistant-model.ts": [[60, 81]] };
const out = [];
for (const [file, ranges] of Object.entries(want)) {
  const key = Object.keys(cov).find((p) => p.endsWith("/" + file));
  if (!key) { out.push(`${file}: no coverage data`); continue; }
  const d = cov[key];
  const inRange = (line) => ranges.some(([a, b]) => line >= a && line <= b);
  for (const [id, loc] of Object.entries(d.statementMap)) {
    if (inRange(loc.start.line) && d.s[id] === 0) out.push(`${file}:${loc.start.line} statement`);
  }
  for (const [id, br] of Object.entries(d.branchMap)) {
    br.locations.forEach((loc, i) => {
      const line = loc?.start?.line ?? br.loc.start.line;
      if (inRange(line) && d.b[id][i] === 0) out.push(`${file}:${line} branch ${i}`);
    });
  }
}
console.log(out.length ? out.join("\n") : "uncovered=0");
' > "$V/uncovered.txt"; cat "$V/uncovered.txt"
```

- **Then**
  - 출력이 `uncovered=0` 한 줄이다. 도달할 수 없는 갈래가 남으면 ignore 주석을 달지 않고 progress.md §E.2에 근거와 함께 적으며, 그때는 남은 항목이 모두 그 기록에 있어야 한다.
  - 테스트 이름이 고정한 경우를 드러낸다(빈칸 없음, 빈칸 수와 번호가 맞음, 번호가 어긋남, 줄 수가 다름, 구분 표기 없음, 전각 콜론, `정답:` 표기, 스키마 실패, 응답 문구 3종, `exam` 그대로 통과, 앞의 두 분기에서 받은 `proposal`을 그대로 반환).

### AC-INFRA-007 — DB를 쓰는 세 흐름 (REQ-INFRA-008)

- **Given** `npm run test:db`가 띄운 PostgreSQL 18
- **When** `runtime/node/notes.db.test.ts`, `runtime/node/study.db.test.ts`, `runtime/assistant-store.test.ts`, `runtime/node/assistant.db.test.ts`를 실행한다(`npm run test:db > "$V/test-db.log" 2>&1`의 해당 파일 결과).
- **Then** 아래 경우가 이름 붙은 테스트로 모두 통과한다.
  - a. 문제: 최신 revision PATCH → 200, revision +1. 낡은 revision 또는 없는 id PATCH → 409와 `runtime/http.ts:16` 문구. 최신 revision DELETE → 200 `{id}`, 낡은 revision DELETE → 409. JSON이 아닌 본문 → 400. 인증 없음 → 401.
  - b. 시험: `questionNumbers`가 `[2, 1]`이거나 `[1, 1]`이면 400. 오름차순 번호와 있는 노트로 만든 시험은 저장된다.
  - c. 일괄 저장(DB 없음): UUID를 고정했을 때 만든 문장 목록과 순서(초안 갱신 → 강의 → 시험 → 문제마다 노트·시험 문항)와 인자가 기대값과 같고, 돌려준 초안의 receipt가 고른 항목 수와 맞다.
  - d. 일괄 저장(PostgreSQL 18): 새 초안을 save한 뒤 commit하면 200과 receipt가 오고, 그 owner의 notes·exams·exam_questions(강의를 고르면 courses도) 행이 생기며 시험 문항 위치는 1부터 차례로 붙는다. 그다음, 위치 999 문항이 이미 있는 시험에 commit하면 409이고, 새 행이 하나도 생기지 않으며, 초안에 receipt가 붙지 않는다.

### AC-INFRA-008 — 일괄 저장 SQL 실패 시 멈춤 (REQ-INFRA-009)

- **Given** AC-INFRA-007 d의 정상 경로 테스트
- **When** 정상 초안의 commit이 PostgreSQL 18에서 200이 아닌 응답(409 포함)이나 예외로 끝난다.
- **Then** 다음 둘 가운데 하나가 참이다.
  - 정상 경로 테스트가 통과했다(멈춤 조건이 일어나지 않았다).
  - run 단계가 멈췄고, progress.md §E.2에 실패한 문장, PostgreSQL 오류 코드와 메시지, 재현 명령이 있으며, 테스트 기대값이 실패를 정상으로 바꾸지 않았고, `sha256sum -c "$V/baseline.sha256"`에서 `runtime/assistant-store.ts`가 `OK`다.

### AC-INFRA-009 — 커버리지 하한 (REQ-INFRA-010)

- **Given** 동작 고정 테스트를 모두 갖춘 작업 트리(M1 완료)
- **When**
  - 임계값 없이 `npm run test:db -- --coverage`를 돌리고 `node -p 'JSON.stringify(require("./coverage/coverage-summary.json").total, null, 2)' > "$V/coverage-baseline.json"`으로 기준값을 남긴다.
  - `node -p 'const t=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); ["lines","functions","branches","statements"].map(k=>k+"="+Math.floor(t[k].pct)).join(" ")' "$V/coverage-baseline.json"`
  - 임계값을 설정한 뒤 `grep -nE "lines|functions|branches|statements" vitest.config.ts`
  - `npm run test:db -- --coverage > "$V/coverage.log" 2>&1; echo "exit=$?"`
- **Then**
  - `vitest.config.ts`의 `lines`·`functions`·`branches`·`statements` 임계값이 두 번째 명령이 출력한 네 값과 같다.
  - 측정 범위(`coverage.include`)가 기본값 k대로 명시돼 있다.
  - 마지막 실행이 `exit=0`이다.
- **보조 확인(합격 조건 아님)**: 임계값 하나를 기준값보다 1 높여 실행하면 종료 코드가 0이 아닌지 본다. 확인한 뒤 되돌리고 해시로 원상태를 확인한다.

### AC-INFRA-010 — CI 워크플로 구조 (REQ-INFRA-011)

- **Given** `.github/workflows/ci.yml`
- **When**
  - 파일을 읽고 `grep -n`으로 아래 항목의 줄 번호를 뽑는다.
  - 단계 순서는 줄 끝을 고정한 패턴으로 뽑는다: `grep -nE 'npm (ci|run (lint|typecheck|test:coverage|build:node|build))$' .github/workflows/ci.yml`. 마지막 단계 `npm run build`는 `npm run build:node`와 앞부분이 같으므로, `$`로 줄 끝을 고정해야 두 줄이 섞이지 않는다.
  - `git check-ignore -q .openai/hosting.json; echo "exit=$?"`
- **Then**
  - 트리거: `push`(`branches: [main]`), `pull_request`, `workflow_dispatch`.
  - 최상위 `permissions`는 `contents: read` 하나이고, `secrets.`를 쓰는 곳이 없다.
  - 검증 잡: `actions/checkout@v7`, `actions/setup-node@v7`(`node-version: 24`, `cache: npm`), `timeout-minutes`가 있다. 단계 grep이 뽑은 여섯 줄이 검증 잡 안에서 `npm ci` < `npm run lint` < `npm run typecheck` < `npm run test:coverage` < `npm run build:node` < `npm run build` 순서다.
  - 서비스 컨테이너: `image: postgres:18-bookworm`, `--health-cmd pg_isready`가 들어간 `options`, 잡 환경의 `TEST_DATABASE_URL`.
  - 머리 주석(목적·트리거·참조)이 있고 잡에 이름이 있다(`label-sync.yml` 관례).
  - `git check-ignore`가 `exit=1`이다(제외 대상 아님).
- **선택 확인(합격 조건 아님)**: actionlint 공식 컨테이너로 문법을 검사해 지적이 0건인지 본다. 쓸 수 없으면 AC-INFRA-016으로 넘긴다.

### AC-INFRA-011 — CI 순서 로컬 재현 (REQ-INFRA-011, REQ-INFRA-012)

- **Given** 생성물을 지운 작업 트리(`rm -rf .next dist coverage .vitest next-env.d.ts`, 모두 git 제외 생성물)
- **When** 아래를 차례로 실행하고 단계마다 `$V/repro-<번호>-<단계>.log`와 종료 코드를 남긴다. (1) `npm ci` (2) `npm run lint` (3) `npm run typecheck` (4) `npm run test:db -- --coverage` (5) `npm run build:node` (6) `npm run build` (7) `npm run typecheck`
- **Then** 일곱 단계 모두 종료 코드 0이고, (7)에 TS2305가 없다. (6) 전후의 `.next/types/routes.d.ts`와 `next-env.d.ts` 수정 시각을 기록한다(조사 §4.5의 미확인 항목을 위한 기록이며 합격 조건은 아니다).

### AC-INFRA-012 — Docker 컨텍스트와 이미지 빌드 (REQ-INFRA-013)

- **Given** 새 `.dockerignore`
- **When**

```bash
docker build -t problem-notebook:infra-001 . > "$V/docker-build.log" 2>&1; echo "exit=$?"
docker build --target build -t pn-infra-ctx . > "$V/docker-ctx-build.log" 2>&1; echo "exit=$?"
docker run --rm pn-infra-ctx sh -c 'for p in .claude .moai .github .git_hooks deploy examples vendor coverage .vitest README.md tsconfig.tsbuildinfo; do [ -e "$p" ] && echo "present:$p"; done; for p in .openai/hosting.json scripts/migrate-postgres.mjs scripts/vite vite.config.ts worker/index.ts; do [ -e "$p" ] || echo "missing:$p"; done; true' > "$V/docker-ctx.txt"; wc -l < "$V/docker-ctx.txt"
grep -cxE '\*\*/(\.env\*|\.dev\.vars\*|\*\.pem)' .dockerignore
grep -cE 'docker push|login-action|--push|push: true' .github/workflows/ci.yml
docker image rm problem-notebook:infra-001 pn-infra-ctx
```

- **Then**
  - 두 이미지 빌드가 모두 `exit=0`이다.
  - 컨텍스트 검사 출력이 0줄이다. 곧 빌드 단계 안에 `.claude`, `.moai`, `.github`, `.git_hooks`, `deploy`, `examples`, `vendor`, `coverage`, `.vitest`, `README.md`, `tsconfig.tsbuildinfo`가 없고, `.openai/hosting.json`, `scripts/migrate-postgres.mjs`, `scripts/vite/`, `vite.config.ts`, `worker/index.ts`가 있다.
  - 비밀 파일 패턴 검사(`grep -cxE`) 결과가 `3`이다. 곧 세 패턴(`**/.env*`, `**/.dev.vars*`, `**/*.pem`)이 각각 줄 전체로 한 줄씩 있다.
  - `ci.yml`의 Docker 잡은 `docker build`를 하고, push나 레지스트리 로그인이 없다(`grep -c` 결과 0).
  - 끝난 뒤 두 이미지가 지워져 있다.

### AC-INFRA-013 — PostgreSQL 18 (REQ-INFRA-014)

- **Given** `compose.yaml`, `scripts/test-db.sh`, `ci.yml`
- **When**
  - `grep -n "postgres:" compose.yaml scripts/test-db.sh .github/workflows/ci.yml`, `grep -n "postgres_data:" compose.yaml`
  - `POSTGRES_PASSWORD=verify-only DATABASE_URL=postgresql://unused NOTEBOOK_PASSWORD=unused docker compose -p pn-verify-pg18 up -d --wait db` → `docker compose -p pn-verify-pg18 exec -T db psql -U notebook -d notebook -tAc 'show server_version'` → `docker compose -p pn-verify-pg18 down -v`
- **Then**
  - 이미지 참조는 모두 `postgres:18-bookworm`이고, 태그 없는 `postgres`나 다른 판이 없다.
  - 볼륨 줄이 `postgres_data:/var/lib/postgresql`이다.
  - `up --wait`가 0으로 끝나고(상태 확인 통과), `server_version`이 `18.`으로 시작한다.
  - `down -v` 뒤 `docker volume ls`에 `pn-verify-pg18_postgres_data`가 남지 않는다. 프로젝트 이름을 따로 줘서 실제 `problem-notebook_postgres_data`는 건드리지 않는다.

### AC-INFRA-014 — README (REQ-INFRA-015)

- **Given** 고친 README
- **When**
  - `grep -nE 'postgres:18-bookworm|/var/lib/postgresql|pg_dumpall|docker volume rm|down -v|TEST_DATABASE_URL|npm test|npm run test:db|npm run typecheck' README.md > "$V/readme.txt"`
  - `grep -oE 'npm run [a-z:-]+' README.md | sort -u | while read -r _ _ s; do node -e 'process.exit(require("./package.json").scripts[process.argv[1]] ? 0 : 1)' "$s" || echo "missing:$s"; done`
  - 경고 문장(볼륨 새로 만들기의 데이터 삭제, 태그 없는 이미지, 테스트 DB 주소)은 README를 읽어 확인한다.
- **Then**
  - `postgres:18-bookworm`, `/var/lib/postgresql`, `pg_dumpall`, 볼륨 새로 만들기 명령과 경고, 태그 없는 이미지 경고, `npm test`, `npm run test:db`, `TEST_DATABASE_URL`, `npm run typecheck`가 모두 있다.
  - 두 번째 명령의 출력에 `missing:` 줄이 없다(README가 적은 npm 명령은 모두 `package.json`에 있다).
  - 테스트 DB 주소에는 지워져도 되는 DB만 넣으라는 경고가 있다.

### AC-INFRA-015 — 후속 기록 (REQ-INFRA-016)

- **Given** M4를 마친 SPEC 폴더와 백로그
- **When**
  - `moai todo | grep "^t2"`
  - `grep -n "E2\|E4\|E6\|E7\|E9\|E10\|E11\|t2" .moai/specs/SPEC-INFRA-001/progress.md`
  - `grep -n "85%\|fetch-depth\|SPEC-ASSIST-001\|t2" .moai/specs/SPEC-INFRA-001/plan.md`
- **Then**
  - 백로그에 카드 `t2`(SPEC-INFRA-001 후속)가 있고, 카드 문구에 7건(E2, E4, E6, E7, E9, E10, E11)과 선행 조건(로드맵 ② Playwright)이 있다.
  - progress.md §E.2에 7건의 파일과 위치(문맥 포함), 카드 번호 `t2`가 있다.
  - plan.md에 85% 요구의 시작 시점(로드맵 ②)과 두 전제(git 이력, checkout `fetch-depth`), SPEC-ASSIST-001과의 의존 관계, 카드 `t2`가 있다.

### AC-INFRA-016 — 첫 push 뒤 CI 통과 [보류: 2단계] (REQ-INFRA-011)

- **Given** 로드맵 ①을 마치고 사용자가 첫 커밋을 `main`에 push했다(OI-12 = B).
- **When** `gh run list --workflow ci.yml --branch main --limit 1 --json headSha,status,conclusion`; `gh run view <id> --json jobs`
- **Then** `headSha`가 push한 HEAD와 같고 `status`가 `completed`, `conclusion`이 `success`이며, 검증 잡과 Docker 잡이 모두 `success`다.
- **보류 이유**: 커밋이 0개이고 원격 `origin`에 브랜치가 없어(`git ls-remote --heads origin` 결과 없음) 지금은 확인할 수 없다. 1단계 완료 판정에 넣지 않고, Route A의 run → sync 전환 조건으로 쓴다.

## 3. 추적표 (REQ → AC)

| REQ | AC | 단계 |
|---|---|---|
| REQ-INFRA-001 | AC-INFRA-001 | 1 |
| REQ-INFRA-002 | AC-INFRA-002 | 1 |
| REQ-INFRA-003 | AC-INFRA-002 | 1 |
| REQ-INFRA-004 | AC-INFRA-003 | 1 |
| REQ-INFRA-005 | AC-INFRA-004 | 1 |
| REQ-INFRA-006 | AC-INFRA-005 | 1 |
| REQ-INFRA-007 | AC-INFRA-006 | 1 |
| REQ-INFRA-008 | AC-INFRA-007 | 1 |
| REQ-INFRA-009 | AC-INFRA-008 | 1 |
| REQ-INFRA-010 | AC-INFRA-009 | 1 |
| REQ-INFRA-011 | AC-INFRA-010, AC-INFRA-011, AC-INFRA-016 | 1, 2 |
| REQ-INFRA-012 | AC-INFRA-011 | 1 |
| REQ-INFRA-013 | AC-INFRA-012 | 1 |
| REQ-INFRA-014 | AC-INFRA-013 | 1 |
| REQ-INFRA-015 | AC-INFRA-014 | 1 |
| REQ-INFRA-016 | AC-INFRA-015 | 1 |

요구사항 16개가 모두 인수 기준을 하나 이상 가지며, 인수 기준 16개가 모두 요구사항을 하나 이상 가리킨다.

## 4. 경계 상황

- `TEST_DATABASE_URL`이 닿지 않는 주소면 globalSetup은 짧은 재시도 뒤 그 주소를 밝히며 실패한다. 테스트를 건너뛰지 않는다.
- Docker가 없는 로컬에서 `npm run test:db`는 이유를 밝히고 실패한다. `npm test`는 DB 테스트를 건너뛰고 그대로 돈다.
- 일부 파일만 커버리지와 함께 돌리면 하한 때문에 실패한다. 하한은 전체 실행에서만 의미가 있다(README에 적는다).
- Sites 빌드 뒤에 커밋할 때 pre-commit의 `moai gate`가 맨 `tsc`를 돌리면 TS2305가 날 수 있다. `npm run typecheck`를 한 번 돌리면 Next 타입이 다시 쓰여 풀린다(README에 적는다).
- 5432 포트를 다른 프로세스가 쓰고 있어도 로컬 테스트 DB는 빈 포트를 쓴다.
- E5에 주석을 두 개 달면 쓰이지 않는 disable 주석 경고가 생겨 경고가 10건이 된다. AC-INFRA-001에서 잡힌다.
- JSX 자식 위치의 주석을 `//`로 쓰면 그 글자가 화면에 그대로 찍힌다. JSX 자식 위치는 `{/* … */}` 형식이어야 한다.
- 다른 PC에 PostgreSQL 17 볼륨이 남아 있으면 18 컨테이너가 시작하자마자 끝난다. README의 덤프·복원 또는 새로 만들기를 따른다.
- CI 러너와 로컬의 Node 24 부 판이 달라 커버리지가 조금 다를 수 있다. 정수 내림이 1점 안쪽 차이를 흡수한다. 1점 이상 차이 나면 AC-INFRA-016 단계에서 CI 측정값의 내림으로 고치고 근거를 기록한다.

## 5. 품질 게이트와 완료 정의

### 5.1 품질 게이트 (TRUST 5)

- **Tested**: AC-INFRA-003~009, 011. 커버리지 하한은 85% 목표(`quality.yaml:16`)가 아니라 측정한 기준값이다(U3). 85%는 로드맵 ②부터 새 코드에 적용한다.
- **Readable**: AC-INFRA-001(오류 0, 경고 9 이하).
- **Unified**: 저장소에 포매터 설정이 없다. 새 파일은 주변 파일의 형식을 따른다.
- **Secured**: CI는 읽기 권한만 쓰고 비밀값이 없다. Docker 컨텍스트는 로컬 비밀 파일과 도구 설정을 뺀다. 테스트 DB는 개발 DB 주소를 쓰지 않는다.
- **Trackable**: 증거는 `$V`에 남기고 progress.md §E.2에 경로를 적는다. 첫 커밋 메시지는 한국어(`git_commit_messages: ko`)다.

### 5.2 완료 정의

- 1단계 인수 기준 15개(AC-INFRA-001~015)가 통과했다.
- 증거 경로가 progress.md §E.2에 있다.
- 변경 목록 밖 파일이 바뀌지 않았다. 보호 파일 13개의 해시가 같고, 전체 파일 해시 비교(plan.md §E.1)에서 바뀐 파일은 모두 [MODIFY] 줄에, 새 파일은 모두 [NEW] 줄에 있다.
- 멈춤 조건이 일어났다면 사용자 결정이 기록돼 있다.
- 첫 push 뒤 AC-INFRA-016을 확인하고 sync로 넘어간다.
