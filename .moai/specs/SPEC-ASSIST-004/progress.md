# SPEC-ASSIST-004 진행 기록

## §E.1 Plan-phase Audit-Ready Signal

계획 단계 기록(2026-12-10, manager-spec 작성)

- plan_status: audit-ready
- plan_complete_at: 2026-12-10
- **작업 위치**: 작업 트리 `.claude/worktrees/admin-models`, 브랜치 `feat/SPEC-ASSIST-004-admin-models`, 기준 origin/main `c0cbd4f`.
- **Tier**: M. 산출물은 spec.md, plan.md, acceptance.md와 이 진행 기록이다. 요구사항 12개, 인수 기준 12개(Tier M 한도 16 안).
- **사용자 결정(D28)**: 관리자만 웹 화면에서 지정하고, 관리자는 서버 설정으로 한 번 지정한다. 다시 논의하지 않는다.
- **계획 단계 기본값**: D29~D35(spec.md §2).
- **계획 감사 뒤 수정(2026-12-10, spec.md 0.1.1)**: 사용자 결정 두 가지를 반영했다. D33은 고른 모델이 새 목록에 있으면 그대로 두는 것으로 확정해 plan.md의 확인 요청 표시를 지웠다. D32는 저장 때 LiteLLM 목록으로 막지 않고 `modelWarnings` 경고만 돌려주게 했다. 감사의 작은 지적도 고쳤다: 되돌리기의 `text/plain` 400(AC-005), 시간 초과 시험 방법(AC-008), `allowed`는 규칙에 맞는 이름만(AC-007), AI 모드가 아닐 때 지금 쓰일 모델 `null`(AC-007·008), 경로 수 문장, 항목별 검사(`["auto,strong"]` → 400, AC-010), 서버 설정 순서(plan.md §A.4), 화면 확인을 AC-ASSIST-004-012로 묶음.
- **구현 승인**: 사용자가 2026-12-10 이 변경으로 구현을 승인했다(오케스트레이터 전달).
- **SPEC ID 확인**: `[[ "SPEC-ASSIST-004" =~ ^SPEC(-[A-Z][A-Z0-9]*)+-[0-9]{3}$ ]]` → `PASS`. 같은 ID의 폴더 없음.
- **검증하지 않은 사항**: plan.md §B.2의 U1·U2.
- **하지 않은 단계**: 코드 구현, git 커밋·푸시, 계획 감사(plan-auditor는 오케스트레이터가 부른다).

## §E.2 Run-phase Evidence

### 작업 위치 (2026-12-10, manager-develop, cycle_type tdd)

- 위임문의 작업 트리 `.claude/worktrees/admin-models`를 대상으로 한 git 명령을 격리 가드가 거부했다. 같은 기준 `c0cbd4f`의 격리 작업 트리 `.claude/worktrees/agent-a723361ad8a67a52e`(브랜치 `worktree-agent-a723361ad8a67a52e`)에서 구현하고 커밋했다. `feat/SPEC-ASSIST-004-admin-models`는 바꾸지 않았다.
- SPEC 문서 네 개는 `admin-models`의 커밋하지 않은 파일을 복사해 왔다. `admin-models`에는 같은 이름의 추적하지 않는 파일이 남아 있어, 이 브랜치를 가져가기 전에 치워야 한다.
- 커밋: M1 `53e019d`, M2 `1768288`, M3 `05e4fe3`, M4 `5ba1883`, 시험 제목 고침 `281c4e1`.
- 기준선(`c0cbd4f`): lint 종료 0(경고 8), typecheck 종료 0, 시험 700개 통과, 커버리지 81.87 / 76.5 / 87.4 / 84.04(문장 / 분기 / 함수 / 줄).

### RED (구현 전에 잡은 실패 출력)

`npm run test:db -- runtime/admin-emails runtime/assistant-models.test runtime/node/admin-models runtime/node/session runtime/node/protection app/admin-models-model`, 종료 1.

```
TypeError: modelNames is not a function
AssertionError: expected { Object (email) } to deeply equal { …(2) }
Error: Cannot find module './admin-models-model' imported from .../app/admin-models-model.test.ts
Error: Cannot find module './admin-emails' imported from .../runtime/admin-emails.test.ts
Error: Cannot find module '/runtime/sites/admin-models' imported from .../runtime/node/admin-models.db.test.ts
 Test Files  5 failed | 1 passed (6)
      Tests  12 failed | 61 passed (73)
```

- `protection.test.ts`의 관리자 경로 사례는 처음부터 통과했다. 기존 `protect`가 이미 막으므로 새 코드를 더하지 않는 계획과 같다.
- 거절 시험이 검사 누락을 잡는지 보려고, 구현 뒤 `refusal()`의 맨 앞에 `return null;`을 넣고 `admin-models.db.test.ts`를 돌렸다. `Tests  6 failed | 25 passed (31)`(401, 403, 설정 없음 3가지, 보낸 신원 무시). 넣은 줄은 지웠다.

### 인수 기준

DB 시험의 증거는 `npm run test:db`의 임시 PostgreSQL 18에서 돈 결과다.

| AC | 결과 | 확인 명령 | 관찰한 출력 |
|---|---|---|---|
| 001 관리자 판정 | PASS | `test:db -- runtime/admin-emails ... --reporter=verbose` | `관리자 판정` 사례 6개 ✓ |
| 002 401·403 | PASS | `runtime/node/admin-models` | `... 모두 401이다`, `... 모두 403이고 DB를 바꾸거나 LiteLLM을 부르지 않는다` ✓ |
| 003 설정 없음 | PASS | `admin-models`, `session` | `ADMIN_EMAILS가 undefined/""/" , "이면 ... 403` ✓, 세션 확인 `admin: false` ✓ |
| 004 보낸 신원 무시 | PASS | `admin-models` | `본문·머리글·쿼리에 담긴 관리자 신원은 믿지 않는다` ✓ |
| 005 다른 사이트·비JSON | PASS | `protection`, `admin-models` | `... 저장과 되돌리기는 403이다` ✓, `JSON이 아닌 저장과 되돌리기는 400` ✓ |
| 006 세션 확인과 메뉴 | PASS | `session`, `admin-models-model` | `... admin: true로 알린다` ✓, 메뉴 사례 ✓ |
| 007 계정 목록 | PASS | `admin-models`, `admin-models-model` | `계정 목록 읽기` 2개, `모델 체크 목록`, `저장할 모델 순서` ✓ |
| 008 LiteLLM 못 읽음 | PASS | `admin-models` | 다섯 경우 ✓ |
| 009 저장 | PASS | `admin-models`(스크립트 보기 명령은 `spawnSync`) | `허용 모델 저장` 3개 ✓ |
| 010 잘못된 저장 | PASS | `admin-models` | `잘못된 저장` 사례 ✓ |
| 011 1·2 | PASS | `admin-models` | `기본 모델로 되돌리기` ✓, `Sites의 관리자 API` ✓ |
| 011 3·4 | PASS | `git diff --stat c0cbd4f -- scripts/set-user-models.mjs runtime/node/set-user-models.test.ts db/schema.ts db/postgres/schema.ts drizzle drizzle-postgres package.json package-lock.json ...`, `git diff --name-only --diff-filter=M c0cbd4f -- runtime/sites` | 둘 다 출력 없음 |
| 011 5 | PASS | `npm run build:node`, `npm run build` | 종료 0, 0. Node 빌드에 `ƒ /api/admin/models`. Sites 빌드에는 404 처리기만 있고 `관리자만 쓸 수 있어요`는 없다 |
| 011 6 | PASS | `deploy/ci/check-manifests.sh`, `bash deploy/ci/test/check-manifests-test.sh` | `check-manifests: ok`, `요약: 통과 68, 실패 0` |
| 011 7 | PASS | `kubectl kustomize deploy/k3s` + `yq` | `ADMIN_EMAILS` ← Secret `problem-notebook` 키 `ADMIN_EMAILS`, `optional: true` |
| 012 화면 | PASS-WITH-DEBT | 헤드리스 크롬 CDP(아래) | 34개 줄 모두 PASS. 손 확인과 compose는 하지 않았다 |

### AC-ASSIST-004-012 화면 확인

- 방법: 커밋하지 않은 임시 구동 파일을 `npm run test:db`로 돌렸다(확인 뒤 지움). `next start`(방금 만든 `build:node`), 임시 PG18, 가짜 LiteLLM, `chrome-headless-shell` 1243. 빠진 라이브러리 4개와 한글 글꼴은 이 컴퓨터에 이미 있던 것을 읽기만 했다. 1280px와 390px.
- 결과 줄: `.moai/state/verify/SPEC-ASSIST-004/browser-lines.txt`(gitignore 대상).
- 1. M에게 메뉴가 보이고(사이드바, 더보기 시트) U에게는 없다. U가 `#accounts`를 열면 문제 화면이다: PASS
- 2. 체크와 기본 모델을 정해 저장하면 그 계정 아래에 안내와 목록에 없는 이름의 경고가 보이고, 확인 창 뒤 되돌리면 되돌렸다는 안내가 보인다. DB 행도 확인했다: PASS
- 3. 가짜 LiteLLM을 끄면 안내가 보이고 체크 목록에는 계정의 이름(`hidden`, `auto`)만 나온다: PASS
- 첫 실행의 390px 실패 3줄은 구동 파일의 결함이었다(되돌려서 없어진 행을 `update`함). upsert로 고쳐 다시 돌렸다.

### 품질 게이트

| 명령 | 종료 | 끝부분 |
|---|---|---|
| `npm run lint` | 0 | `✖ 8 problems (0 errors, 8 warnings)` (`5ba1883`) |
| `npm run typecheck` | 0 | (`5ba1883`, 두 빌드 뒤) |
| `npm run test:db -- --coverage` | 0 | `Test Files 27 passed`, `Tests 759 passed`, 83.27 / 78.04 / 88.48 / 85.22 (`281c4e1`) |
| `npm run build:node`, `npm run build` | 0, 0 | (M4 커밋 전의 같은 트리) |
| `docker build` | 0 | 로컬 태그로 만든 뒤 지움 |

- 새 코드 커버리지: `admin-emails.ts`, `admin-models-model.ts`, `node/admin-models.ts`, `node/auth.ts`, `assistant-models.ts` 모두 줄·분기·함수 100%. `app/admin-models.tsx`는 커버리지 범위 밖이다(C-24).

### 확인하지 않은 것

- U1: `kubectl patch secret --type merge`의 `stringData` 병합. 클러스터를 부르지 않았다.
- CI(원격)와 운영 배포. 푸시하지 않았다.
- AC-012의 손 확인, compose로 띄운 앱, 실제 휴대폰, 실제 LiteLLM.
- 실제 LiteLLM이 이름 규칙에 맞지 않는 이름(예: `*`가 든 이름)을 돌려주면 체크 목록에 보이지만 저장은 400이 된다. SPEC은 후보를 거르라고 하지 않아 그대로 두었다.

## §E.3 Run-phase Audit-Ready Signal

```yaml
run_complete_at: 2026-12-10
run_commit_sha: 281c4e1
run_status: audit-ready
ac_pass_count: 11
ac_pass_with_debt_count: 1  # AC-ASSIST-004-012: 손 확인 대신 헤드리스 브라우저
ac_fail_count: 0
preserve_list_post_run_count: 0  # 바꾸지 않는 파일의 diff 없음
l44_pre_commit_fetch: not-run  # 격리 작업 트리의 새 브랜치, 푸시 없음
l44_post_push_fetch: not-run
new_warnings_or_lints_introduced: 0
cross_platform_build:
  build_node: pass
  build_sites: pass
  docker_build: pass
total_run_phase_files: 28  # SPEC 문서 4개 포함
m1_to_mN_commit_strategy: milestone-per-commit
```

## §E.4 Sync-phase Audit-Ready Signal

_<sync 단계 대기>_
