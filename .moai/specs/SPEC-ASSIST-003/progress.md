# SPEC-ASSIST-003 진행 기록

## §E.1 Plan-phase Audit-Ready Signal

계획 단계 기록(2026-12-04, manager-spec 작성)

- **사용자 결정(2026-12-04)**
  - 계획 승인: Decision Point 1에서 Proceed. 계획 단계 기본값 여덟 가지가 D20~D27로 확정되었다
  - Tier: M. 산출물은 spec.md, plan.md, acceptance.md이고, spec-compact.md와 이 진행 기록을 함께 둔다
  - D13~D19: 계획 요청에 담긴 결정(키 하나, 기본 모델, 관리자 스크립트, "AI 모델" 고르기, 생성마다 재확인, 사진 모델 공용, Node 전용). 내용은 spec.md §2
- **작업 위치**: 작업 트리 `.claude/worktrees/assistant-models`, 브랜치 `worktree-assistant-models`, 기준 origin/main `3778d1a`. 기준 브랜치 판단(BODP)에서 관련 신호가 없어 origin/main을 기준으로 했다.
- **GitHub 이슈**: 없다(`--issue` 플래그 없음).
- **하네스 수준**: thorough. 허용 목록으로 권한을 강제하고, DB 마이그레이션과 공개 API 변경이 들어 있어서다.
- **병렬 조사(FO-PLAN-2 렌즈 분산)**: 건너뛰었다. 계획 감사는 plan-auditor 한 경로로 한다.
- **sync-auditor 교차 확인**: thorough 수준의 계획 단계 교차 확인은 sync 단계로 미뤘다. sync-auditor는 정의상 구현 뒤에만 쓰도록 범위가 정해져 있다.
- **코드 위치 확인**: 계획 문서의 파일과 줄 위치는 2026-12-04에 `3778d1a`에서 다시 읽어 확인했다. 계획 초안에서 틀린 줄 번호 세 곳(`test/global-setup.ts`, `package.json`의 스크립트 줄, `scripts/create-user.mjs`의 트랜잭션)을 문서를 쓸 때 바로잡았다. 다른 SPEC을 인용한 문구(SPEC-ASSIST-001 D1·REQ-ASSIST-007·AC-ASSIST-006, SPEC-ASSIST-002 D9~D12)와 jsonb 저장 위험 설명(SPEC-INFRA-001 progress.md §E.2 M1)도 원문을 다시 읽고 맞췄다.
- **검증하지 않은 사항**: 여섯 건을 plan.md §B.3(U1~U6)에 남겼다.
- **LSP 기준선**: 계획 단계에서는 잡지 않았다. 이번 위임은 SPEC 폴더 안에만 쓰도록 제한되어 있다. run 단계 사전 조건(plan.md §C의 P-4)으로 옮겼다.
- **일부러 건너뛴 단계**: SPEC 폴더 밖에 쓰는 단계(라우팅 기록, 계획 HTML 보고서, 인계·메모리 저장, git 커밋)는 하지 않았다.
- **미결 질문**: 없다.
- **계획 감사 반복 1(2026-12-04)**: plan-auditor 판정 FAIL, 점수 0.78(Tier M 통과 기준 0.80), 필수 항목 MP-2 실패. 보고서는 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-1.md`다. 아래 결함 번호는 그 보고서의 번호이며 이 SPEC의 결정 번호(D13~D27)와 다르다.
  - 고친 결함: 1~7(차단)과 8~13, 15. spec.md를 0.1.1로 올리고 HISTORY에 고친 내용을 적었다. 바꾼 요구사항과 인수 기준은 spec-compact.md에도 옮겼다.
  - 결함 14: 고르기를 보일지 정하는 비교 하나(`choices.length >= 2`)를 순수 함수나 새 파일로 떼지 않았다. 대신 AC-ASSIST-003-001·004의 화면 확인을 SPEC-ASSIST-002 M2 방식의 스크립트 헤드리스 브라우저 확인으로 바꾸고, 결과를 `.moai/state/verify/SPEC-ASSIST-003/m3-browser-check.txt`에 남기게 했다. 이유와 방법은 plan.md §A.2 4번에 있다.
  - 결함 16: `related_specs`를 그대로 두었다. `depends_on`으로 바꾸면 SPEC-ASSIST-001·002가 아직 `draft`라(2026-12-04 확인) run 단계 진입 때의 의존성 검사에 막힌다.
  - 결함 17: 조치하지 않았다. SPEC-ASSIST-001·002의 상태 정리는 그 SPEC들의 sync 단계 일이다.
  - 이번에 다시 읽은 코드(`3778d1a`): `app/prompt-settings.tsx:37`, `:43`, `:86-99`, `:172`, `app/globals.css:409`, `:419-422`, `app/api-client.ts:8`, `runtime/assistant-service.ts:72-83`, `runtime/node/prompts.ts:24-28`, `runtime/node/assistant.ts:41-42`, `scripts/create-user.mjs:11-14`, `:53`, `vitest.config.ts:17`, `:25`, `.gitignore:76`, `package-lock.json`의 esbuild 항목. 이 작업 트리에는 `node_modules`가 없었고, 헤드리스 크롬은 저장소 밖에 있었다(plan.md §B.3 U6).
- **계획 감사 반복 2(2026-12-04)**: plan-auditor 판정 PASS, 점수 0.90(Tier M 통과 기준 0.80), 필수 항목 MP-1~MP-7 모두 통과(MP-4는 해당 없음으로 자동 통과). 보고서는 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-2.md`다. 감사가 새로 찾은 결함 N1~N5(N1·N2는 blocking, N3~N5는 optional)를 실행 승인 전에 모두 고쳤고, spec.md를 0.1.2로 올렸다(HISTORY `spec.md:26`). 아래 줄 번호는 고친 뒤의 것이다.
  - N1: REQ-ASSIST-003-008(`spec.md:153`, `:155`)에 다른 모델을 고르면 곧바로 저장을 요청하고, 고르기 바로 아래 줄에 성공하면 저장 안내를, 실패하면 오류 안내를 보이며 선택을 저장되어 있던 모델로 되돌리는 동작을 넣었다. AC-ASSIST-003-001의 헤드리스 브라우저 확인은 `auto`가 저장된 화면에서 `strong`을 고른다(`acceptance.md:26`). 두 장면 모두 PATCH 1회와 본문 `{"model":"strong"}`을 보고, 200이면 `role="status"` 줄의 `저장했어요. 다음 AI 요청부터 써요.`를, 400이면 `role="alert"` 줄과 `auto`로 되돌아간 선택을 본다(`:33-36`). 가짜 서버의 요청 기록과 "아래" 판단 규칙은 공통 전제(`:13`, `:15`)에 적었다. plan.md의 저장 안내(`:96`), 장면(`:102-103`), §E(`:294`), M3(`:349`, `:352`)도 맞췄다.
  - N2·N5: REQ-ASSIST-003-004(`spec.md:137`)에서 이름을 모를 때의 문구를 `알 수 없어요`로 정했다. AC-ASSIST-003-002에 5번(자식 환경에 `LITELLM_*` 없이 보기, `acceptance.md:48`, `:54`)을 더하고, 3번(`:52`)과 5번에 부분 문자열 `기본 모델`을 적었다. Given은 `LITELLM_MODEL=auto`를 1~3에만 넣는다(`:42`). 경계 상황은 5번을 가리킨다(`:220`). plan.md의 보기 명령(`:71`), 출력 문구 목록(`:79`), §E(`:295`)도 맞췄다.
  - N3: AC-ASSIST-003-005 1번의 입력을 ` auto , other , auto ,`로 바꾸고(`acceptance.md:81`), 저장된 목록이 `auto`, `other` 순서인지 본다(`:84`). Given은 그대로 두어 새 목록에 없는 고른 모델 `strong`이 지워진다. 경계 상황(`:211`)과 plan.md §E(`:298`)도 맞췄다.
  - N4: REQ-ASSIST-003-010(`spec.md:165`)과 용어 "허용 모델 목록"(`spec.md:40`)에 저장된 목록에서 이름 규칙에 맞지 않는 항목만 버린다는 규칙을 적었다. AC-ASSIST-003-014에 계정 E(`{"auto","bad name"}`)의 4번을 더하고(`acceptance.md:186`, `:191`, `:196`), 제목과 추적표에 REQ-ASSIST-003-010을 더했다(`:184`, `:254`). 2번의 "2까지 LiteLLM 호출 0회"가 그대로 맞도록 E는 4번에 따로 두었고, 3번은 "3에서 보낸 요청"으로 범위를 적었다(`:195`). 인수 기준은 15개 그대로다. plan.md의 읽기 규칙(`:33`, `:48`), §E(`:307`), A9(`:437`)도 맞췄다.
  - 바꾼 요구사항과 인수 기준은 spec-compact.md에도 옮겼다(REQ-ASSIST-003-004·008·010은 `:17`, `:24`, `:29`, 시험 대역은 `:41`, AC-ASSIST-003-001·002·005·014는 `:43`, `:44`, `:47`, `:56`).
- **계획 감사 반복 3(2026-12-04)**: plan-auditor 판정 PASS, 점수 0.95(Tier M 통과 기준 0.80), 필수 항목 MP-1~MP-7 모두 통과(MP-4는 해당 없음으로 자동 통과). 계획 단계의 세 번째이자 마지막 감사다. 보고서는 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-3.md`다. 감사가 새로 찾은 결함 N6~N10(N6은 blocking, N7~N10은 optional)을 모두 고쳤고, spec.md를 0.1.3으로 올렸다(HISTORY `spec.md:27`). 아래 줄 번호는 고친 뒤의 것이다. HISTORY에 한 줄이 늘어 spec.md의 그 아래 줄은 하나씩 밀렸으므로, 반복 2 기록의 spec.md 줄 번호 `:153`, `:155`, `:137`, `:165`, `:40`은 지금 `:154`, `:156`, `:138`, `:166`, `:41`이다.
  - N6: AC-ASSIST-003-001의 헤드리스 브라우저 확인에서 가짜 서버가 주는 목록을 `["strong","auto"]`로 바꿔 지금 쓰일 모델 `auto`가 첫 항목이 아니게 하고, 그 까닭을 한 문장으로 적었다(`acceptance.md:26`). 첫 항목을 선택해 보이는 구현은 고르기 전 선택(`:33`)에서, 실패했을 때 첫 항목으로 되돌리거나 되돌리지 않는 구현은 400 장면(`:36`)에서 떨어진다. Then 줄의 기대값(`:33-36`의 `auto`, `strong`, `auto`)은 바꾸지 않았다. plan.md의 장면(`:102`)과 spec-compact.md(`:43`)도 같은 순서로 맞췄다.
  - N7: 공통 전제의 "아래" 판단 규칙에 줄의 `top`과 고르기의 `bottom`의 차이가 48px 이하라는 상한을 더했다(`acceptance.md:15`, spec-compact.md `:41`).
  - N8: 고른 모델 저장이 400일 때의 응답 본문을 `{"error":"고를 수 없는 모델이에요."}`로 정하고, 지시문용 `invalid()`(`runtime/node/prompts.ts:12`)를 쓰지 않는다고 적었다(plan.md `:87`). AC-ASSIST-003-001의 가짜 서버는 400 장면에서 같은 본문을 돌려주고(`acceptance.md:26`), 400 장면 Then은 `role="alert"` 줄의 글자가 `고를 수 없는 모델이에요.`인지와 고르기 아래에 `role="status"` 줄이 보이지 않는지를 본다(`:36`). REQ-ASSIST-003-009는 400만 말하고 문구는 정하지 않으므로 문장을 그대로 두고, 문구는 plan.md와 AC-ASSIST-003-001에만 적었다. AC-ASSIST-003-007은 바꾸지 않았다. plan.md의 장면과 보는 것(`:102-103`), M3 끝난 조건(`:352`), spec-compact.md(`:43`)도 맞췄다.
  - N9: REQ-ASSIST-003-008(`spec.md:156`)에서 저장에 실패했을 때 되돌릴 대상을 "저장되어 있던 모델"에서 "고르기 전의 모델(지금 쓰일 모델)"로 바꿨다. 고른 모델이 없는 계정에서도 대상이 정해진다. spec-compact.md의 REQ 본문(`:24`)과 plan.md(`:96`, `:349`)도 같은 말로 맞췄다.
  - N10: plan.md(`:96`)에서 `send` 인용(`:86-99`)을 "서버 안내를 보이고" 바로 뒤로 옮기고, 선택을 되돌리는 것은 `send`에 없는 새 동작이라고 적었다.
  - 다시 감사: 계획 산출물이 바뀌었으므로 run 단계의 Plan Audit Gate가 이 변경분(N6~N10)을 다시 감사한다.
- **감사 통과 신호**(2026-12-04, 오케스트레이터 기록): 반복 3 PASS 0.95 뒤 N6~N10 수정본(0.1.3)을 `moai spec lint`(결과 없음), REQ 15개와 AC 15개, AC가 다루지 않는 REQ 0개, spec.md와 spec-compact.md의 REQ 문장 일치로 다시 확인했다. 리뷰 보고서 세 개는 이 폴더의 `plan-audit-review-1.md`~`-3.md`로 복사해 두었고(원본은 `.moai/reports/plan-audit/`에 그대로 있다), 계획 보고서는 `.moai/reports/plan-html/SPEC-ASSIST-003-plan.html`에 만들었다.
- plan_complete_at: 2026-12-04T22:11:12+09:00
- plan_status: audit-ready
- **run 단계 Plan Audit Gate**(2026-12-04, 오케스트레이터 기록): 반복 3 뒤 산출물이 바뀌어 저장된 판정을 다시 쓸 수 없으므로 plan-auditor가 다시 감사했다. 판정 PASS, 점수 0.97(Tier M 기준 0.80), MP-1~MP-7 통과(MP-4는 해당 없음). N6, N7, N9, N10은 처방대로 풀렸고, N8은 AC-ASSIST-003-007 쪽이 남아 N11로 다시 적혔다.
  - N11(optional): 고른 모델 저장 400의 실제 응답 본문(plan.md:87)을 확인하는 인수 기준이 없다. SPEC은 그대로 두고, run 위임 지시의 제약(Section D)에 이 본문을 DB 시험에서 확인하라고 적는다. 해시 대상이 바뀌지 않으므로 Gate를 다시 돌리지 않는다.
  - N12(optional): spec-compact.md:43 Then에 acceptance.md:30과 같은 한정어 "설정 응답(스크립트가 쓰고 앱이 읽은 값)의"를 넣었다. spec-compact.md는 해시 대상이 아니다.
- audit_verdict: PASS
- audit_report: .moai/reports/plan-audit/SPEC-ASSIST-003-review-4.md
- audit_at: 2026-12-04T13:36:37Z
- auditor_version: plan-auditor (opus)
- plan_artifact_hash: 9ac13a52b5bb2d3cd1add8873d2313e85527e7871f8d0217bca5507f64cb4760

## §E.2 Run-phase Evidence

### M1 — 저장 모양과 모델 규칙 (2026-12-05, manager-develop, cycle_type ddd)

#### 작업 위치

- manager-develop 정의의 `isolation: worktree` 때문에 이 실행은 `3778d1a`에서 새로 만든 격리 작업 트리 `.claude/worktrees/agent-a79c148c522359056`(브랜치 `worktree-agent-a79c148c522359056`)에서 돌았다. 위임문의 `worktree-assistant-models`(`6f8c20f`)는 다른 작업 트리에 있고, 격리 가드가 그 트리를 대상으로 한 git 명령을 거부했다.
- 이 격리 트리 안에서만 `git merge --ff-only 6f8c20f`(고유 커밋 없음)를 실행해 그 위에 쌓았다. `worktree-assistant-models`는 건드리지 않았다.
- 격리 트리에는 `node_modules`가 없어 `npm ci --no-audit --no-fund`로 잠금 파일 그대로 설치했다.

#### 사전 점검 (plan.md §C P-1~P-4, 기준 `6f8c20f` 깨끗한 트리)

| 항목 | 명령 | 결과 |
|---|---|---|
| P-1 | `git rev-parse --short HEAD`, §C 표의 기호를 `grep -n` | `6f8c20f`. `3778d1a`와의 차이는 이 SPEC 폴더의 문서 8개뿐이고, 기호의 위치와 동작은 plan.md의 줄 번호와 같았다 |
| P-2 | `docker info`, `npm run test:db -- runtime/node/prompts.db.test.ts` | 종료 코드 0(서버 29.9.1), `Test Files 1 passed (1)`, `Tests 5 passed (5)` |
| P-3 | `node --version` | `v24.22.2` |
| P-4 | `npm run lint` | 종료 코드 0, `8 problems (0 errors, 8 warnings)` |
| P-4 | `npm run typecheck` | 종료 코드 0 |
| P-4 | `npm run test:db -- --coverage` | 종료 코드 0, `Test Files 17 passed (17)`, `Tests 520 passed (520)`, Statements 80.12% (754/941), Branches 74.39% (555/746), Functions 86.4% (197/228), Lines 82.66% (615/744) |
| P-4 LSP | LSP 진단 도구 없음 | typecheck와 lint로 대신했다 |

증거 파일(`.moai/state/verify/SPEC-ASSIST-003/`): `m1-p2-docker-info.txt`, `m1-p2-prompts-db.txt`, `m1-base-lint.txt`, `m1-base-typecheck.txt`, `m1-base-coverage.txt`.

#### 주장 (Claim)

M1이 맡은 인수 기준의 부분과 불변 조건이다. 인수 기준 전체가 끝난 것은 아직 없다.

| 항목 | 상태 | 실제 출력 |
|---|---|---|
| AC-ASSIST-003-009 a (모두 있으면 경고 없음) | PASS | `✓ LiteLLM 대조 > a: 이름이 모두 목록에 있으면 경고가 없다` |
| AC-ASSIST-003-009 b (없는 이름마다 경고) | PASS | `✓ … b: 목록에 없는 이름마다 경고가 하나씩 나온다(대소문자 구분)` |
| AC-ASSIST-003-009 c (연결 실패·시간 초과·형식 오류) | PASS | `✓ … c:` 8개 경우(연결 실패, 시간 초과, 401, JSON 아님, `null`, `data` 없음, 배열 아님, `id` 없음) 모두 `확인하지 못했어요` 경고 하나, 키 없음 |
| AC-ASSIST-003-009 d (주소가 없으면 조회 안 함) | PASS | `✓ … d:` `undefined`, `""`, `"  "` |
| AC-ASSIST-003-009 e (`/v1` 규칙, Bearer 머리글) | PASS | `✓ … e:` `http://h`, `http://h/v1`, `http://h/v1/` → `http://h/v1/models` 1회, 키가 없으면 머리글 없음. 제한 시간 10초 이하 확인 |
| AC-ASSIST-003-009 f | 범위 밖 | 스크립트 실행 시험은 M4 |
| AC-ASSIST-003-008 규칙 부분 | PASS | `","` → `모델 이름이 없어요`, `bad name`·`-x` → `쓸 수 없는 모델 이름`과 그 이름, 21개 → `20개`, 129자 → `128자` |
| AC-ASSIST-003-008 인자·이메일 3개 경우 | 범위 밖 | 인자 없음, `not-an-email auto`, `auto --reset`은 스크립트(M4) |
| AC-ASSIST-003-014 규칙 부분 | PASS | `[]`, `["bad name"]` → 정할 수 없음(`model: null`), `["auto","bad name"]` → `["auto"]`와 `auto`. 글 모양 목록(`'["auto","strong"]'`)도 정할 수 없음 |
| AC-ASSIST-003-005의 정하기 규칙 | PASS | 고른 모델 `gone`·`null`·`aut`·`Auto` → 첫 항목, ` auto , other , auto ,` → `["auto","other"]` |
| M1 끝난 조건: 단위 시험 | PASS | `Test Files 1 passed (1)`, `Tests 51 passed (51)` |
| M1 끝난 조건: `test:db`에서 새 마이그레이션 적용 | PASS | 전체 실행 `Tests 571 passed (571)`(`test/global-setup.ts`가 마이그레이션 실패 시 중단), 별도 확인에서 `migrate exit=0`과 새 표의 칸·제약 조회 |
| M1 끝난 조건: typecheck | PASS | 종료 코드 0 |
| lint 경고 9개 이하 | PASS | 종료 코드 0, `8 problems (0 errors, 8 warnings)`(기준선 8) |
| 커버리지 하한 | PASS | Statements 80.83%, Branches 75.38%, Functions 86.77%, Lines 83.16% |
| 새 규칙 모듈 커버리지 85% 이상 | PASS | `runtime/assistant-models.ts` statements 100% (38/38), branches 100% (30/30), functions 100% (13/13), lines 100% (26/26) |
| Sites·D1 불변 | PASS | `git diff --stat 3778d1ae2c23df34c2225b994ff327e5dc833df0 -- runtime/sites db/schema.ts drizzle` 출력 없음 |
| 의존성 불변 | PASS | `git diff --stat 3778d1ae2c23df34c2225b994ff327e5dc833df0 -- package.json package-lock.json` 출력 없음 |
| 규칙 모듈은 가져오기 없이 지울 수 있는 타입 문법만 | PASS | `tsc --erasableSyntaxOnly … runtime/assistant-models.ts` 종료 코드 0, `grep -c "^import"` → `0`, `node -e 'import("./runtime/assistant-models.ts")'` 성공 |

#### 증거 (Evidence)

구현 전 실패(RED). `runtime/assistant-models.ts`가 없는 상태에서 `npx vitest run runtime/assistant-models.test.ts`(`m1-red.txt`):

```
 FAIL  runtime/assistant-models.test.ts [ runtime/assistant-models.test.ts ]
Error: Cannot find module './assistant-models' imported from /home/antam2010/workSpace/_myproject/problem-notebook/.claude/worktrees/agent-a79c148c522359056/runtime/assistant-models.test.ts
 ❯ runtime/assistant-models.test.ts:3:1
 Test Files  1 failed (1)
      Tests  no tests
```

구현 뒤 `npx vitest run runtime/assistant-models.test.ts --coverage --coverage.include=runtime/assistant-models.ts`(`m1-green.txt`, 사례 목록은 `m1-green-verbose.txt`):

```
 Test Files  1 passed (1)
      Tests  51 passed (51)
1 file fully covered.
```

마이그레이션은 `npm run db:generate:postgres -- --name assistant_models`가 만든 그대로다. 다시 실행하면 `No schema changes, nothing to migrate`(`m1-db-generate.txt`, `m1-db-generate-again.txt`). `drizzle-postgres/0005_assistant_models.sql`:

```sql
CREATE TABLE "assistant_models" (
	"owner" text PRIMARY KEY NOT NULL,
	"allowed" text[] NOT NULL,
	"selected" text
);
--> statement-breakpoint
ALTER TABLE "assistant_models" ADD CONSTRAINT "assistant_models_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
```

일회용 PG18에서의 별도 확인(`bash .moai/state/verify/SPEC-ASSIST-003/m1-probe.sh`, 결과 `m1-probe.txt`). plan.md §B.3 U2의 postgres.js 쪽을 M1에서 먼저 확인했다. 아래는 발췌이며 `NOT NULL` 제약 두 줄을 뺐다.

```
migrate exit=0
column {"column_name":"owner","data_type":"text","udt_name":"text","is_nullable":"NO"}
column {"column_name":"allowed","data_type":"ARRAY","udt_name":"_text","is_nullable":"NO"}
column {"column_name":"selected","data_type":"text","udt_name":"text","is_nullable":"YES"}
constraint {"conname":"assistant_models_owner_users_id_fk","definition":"FOREIGN KEY (owner) REFERENCES users(id) ON DELETE CASCADE"}
constraint {"conname":"assistant_models_pkey","definition":"PRIMARY KEY (owner)"}
raw {"allowed":["auto","openai/gpt-4o","llama3:8b"],"selected":"strong","type":"text[]","length":3} isArray true
conditional update rows: member 1 substring 0
drizzle {"owner":"probe","allowed":["auto","openai/gpt-4o","llama3:8b"],"selected":"llama3:8b"} resolve {"choices":["auto","openai/gpt-4o","llama3:8b"],"model":"llama3:8b"}
assistant_models rows after account delete 0
```

마지막 코드 수정 뒤 다시 실행한 품질 확인(`m1-final-coverage.txt`, `m1-final-module-coverage.txt`, `m1-final-typecheck.txt`, `m1-final-lint.txt`). 아래는 발췌다.

```
test:db coverage exit=0
 Test Files  18 passed (18)
      Tests  571 passed (571)
Statements   : 80.83% ( 793/981 )
Branches     : 75.38% ( 585/776 )
Functions    : 86.77% ( 210/242 )
Lines        : 83.16% ( 642/772 )
typecheck exit=0
lint exit=0
✖ 8 problems (0 errors, 8 warnings)
```

#### 기준선 (Baseline)

- 사전 점검 수치는 `6f8c20f`의 깨끗한 트리에서 잰 값이다.
- 위 주장과 마지막 품질 확인은 `6f8c20f`에 M1 변경을 더한 작업 트리에서 쟀고, 그 내용이 M1 커밋이 된다. 별도 확인(`m1-probe.txt`) 뒤의 코드 변경은 `modelWarnings`의 내부 오류 문구 한 줄뿐이며, 그 뒤 타입 지우기 확인과 품질 확인을 다시 돌렸다.

#### MX 태그 (plan.md §I, M1이 만든 파일)

- `runtime/assistant-models.ts`: 파일 머리 `@MX:NOTE`, `resolveModel`에 `@MX:ANCHOR` + `@MX:REASON`, `modelsEndpoint`에 `@MX:NOTE`. 모두 `[AUTO]`와 `@MX:SPEC: SPEC-ASSIST-003`을 달았다.
- `db/postgres/schema.ts`: 일반 주석(Node 전용 이유, `text[]` 이유).
- `resolveModel`의 호출자 4곳은 M2와 M4에서 생긴다.

#### 미검증 (Gaps)

- AC의 설정 API·생성 요청·상태 확인(M2), 화면(M3), 관리자 스크립트와 운영 이미지(M4) 부분.
- `npm run build`, `npm run build:node`, `docker build`는 M1 끝난 조건이 아니어서 실행하지 않았다.
- 운영 이미지 안에서의 타입 지우기(plan.md §B.3 U4)는 M4의 AC-ASSIST-003-015에서 본다. 이번에는 로컬 Node 24.22.2에서만 확인했다.
- LSP 진단은 도구가 없어 잡지 못했다.
- 배포된 LiteLLM의 `GET /v1/models` 응답(U1)은 확인하지 않았다.

#### 남은 위험 (Residual risk)

- LiteLLM 대조는 가짜 `fetch`로만 확인했다. 실제 응답 모양이 `{"data":[{"id":…}]}`와 다르면 이름 대신 `확인하지 못했어요` 경고가 나온다(저장은 막지 않는다).
- 새 표의 `references` 콜백은 시험에서 실행되지 않아 `db/postgres/schema.ts`의 함수 커버리지는 기준선처럼 0%다. 외래 키는 위 별도 확인의 `pg_constraint`로 보았다.
- 커밋은 `worktree-agent-a79c148c522359056`에 있다. `worktree-assistant-models`에 반영하려면 fast-forward가 필요하다.

### M2 — 서버 경계 (2026-12-05, manager-develop, cycle_type ddd)

#### 시작 확인

- `git rev-parse --show-toplevel` → 이 에이전트의 작업 트리, `git rev-parse --short HEAD` → `cd554d0`.
- M1 커밋 `cd554d0`은 오케스트레이터가 `worktree-assistant-models`에 fast-forward했고, 그 브랜치에서 typecheck 0, lint 0(경고 8), `test:db --coverage` 571/571(80.83 / 75.38 / 86.77 / 83.16)을 다시 확인했다.

#### ANALYZE · PRESERVE

- 바뀌는 계약은 `assistantHandlers`의 `available`이다. 부르는 곳은 `runtime/node/assistant.ts`와 `runtime/sites/assistant.ts`뿐이고, Sites의 `async () => false`는 인자 없이도 새 형식에 대입된다.
- `app/api/prompts/route.ts`는 `GET`·`PATCH`·`DELETE`만 다시 내보내고, Sites 빌드는 `runtime/sites/prompts.ts`(404)를 쓴다.
- 기준선은 `cd554d0`의 571/571이다. 새 시험 가운데 지금 동작을 고정하는 것(사진 작업은 `eye`, `model` 칸 없는 틀린 저장은 지시문 안내)은 구현 전부터 통과했다.

#### IMPROVE (바꿀 때마다 시험)

1. `runtime/assistant-service.ts`: `available(owner)` → `npx vitest run runtime/assistant-service.test.ts` 38/38(`m2-step1.txt`)
2. `runtime/node/prompts.ts`: 설정 API → `prompts.db.test.ts` 5/5 통과, 남은 실패는 생성·상태 확인의 모델 값뿐(`m2-step2.txt`, `9 failed | 12 passed`)
3. `runtime/node/assistant.ts`: 생성·상태 확인 → 대상 4개 파일 63/63(`m2-green.txt`)

#### 주장 (Claim)

| 항목 | 상태 | 실제 출력 (`m2-green.txt`, 사례 이름은 `runtime/node/assistant-models.db.test.ts`) |
|---|---|---|
| AC-ASSIST-003-001 서버 부분 | PASS | `✓ AC-001`: 목록 `["auto","strong"]` 순서와 지금 쓰일 모델 `auto`, 응답에 키·LiteLLM 주소 없음, `strong` 저장 200과 다시 읽기, 생성 `model=strong`. 스크립트(M4)와 화면(M3)은 범위 밖 |
| AC-ASSIST-003-003 | PASS | `✓ AC-003`: `["auto"]`/`auto`, 생성 `auto` → `LITELLM_MODEL=auto2` 뒤 `auto2`, 행 없음 |
| AC-ASSIST-003-004 서버 부분 | PASS | `✓ AC-004`: `["strong"]`/`strong`, 생성 `strong`. 화면 부분은 M3 |
| AC-ASSIST-003-005 2번 | PASS | `✓ AC-005`: DB의 고른 모델 `gone` → 읽기와 생성 `auto`(기본 모델 `base`와 구별), 요청 어디에도 `gone` 없음. 1번(스크립트)은 M4 |
| AC-ASSIST-003-007 | PASS | `✓ AC-007`: `evil` 400·행 그대로, `owner` 끼워 넣은 `strong` 200·A만 변경·B 행 없음, B의 저장 400, 로그인 없이 읽기·저장 401, 정리하기 본문 `model: "evil"`은 생성 `strong` |
| 감사 N11 (모델 저장 400의 본문) | PASS | 갱신 0행(`evil`, 설정 없는 B)과 이름 규칙 위반(`bad name`, `-x`, 빈 글, 129자, `5`, `null`; 설정 표 갱신 호출 0회) 모두 `{"error":"고를 수 없는 모델이에요."}`와 완전히 같음 |
| AC-ASSIST-003-010 | PASS | `✓ AC-010`: 사진 작업 `model=eye` |
| AC-ASSIST-003-011 | PASS | `✓ AC-011` 두 경우(`LITELLM_MODEL`, `LITELLM_BASE_URL`이 빈 값): 빈 목록과 `null`, 목록 응답 `ai: false`, 기본 정리 모드 결과, `fetch` 0회 |
| AC-ASSIST-003-012 a | PASS | 원본 시험에 설정 읽기 대역 한 줄만 더한 사본 `1 passed`(`m2-ac012a.txt`). 새 파일에서도 통과하고 확인 `model`은 `study-model` |
| AC-ASSIST-003-012 b·c·d | PASS | `✓` 고른 모델 `strong`으로 확인 / 같은 `strong` 두 계정(동시 요청 포함) 확인 1회, 다른 `auto`는 따로 / 빈 목록 `{ai: true, up: false}`·`fetch` 0회. DB 설정으로 확인하는 시험도 통과 |
| AC-ASSIST-003-013 1번 | PASS | `✓ AC-013`: 400 응답에 생성 1회(`strong`), 실패 안내, 초안 그대로. 2번(스크립트 뒤 다시 시도)은 M4 |
| AC-ASSIST-003-014 | PASS | `✓ AC-014` 1~4: 빈 목록·`["bad name"]` 계정은 `[]`/`null`, 사진 없는 작업 LiteLLM 0회와 실패, `["bad name"]` 계정의 사진 작업 `eye` 1회 성공, 섞인 목록 `["auto"]`/`auto`, `bad name` 요청 없음. 사진 모델이 없으면 사진 작업도 0회 실패(로그는 `NoUsableModelError` 이름만) |
| M2 끝난 조건: `npm run test:db` | PASS | `Test Files 19 passed (19)`, `Tests 590 passed (590)` |
| M2 끝난 조건: `prompts.db.test.ts` 고치지 않은 채 통과 | PASS | `git diff --stat cd554d0 -- runtime/node/prompts.db.test.ts` 출력 없음, 5/5 |
| M2 끝난 조건: `npm run build`(Sites) | PASS | 종료 코드 0, `Generated standalone output in dist/standalone/`(`m2-build-sites.txt`) |
| `npm run build:node` (추가 확인) | PASS | 종료 코드 0(`m2-build-node.txt`) |
| typecheck / lint | PASS | 종료 코드 0 / 종료 코드 0, `8 problems (0 errors, 8 warnings)`, 바뀐 파일의 지적 없음 |
| 커버리지 | PASS | Statements 81.49% (828/1016), Branches 76.15% (610/801), Functions 87.09% (216/248), Lines 83.77% (671/801) |
| 바뀐 서버 파일 커버리지 | PASS | `runtime/node/prompts.ts` 100% (54/54, 25/25), `runtime/node/assistant.ts` 100% (37/37, 21/21), `runtime/assistant-service.ts` 90.98 / 85 / 100 / 97.7(기준선과 같음) |
| Sites·D1·의존성 불변 | PASS | `git diff --stat 3778d1ae2c23df34c2225b994ff327e5dc833df0 -- runtime/sites db/schema.ts drizzle package.json package-lock.json` 출력 없음 |

#### 증거 (Evidence)

구현 전 실패(RED). 코드를 바꾸기 전에 `npm run test:db -- runtime/node/assistant-models.db.test.ts runtime/node/assistant-status.test.ts runtime/assistant-service.test.ts --reporter=verbose`(`m2-red.txt`) 발췌:

```
 FAIL  runtime/assistant-service.test.ts > AI 상태 확인 > AI 설정이 있으면 모델 확인 결과(true)를 알려 준다
AssertionError: expected "vi.fn()" to be called with arguments: [ 'u' ]
 FAIL  runtime/node/assistant-models.db.test.ts > 계정별 AI 모델 (PostgreSQL) > 설정 API > AC-001: 두 모델을 받은 계정은 목록 순서대로 보고, 고른 모델이 저장되어 생성 요청에 쓰인다
AssertionError: expected undefined to deeply equal { choices: [ 'auto', 'strong' ], …(1) }
 FAIL  runtime/node/assistant-models.db.test.ts > 계정별 AI 모델 (PostgreSQL) > 설정 API > 이름 규칙에 맞지 않는 모델 저장은 설정 표를 바꾸려 하지 않고 같은 400이다
AssertionError: expected { error: '지시문을 1~4000자로 입력해 주세요.' } to deeply equal { error: '고를 수 없는 모델이에요.' }
 FAIL  runtime/node/assistant-models.db.test.ts > 계정별 AI 모델 (PostgreSQL) > 생성과 상태 확인의 모델 > AC-013: LiteLLM이 거절하면 다른 모델로 다시 부르지 않고 실패 안내로 끝내며 초안은 그대로다
AssertionError: expected [ 'auto' ] to deeply equal [ 'strong' ]
 FAIL  runtime/node/assistant-status.test.ts > Node AI 상태 > 고른 모델이 있는 계정은 그 모델로 확인한다
AssertionError: expected [ 'auto' ] to deeply equal [ 'strong' ]
 Test Files  3 failed (3)
      Tests  19 failed | 39 passed (58)
```

M2 트리의 전체 실행(`m2-coverage.txt`, `m2-module-coverage.txt`, `m2-typecheck.txt`, `m2-lint.txt`) 발췌:

```
test:db coverage exit=0
 Test Files  19 passed (19)
      Tests  590 passed (590)
Statements   : 81.49% ( 828/1016 )
Branches     : 76.15% ( 610/801 )
Functions    : 87.09% ( 216/248 )
Lines        : 83.77% ( 671/801 )
typecheck exit=0
lint exit=0
✖ 8 problems (0 errors, 8 warnings)
```

#### 기준선 (Baseline)

- 비교 기준은 `cd554d0`(571/571, 80.83 / 75.38 / 86.77 / 83.16, `runtime/assistant-service.ts` 90.98 / 85 / 100 / 97.7)이다.
- 위 값은 `cd554d0`에 M2 변경을 더한 작업 트리에서 쟀고, 그 내용이 M2 커밋이 된다.

#### MX 태그 (plan.md §I, M2 파일)

- `runtime/node/assistant.ts`: `available`과 `generate`에 `@MX:NOTE`
- `runtime/node/prompts.ts`: 모델 저장(`chooseModel`)에 `@MX:ANCHOR` + `@MX:REASON`
- `runtime/assistant-service.ts`: `available` 형식에 `@MX:NOTE`
- `runtime/node/assistant-models.db.test.ts`의 스크립트 왕복 `@MX:NOTE`는 M4에서 스크립트 시험을 더할 때 단다.

#### 설계 메모

- AI 모드 판단은 `runtime/node/prompts.ts`(`modelChoices`)와 `runtime/node/assistant.ts`(`config()`·`mode()`) 두 곳에 있다. `assistant.ts`가 `prompts.ts`를 가져오므로 순환 가져오기를 피했다. AC-ASSIST-003-011의 두 경우가 두 곳의 동작을 함께 본다.
- `GET`과 `PATCH`는 `{prompts, models}`를, `DELETE`는 지금처럼 `{prompts}`를 돌려준다(plan.md §A.2 4번, C-17).
- `PATCH` 본문이 지시문 저장 모양(`{moduleId, prompt}`)이면 지금처럼 지시문을 저장하고(다른 칸은 버림), 아니고 `model` 칸이 있으면 모델 저장으로 처리한다.

#### 미검증 (Gaps)

- 화면(M3), 관리자 스크립트와 운영 이미지(M4: AC-ASSIST-003-002, 005의 1번, 006, 008의 인자·이메일 경우, 009 f, 013의 2번, 015). `docker build`는 실행하지 않았다.
- 모델 저장과 관리자의 목록 변경이 겹치는 상황은 시험으로 재현하지 않았다. 조건을 건 갱신 문장 하나와 작업마다의 재확인에 기댄다.
- 실제 LiteLLM은 쓰지 않았다. LSP 진단 도구는 없다.

#### 남은 위험 (Residual risk)

- 상태 확인 캐시의 키는 모델 이름뿐이다. 실행 중에 `LITELLM_BASE_URL`이나 키가 바뀌면 최대 30초 동안 앞선 결과가 남는다(지금 동작과 같다).
- 상태 확인이 계정 설정을 DB에서 읽으므로 DB 오류가 나면 상태 요청도 실패한다. 로그인 확인이 이미 DB를 읽는다.

### M3 — AI 지시문 화면 (2026-12-05, manager-develop, cycle_type ddd)

#### 시작 확인과 U6

- `git rev-parse --show-toplevel` → 이 에이전트의 작업 트리, `git rev-parse --short HEAD` → `1dd6c06`. M2 커밋은 오케스트레이터가 `worktree-assistant-models`에 fast-forward하고 typecheck 0, lint 0, 590/590, Sites 빌드 0을 다시 확인했다.
- esbuild: `node_modules/.bin/esbuild --version` → `0.28.2`.
- 헤드리스 크롬: `~/.cache/ms-playwright/chromium_headless_shell-1254/…`만으로는 시작하지 못했다(종료 127, `libnspr4.so`·`libnss3.so`·`libnssutil3.so`·`libasound.so.2` 없음). 이 컴퓨터에 앞선 세션이 풀어 둔 같은 라이브러리와 한글 글꼴(`/home/antam2010/workSpace/_myproject/problem-notebook/.moai/state/verify/6a1b65cd/`의 `libs/root/usr/lib/x86_64-linux-gnu`, `fonts/NotoSansKR-VF.ttf`)을 읽기만 해서 `LD_LIBRARY_PATH`와 임시 글꼴 폴더로 넘기면 `HeadlessChrome/158.0.8127.18`이 정상 동작했다. SPEC-ASSIST-002의 구동 스크립트도 `LD_LIBRARY_PATH`와 `XDG_DATA_HOME`을 넘겼다. 새로 내려받거나 설치한 것은 없다. 크롬의 `HOME`·설정·프로필은 임시 폴더에 두었다.

#### ANALYZE · PRESERVE

- 지시문 카드(`.editor`)는 860px 이하 목록 보기에서 숨으므로, 고르기는 카드가 아닌 별도 블록(`.prompt-model`)이어야 한다. 선택 상자 모양은 `.editor select` 규칙에, 상세 보기의 숨김은 `globals.css`의 `:is(...)` 목록에 있다.
- 구현 전 확인(RED, `m3-browser-check-red.txt`): `checks=33 failed=23`. 통과한 10개는 지금 동작(카드 4개, 390px 목록·상세 전환, 지시문 저장과 되돌리기)과 고르기가 없어 "보이지 않음"인 검사였고, 고르기에 관한 검사는 모두 실패했다.

#### IMPROVE

1. 첫 구현: `checks=33 failed=1`. 더한 키보드 검사에서, 저장하는 동안 고르기를 `disabled`로 잠그면 초점이 `body`로 빠졌다. 잠그지 않고 저장 중의 변경만 버리게 고치고, 800ms 늦은 저장 중에 다시 바꾸는 장면(검사 2개)을 더했다.
2. 첫 lint에서 경고가 8개 → 9개(`app/prompt-settings.tsx`의 `react-hooks/exhaustive-deps`)가 되어, 마운트 효과가 부르는 `load`는 setter만 쓰고 `apply`는 저장·되돌리기 응답에만 쓰게 고쳤다. 8개로 돌아왔다.
3. 마지막 코드로 화면 확인을 다시 돌려 `checks=35 failed=0`.

#### 주장 (Claim)

| 항목 | 상태 | 실제 출력 (`m3-browser-check.txt`) |
|---|---|---|
| AC-ASSIST-003-001 화면: 넓은 화면(1280px) | PASS | 고르기 보임, 고르기 전 선택 `auto`(첫 항목 `strong`), 선택지 순서 `["strong","auto"]` |
| AC-ASSIST-003-001 화면: 저장 성공(200) | PASS | `PATCH=1`, 본문 `{"model":"strong"}`뿐, 고르기 아래 `role="status"` 줄 `저장했어요. 다음 AI 요청부터 써요.`(간격 13px), 선택 `strong` |
| AC-ASSIST-003-001 화면: 저장 실패(400) | PASS | `PATCH=1`, 본문 같음, `role="alert"` 줄 `고를 수 없는 모델이에요.`(간격 13px), 아래 `role="status"` 줄 없음, 선택 다시 `auto` |
| AC-ASSIST-003-001 화면: 390px | PASS | 목록 보기에서 보이고(안내 줄 13px 아래), 상세 보기에서 고르기와 안내 줄이 보이지 않음 |
| AC-ASSIST-003-004 화면 | PASS | 모델 하나: 1280px과 390px 목록 보기 모두 보이지 않음. 서버 부분은 M2에서 통과했으므로 AC-ASSIST-003-004 전체 통과 |
| REQ-ASSIST-003-008의 1개 이하 | PASS | 빈 목록(AI 꺼짐)에서도 보이지 않음 |
| 되돌리기 응답에 `models`가 없어도 유지 | PASS | 지시문 저장·되돌리기 뒤에도 선택지 `["strong","auto"]`와 선택 `auto` |
| 저장 중 다시 바꾸기, 키보드 초점 | PASS | 저장 중 `ArrowDown`은 보내지 않음(`PATCH=1`), 초점은 고르기에 남음 |
| M3 끝난 조건: 화면 확인 | PASS | 마지막 줄 `checks=35 failed=0` |
| M3 끝난 조건: `npm run lint` / `npm run typecheck` | PASS | 종료 코드 0, `8 problems (0 errors, 8 warnings)`, 바뀐 파일의 지적 없음 / 종료 코드 0 |
| 회귀: `npm run test:db -- --coverage` | PASS | `Tests 590 passed (590)`, 81.49 / 76.15 / 87.09 / 83.77(M2와 같음) |
| 회귀: `npm run build:node`, `npm run build` | PASS | 둘 다 종료 코드 0(`m3-build-node.txt`, `m3-build-sites.txt`) |
| Sites·D1·의존성 불변 | PASS | `git diff --stat 3778d1ae2c23df34c2225b994ff327e5dc833df0 -- runtime/sites db/schema.ts drizzle package.json package-lock.json` 출력 없음 |

#### 증거 (Evidence)

- 다시 돌릴 수 있는 사본: `.moai/state/verify/SPEC-ASSIST-003/m3-browser-check.mjs`. 저장소 루트에서 `timeout 180 node .moai/state/verify/SPEC-ASSIST-003/m3-browser-check.mjs`. 이번에는 임시 폴더(`TMPDIR`)에 복사해 실행했고, 시험 페이지도 그 폴더에 묶었다. 스크립트는 120초 제한과 신호 처리로 크롬(프로세스 묶음)과 가짜 서버를 스스로 끝내며, 실행 뒤 남은 프로세스와 임시 폴더는 0개였다.
- 방법: 실제 `app/prompt-settings.tsx`와 `app/globals.css`, 앱과 같은 틀(`.shell`·`.workspace`)을 esbuild로 묶은 페이지, 받은 요청의 방식과 본문을 기록하는 가짜 `/api/prompts`, Node 내장 `WebSocket`의 CDP, `Emulation`으로 1280px·390px. 고르기는 실제 화살표 키 입력으로 했다. 보임은 `getBoundingClientRect()` 너비·높이가 0보다 큼, "아래"는 줄의 `top` − 고르기의 `bottom`이 0~48px이다.
- 결과(`m3-browser-check.txt`) 발췌:

```
# 브라우저 HeadlessChrome/158.0.8127.18, 폭 1280px·390px(Emulation), 가짜 /api/prompts, 실제 서버·DB 없음
PASS [AC-001] 200 장면: PATCH 본문은 {"model":"strong"}뿐 [body={"model":"strong"}]
PASS [AC-001] 200 장면: 고르기 아래 role="status" 줄(48px 이내)의 글자가 "저장했어요. 다음 AI 요청부터 써요." [[{"text":"저장했어요. 다음 AI 요청부터 써요.","gap":13}]]
PASS [AC-001] 400 장면: 고르기 아래 role="alert" 줄(48px 이내)의 글자가 "고를 수 없는 모델이에요." [[{"text":"고를 수 없는 모델이에요.","gap":13}]]
PASS [AC-001] 400 장면: 고르기 아래 role="status" 줄은 보이지 않는다 [[]]
PASS [AC-001] 400 장면: 선택은 다시 auto [value=auto]
PASS [AC-001] 390px 상세 보기: "AI 모델" 고르기가 보이지 않는다
PASS [AC-004] 390px 목록 보기: 모델이 하나면 "AI 모델" 고르기가 보이지 않는다
checks=35 failed=0
```

- 구현 전(`m3-browser-check-red.txt`) 발췌:

```
FAIL [AC-001] 1280px(200 장면): "AI 모델" 고르기가 보인다
FAIL [AC-001] 200 장면: strong을 고르면 /api/prompts PATCH가 1회 [PATCH=0]
FAIL [AC-001] 400 장면: 고르기 아래 role="alert" 줄(48px 이내)의 글자가 "고를 수 없는 모델이에요." [[]]
checks=33 failed=23
```

- 화면 사진(눈으로 확인): `.moai/state/verify/SPEC-ASSIST-003/m3-shots/`의 넓은 화면(고르기 전·성공·실패), 390px 목록·상세. 고르기는 안내 문단과 같은 폭이고 기존 선택 상자와 같은 모양이며, 결과 줄이 바로 아래에 있다.

#### 기준선 (Baseline)

- 비교 기준은 `1dd6c06`이다. 위 값은 `1dd6c06`에 M3 변경을 더한 작업 트리에서 쟀고, 그 내용이 M3 커밋이 된다.

#### MX 태그 (plan.md §I)

- `app/prompt-settings.tsx`: "AI 모델" 고르기를 처리하는 `pickModel`에 `@MX:NOTE`(`[AUTO]`, `@MX:SPEC: SPEC-ASSIST-003`).

#### 미검증 (Gaps)

- 실제 휴대폰, Safari, Firefox에서는 확인하지 않았다(plan.md §B.3 U3). 폭만 흉내 냈다.
- 화면 확인은 가짜 서버를 썼다. 실제 서버·DB와 묶은 브라우저 확인은 하지 않았고, 서버 계약은 M2의 DB 시험이 맡는다.
- 화면 읽기 프로그램이 결과 줄을 읽어 주는지는 확인하지 않았다(`role`만 확인).
- 관리자 스크립트와 운영 이미지(M4), `docker build`.

#### 남은 위험 (Residual risk)

- 화면 확인을 다시 돌리려면 위 라이브러리·글꼴 폴더가 남아 있어야 한다. 없어지면 `CHROME_LIBS`와 `KOREAN_FONT`를 맞춰야 한다.
- 저장하는 동안의 변경은 알림 없이 버려진다(보통 저장 한 번의 짧은 동안).
- 키보드 고르기는 Linux 헤드리스 크롬에서만 확인했다. 화살표 키 동작은 운영체제마다 다르다.

### M4 — 관리자 스크립트와 운영 이미지 (2026-12-05, manager-develop, cycle_type ddd)

#### 시작 확인

- `git rev-parse --show-toplevel` → 이 에이전트의 작업 트리, `git rev-parse --short HEAD` → `debbc3a`. 오케스트레이터가 `debbc3a`를 fast-forward하고 화면 확인 35/35, typecheck 0, lint 0을 다시 확인했으며, U6의 라이브러리 재사용 판단을 받아들였다.

#### ANALYZE · PRESERVE

- `scripts/create-user.mjs`의 틀(인자 검사 → `DATABASE_URL` 확인 → `postgres()` → 트랜잭션 → `sql.end()`)을 따른다. 로그인은 이메일을 소문자로 찾는다(`runtime/node/session.ts`).
- postgres.js는 주소가 잘못되면 `new URL` 오류를 던지고, 그 오류의 `input`에 `DATABASE_URL` 전체(비밀번호 포함)가 담긴다. 새 스크립트는 오류 객체를 찍지 않는다.
- 구현 전(RED, `m4-red.txt`): `Tests 20 failed | 16 passed (36)`. 실패한 20개는 모두 새 스크립트 시험이고, `Cannot find module '…/scripts/set-user-models.mjs'`였다.

#### IMPROVE

- `scripts/set-user-models.mjs`: 인자·이메일·목록 검사 → `DATABASE_URL` 확인 → LiteLLM 대조(트랜잭션 밖, 경고만) → 트랜잭션 하나. 지정은 바꾸기 전의 고른 모델을 `for update`로 잠가 읽고, upsert 한 문장에서 새 목록에 없는 고른 모델을 지운다.
- `Dockerfile` COPY 두 줄, `.github/workflows/ci.yml`의 이미지 안 확인 단계, `compose.yaml` 실행 주석.
- 첫 typecheck에서 시험 도우미 `childEnv`의 타입 단언 오류(TS2352)가 나와, `process.env`를 복사해 `LITELLM_*`만 지우는 방식으로 고쳤다. CI 단계의 실패 메시지는 사용법 문구 누락과 종료 코드를 나눠 이유가 보이게 고쳤다.

#### 품질 게이트 (plan.md §E, M4 최종 코드)

| 게이트 | 상태 | 실제 출력 (파일) |
|---|---|---|
| `npm run lint` | PASS | 종료 코드 0, `8 problems (0 errors, 8 warnings)` (`m4-lint.txt`) |
| `npm run typecheck` | PASS | 종료 코드 0 (`m4-typecheck.txt`) |
| `npm run test:db -- --coverage` | PASS | `Test Files 19 passed (19)`, `Tests 610 passed (610)` (`m4-coverage.txt`) |
| 커버리지 하한 | PASS | Statements 81.49%(≥55), Branches 76.15%(≥41), Functions 87.09%(≥59), Lines 83.77%(≥59) |
| 새 코드 85% 이상 | PASS | `runtime/assistant-models.ts`, `runtime/node/prompts.ts`, `runtime/node/assistant.ts` 100%, `runtime/assistant-service.ts` 90.98 / 85 / 100 / 97.7 (`m4-module-coverage.txt`). `.mjs`는 실행 시험 20개, `.tsx`는 화면 확인 35개 |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 코드 0 (`m4-build-node.txt`, `m4-build-sites.txt`) |
| `docker build -t pn-check .` | PASS | 종료 코드 0 (`m4-docker-build.txt`). 이미지 `pn-check`는 남겨 두었다 |
| 이미지 안 사용법 | PASS | `docker run --rm pn-check node scripts/set-user-models.mjs` → 종료 코드 1, 사용법 출력, 모듈 오류와 경고 0줄 (`m4-image-usage.txt`) |
| Sites 불변 | PASS | `git merge-base origin/main HEAD` → `3778d1ae2c23df34c2225b994ff327e5dc833df0`, `git diff --stat 3778d1ae… -- runtime/sites db/schema.ts drizzle` 출력 없음 |
| 의존성 불변 | PASS | `git diff 3778d1ae… -- package.json package-lock.json` 출력 없음 |
| LSP 진단 | 도구 없음 | typecheck와 lint로 대신했다 |
| plan.md §I MX 태그 | PASS | 아래 표 |

#### 추가 확인

- 운영 이미지 안의 실제 흐름(`m4-image-flow.sh`, 결과 `m4-image-flow.txt`, 일회용 PG18): 마이그레이션 → 계정 생성 → ` auto , strong ,auto` 지정(닿지 않는 LiteLLM 경고 뒤 저장) → 보기 → 저장 행 `{auto,strong}`, `text[]` → `--reset` → `LITELLM_MODEL` 없는 보기 `알 수 없어요` → 가입되지 않은 이메일 종료 코드 1. 출력에 DB 비밀번호와 키 0건, 남은 컨테이너·네트워크 0개.
- CI 새 단계(`m4-ci-step.mjs`로 `ci.yml`의 `run` 본문을 꺼내 `bash -e`): 정상 이미지에서 종료 코드 0 `admin script OK`, 규칙 모듈을 지운 이미지에서 종료 코드 1(`ERR_MODULE_NOT_FOUND`, `usage message is missing`). 임시 태그 `problem-notebook:ci`는 지웠다.
- 화면 확인 재실행(`m4-browser-check.txt`): `checks=35 failed=0`.

#### 전체 인수 기준 (M4 최종 트리)

사례 이름은 `npm run test:db -- --reporter=verbose`(`m4-final-verbose.txt`, 610 통과, 실패 0)의 `✓` 줄이다.

| 인수 기준 | 상태 | 확인 |
|---|---|---|
| AC-ASSIST-003-001 | PASS | `✓ AC-001: 두 모델을 받은 계정은…`(설정 API·생성), `✓ AC-001 전체 흐름: 스크립트가 정한 목록을 앱이 읽고, 고른 모델로 만든다`, 화면 `[AC-001]` 줄 모두 PASS(`m4-browser-check.txt`) |
| AC-ASSIST-003-002 | PASS | `✓ AC-002: 보기는 아무것도 바꾸지 않고, --reset은 설정을 지워 앱과 보기 모두 기본 모델로 돌아간다`(보기 문구, 행 삭제, `기본 모델`·`auto`, 앱 `["auto"]`, `알 수 없어요`, `undefined` 없음) |
| AC-ASSIST-003-003 | PASS | `✓ AC-003: 설정이 없는 계정은 기본 모델을 보고 쓰며…` |
| AC-ASSIST-003-004 | PASS | `✓ AC-004: 모델 하나만 받은 계정은…`, 화면 `[AC-004]` 1280px·390px PASS |
| AC-ASSIST-003-005 | PASS | `✓ AC-005 1번: 다시 지정하면 새 목록에 없는 고른 모델을 지우고…`(` auto , other , auto ,` → `auto,other`), `✓ AC-005: 고른 모델이 목록에 없으면…`(`gone`) |
| AC-ASSIST-003-006 | PASS | `✓ AC-006: 가입되지 않은 이메일은 거절하고 설정 행을 만들지 않는다` |
| AC-ASSIST-003-007 | PASS | `✓ AC-007: 허용 밖 모델과 설정 없는 계정의 저장은 400…`, 저장 400 본문은 `{"error":"고를 수 없는 모델이에요."}`(감사 N11) |
| AC-ASSIST-003-008 | PASS | `✓ AC-008` 8가지(인자 없음, 틀린 이메일, 빈 목록, 공백이 든 이름, `-x`, 목록과 `--reset`, 21개, 129자): 종료 코드 1, 표의 문구, 목록 `auto` 그대로 |
| AC-ASSIST-003-009 | PASS | a~e: `runtime/assistant-models.test.ts` 「LiteLLM 대조」, f: `✓ AC-009 f: LiteLLM에 닿지 않으면 확인하지 못했다고 경고한 뒤 저장하고, 키와 DB 주소를 출력하지 않는다` |
| AC-ASSIST-003-010 | PASS | `✓ AC-010: 사진이 있는 작업은 고른 모델과 관계없이 공용 사진 모델로 만든다` |
| AC-ASSIST-003-011 | PASS | `✓ AC-011` 두 경우(`LITELLM_MODEL`, `LITELLM_BASE_URL`이 빈 값) |
| AC-ASSIST-003-012 | PASS | `runtime/node/assistant-status.test.ts` 4개 `✓`. a는 원본+대역 사본도 통과(M2 `m2-ac012a.txt`) |
| AC-ASSIST-003-013 | PASS | `✓ AC-013: LiteLLM이 거절하면…`, `✓ AC-013 2번: 목록을 줄인 뒤 실패한 작업을 다시 시도하면 새 목록의 모델로 한 번만 부른다` |
| AC-ASSIST-003-014 | PASS | `✓ AC-014: 정할 수 없는 계정은 빈 목록이고…` |
| AC-ASSIST-003-015 | PASS | Sites diff 출력 없음, 두 빌드 종료 코드 0, `docker build`와 이미지 안 사용법(위 품질 게이트) |
| AC-ASSIST-003-016 | PASS | 수정 3회차에서 더한 기준. 3회차의 직접 접속 확인은 전달 프록시 경로를 보지 않았고, 재감사에서 프록시 경유 S2·S4가 실패했다(F17). 수정 4회차 트리의 운영 이미지에서 직접 접속과 전달 프록시 경유 모두 Then 조항 `checks=31 failed=0`(`fix4-ac016-green-direct.txt`, `fix4-ac016-green-proxy.txt`, 아래 수정 4회차) |

#### MX 태그 보고 (plan.md §I)

| 파일 | 대상 | 태그 |
|---|---|---|
| `runtime/assistant-models.ts` | 파일 머리 | `@MX:NOTE` |
| `runtime/assistant-models.ts` | `resolveModel` | `@MX:ANCHOR` + `@MX:REASON` (호출 역할 4곳: 설정 읽기, 생성, 상태 확인, 스크립트) |
| `runtime/assistant-models.ts` | `modelsEndpoint` | `@MX:NOTE` |
| `runtime/node/assistant.ts` | `generate` | `@MX:NOTE` |
| `runtime/node/assistant.ts` | `available` | `@MX:NOTE` |
| `runtime/node/prompts.ts` | 모델 저장(`chooseModel`) | `@MX:ANCHOR` + `@MX:REASON` |
| `runtime/assistant-service.ts` | `available` 형식 | `@MX:NOTE` |
| `scripts/set-user-models.mjs` | 지정 명령(`assign`) | `@MX:WARN` + `@MX:REASON` |
| `app/prompt-settings.tsx` | "AI 모델" 고르기(`pickModel`) | `@MX:NOTE` |
| `runtime/node/assistant-models.db.test.ts` | 스크립트 왕복 시험 | `@MX:NOTE` |

모두 `[AUTO]`와 `@MX:SPEC: SPEC-ASSIST-003`을 달았다. 파일당 한도 안이다. `db/postgres/schema.ts`, `Dockerfile`, 스크립트 머리 주석은 일반 주석이다.

#### 증거 (Evidence)

구현 전(`m4-red.txt`) 발췌. 절대 경로는 줄였다.

```
AssertionError: expected 'node:internal/modules/cjs/loader:1568…' to contain '가입된 계정이 없어요'
Error: Cannot find module '…/scripts/set-user-models.mjs'
      Tests  20 failed | 16 passed (36)
```

M4 최종 확인(`m4-coverage.txt`, `m4-image-usage.txt`) 발췌.

```
test:db coverage exit=0
 Test Files  19 passed (19)
      Tests  610 passed (610)
in-image usage exit=1
사용법: node scripts/set-user-models.mjs 이메일 [모델,모델,… | --reset]
```

#### 기준선 (Baseline)

- 비교 기준은 `debbc3a`(590/590)이다. 위 값은 `debbc3a`에 M4 변경을 더한 작업 트리에서 쟀고, 그 내용이 M4 커밋이 된다. 늘어난 20개는 스크립트 시험이다.

#### 미검증 (Gaps)

- 배포된 LiteLLM의 `GET /v1/models` 응답(plan.md §B.3 U1)과 kubectl 실행은 배포 때 확인해야 한다. 실제 LiteLLM은 쓰지 않았다.
- 실제 휴대폰, Safari, Firefox(U3). Node 22.13~22.17에서의 타입 지우기(U5, 스크립트는 운영 이미지와 CI의 Node 24에서만 돈다).
- 푸시하지 않아 CI는 돌지 않았다. 새 CI 단계는 `run` 본문만 로컬에서 실행했다.
- LSP 진단 도구는 없다.

#### 남은 위험 (Residual risk)

- LiteLLM 대조는 경고만 하므로 오타도 저장된다. 그 계정의 작업은 다시 지정할 때까지 실패한다(D23, plan.md §G R6).
- 범위 밖 발견: `scripts/create-user.mjs`는 `DATABASE_URL`이 잘못되면 오류의 `input`으로 비밀번호까지 출력한다(`m4-create-user-probe.txt`: 가짜 비밀번호가 출력에 1줄). plan.md §A.5의 보존 파일이라 고치지 않았다. 후속 후보다.

### 사후 감사 지적 수정 1회차 (2026-12-05, manager-develop, cycle_type ddd)

- 사후 감사(sync-auditor, `.moai/reports/sync-audit/SPEC-ASSIST-003-review-1.md`, 대상 `26a83d8`)는 PASS 0.93이고 지적 10건은 모두 선택이었다. 사용자는 **F1·F2·F3·F5·F7**을 골랐다. F4·F6·F8·F9·F10은 미뤘다.
- 시작 확인: `git rev-parse --show-toplevel` → 이 에이전트의 작업 트리, `git rev-parse --short HEAD` → `26a83d8`.

#### 재현 (고치기 전)

- F2(`fix1-db-red.txt`): `Tests 2 failed | 42 passed (44)`. `array[null]` 행은 `{"choices":["NULL"],"selected":"NULL"}`, `array[null,'auto']` 행은 `["NULL","auto"]`였다. 글 `'NULL'` 이름과 F5로 옮긴 시험 다섯 개는 통과했다.
- F1·F3(`fix1-browser-red.txt`): `checks=53 failed=15`. 지시문 저장 중의 선택은 `MODEL=없음`, 모델 저장 중의 두 번째 선택은 보내지 않음, 모델 저장 중 카드 `[true,true,true,true]`, 400 뒤 `GET=1`과 빠진 모델이 남은 목록. AC-ASSIST-003-001·004 장면은 모두 통과했다.
- F1 후속(`fix1-browser-red-back-again.txt`, 첫 수정 판 기준): 저장 중에 다른 값을 골랐다가 보내는 중인 값으로 돌아오면 다시 보내지 않았다. 장면을 하나 더해 `checks=54 failed=1`(`MODEL={"model":"strong"}` 1회, 선택 `auto`, 502 안내)을 본 뒤 고쳤다.

#### 수정

| 지적 | 수정 | 파일 |
|---|---|---|
| F1 | 모델 저장을 지시문 저장과 분리했다. 지시문 요청 응답은 지시문만, 모델 저장 응답은 models만 반영해 늦은 응답이 서로를 덮지 않는다. 모델 저장은 한 번에 하나만 보내고, 보내는 동안 마지막 선택을 보이다가 앞선 저장 뒤에 이어서 보낸다(고를 때마다 새로 기억해, 보내는 중인 값으로 돌아온 선택도 다시 보낸다). 결과 안내는 마지막 저장의 것만 보인다. 고르기와 지시문 카드는 잠그지 않는다 | `app/prompt-settings.tsx` |
| F2 | 설정 읽기와 스크립트 보기가 SQL에서 `array_remove(allowed, null)`로 NULL 원소를 지우고 읽는다. 마이그레이션은 더하지 않았다 | `runtime/node/prompts.ts`, `scripts/set-user-models.mjs` |
| F3 | 모델 저장이 400이면 설정을 다시 읽어 models를 바꾼다. 다시 읽지 못하면 앞서 받은 값을 둔다. 남은 모델이 하나면 고르기는 숨고 안내 줄은 남는다 | `app/prompt-settings.tsx` |
| F5 | 저장과 목록 축소의 겹침 두 순서(행 잠금으로 순서를 만듦), 설정 없는 계정의 `--reset`, `LITELLM_MODEL` 없는 `--reset`, 계정 삭제 시 설정 삭제를 저장소 시험으로 옮겼다 | `runtime/node/assistant-models.db.test.ts` |
| F7 | `resolveModel`의 `@MX:ANCHOR`·`@MX:REASON`에 부르는 곳 다섯(설정 읽기, 생성, 상태 확인, 스크립트의 지정·보기)을 적었다. 위 M1·M4 기록의 "4곳"은 스크립트의 두 명령을 하나로 센 값이다(`resolveModel(` 호출은 시험을 빼고 5곳) | `runtime/assistant-models.ts` |

해석: REQ-ASSIST-003-008의 "고르기 전의 모델(지금 쓰일 모델)로 되돌려야"는 목록이 그대로면 그대로 지켜진다(화면 400 장면 `auto`). 400 뒤 다시 읽어 관리자가 고르기 전 모델까지 뺀 경우에는 서버의 지금 쓰일 모델을 보인다. SPEC 본문은 고치지 않았다.

#### 확인 (수정 커밋 내용)

| 확인 | 상태 | 실제 출력 (파일) |
|---|---|---|
| `npm run lint` | PASS | 종료 0, `8 problems (0 errors, 8 warnings)`, 바뀐 파일의 지적 없음 (`fix1-lint.txt`) |
| `npm run typecheck` | PASS | 종료 0 (`fix1-typecheck.txt`) |
| 모델 DB 시험 3회 연속 | PASS | `Tests 44 passed (44)` × 3 (`fix1-db-green-1~3.txt`). 이 뒤로 서버 코드는 바뀌지 않았다 |
| `npm run test:db -- --coverage` | PASS | `Test Files 19 passed (19)`, `Tests 618 passed (618)`, 81.49 / 76.15 / 87.09 / 83.77, `runtime/assistant-models.ts`·`node/prompts.ts`·`node/assistant.ts` 100% (`fix1-coverage.txt`) |
| 화면 확인 | PASS | `checks=54 failed=0` (`fix1-browser-check.txt`, 사진 `fix1-shots/`). 다시 돌리기: `timeout 200 node .moai/state/verify/SPEC-ASSIST-003/fix1-browser-check.mjs` |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 0 |
| `docker build -t pn-check .` / 이미지 안 사용법 | PASS | 종료 0 / 종료 1, `사용법: …`, 모듈 오류·경고 0줄 |
| 이미지 안 흐름 | PASS | `m4-image-flow.sh pn-check` 종료 0, 비밀값 0건, 남은 컨테이너·네트워크 0 (`fix1-image-flow.txt`) |
| Sites·의존성·마이그레이션 | PASS | merge-base `3778d1ae…` 대비 `runtime/sites db/schema.ts drizzle package.json package-lock.json` diff 없음, `26a83d8` 대비 `drizzle-postgres db package.json package-lock.json` diff 없음 |

`m3-browser-check.mjs`는 M3 때의 동작("저장 중의 변경은 버린다")을 확인하는 기록이라, 지금 코드에는 `fix1-browser-check.mjs`를 쓴다.

#### 미검증 (Gaps)

- 화면 확인은 가짜 서버를 썼다. 실제 서버와 묶은 브라우저 확인, 실제 휴대폰·Safari·Firefox·화면 읽기, 두 탭에서 동시에 고르는 경우는 확인하지 않았다.
- NULL 원소는 DB 시험(로컬 Node의 스크립트)으로 봤고 운영 이미지 안에서는 따로 돌리지 않았다.
- 푸시하지 않아 CI는 돌지 않았다.
- 모델 저장 중에 AI 지시문 화면을 벗어났다가 돌아와 다시 고르는 경우는 확인하지 않았다.

#### 남은 위험 (Residual risk)

- 서버가 저장했는데 응답만 끊기면(400이 아닌 실패) 화면은 고르기 전 모델을 보이고, 화면을 다시 열어야 맞춰진다.
- 지시문 저장 응답은 이제 모델 목록을 새로 고치지 않는다. 관리자가 바꾼 목록은 다음에 화면을 열거나 모델 저장이 400일 때 반영된다.
- 400 뒤에 남은 모델이 하나면 고르기가 사라져 키보드 초점은 문서로 돌아간다.
- 겹침 시험은 PostgreSQL이 행 잠금을 먼저 기다린 쪽에 먼저 주는 것에 기댄다(세 번 연속 통과).
- 미룬 지적: F4(연결이 끊기면 영어 `Failed to fetch`), F6(AI 모드 판단 중복), F8(가입되지 않은 이메일에도 LiteLLM 조회), F9(특정 잘못된 `DATABASE_URL`에서 끝나지 않음), F10(정할 수 없는 계정의 상태 확인이 사진 요청도 막음).

### 사후 감사 지적 수정 2회차, 마지막 (2026-12-05, manager-develop, cycle_type ddd)

- 재감사(sync-auditor, `.moai/reports/sync-audit/SPEC-ASSIST-003-review-2.md`, 대상 `a2c2b12`)는 PASS 0.94이고, 1회차가 만든 부작용 F11·F12·F13을 선택 지적으로 새로 적었다. 사용자의 자율 진행 아래 오케스트레이터가 1회차가 만든 회귀를 고치기로 했다. F4·F6·F8·F9·F10은 계속 미룬다.
- 시작 확인: `git rev-parse --show-toplevel` → 이 에이전트의 작업 트리, `git rev-parse --short HEAD` → `a2c2b12`.

#### 재현 (고치기 전)

- F11(`fix2-db-red.txt`): `Tests 2 failed | 44 passed (46)`, `PostgresError: removing elements from multidimensional arrays is not supported`.
- F12·F13(`fix2-browser-red.txt`): `checks=67 failed=10`. 감사 V5와 같은 `server=other screen=strong`, 돌아온 화면에 대기 선택이 안 보임, 벗어난 동안 실패한 저장의 안내가 없음, 줄거나 바뀐 목록이 반영되지 않음. 1회차의 54개 검사는 모두 통과했다.
- 보존 확인(`fix2-browser-round1.txt`): 새로 더한 F1·F3 장면 4개(재감사 V1·V2·V3·V8)를 `a2c2b12`의 화면에 돌렸다. `checks=71 failed=10`이고 실패는 F12·F13뿐이다.
- 수정 중 발견(`fix2-browser-red-cross.txt`, 2회차 첫 수정 판 기준): 앞선 화면의 저장이 성공한 뒤 돌아온 화면의 선택이 400이 아닌 오류로 실패하면 `server=strong screen=auto`였다. 장면을 더해 `checks=72 failed=1`을 본 뒤 고쳤다.

#### 수정

| 지적 | 수정 | 파일 |
|---|---|---|
| F11 | 설정 읽기와 스크립트 보기를 `case when coalesce(array_ndims(allowed), 1) = 1 then array_remove(allowed, null) end`로 읽는다. 다차원은 null이 되어 1회차 전처럼 쓸 모델이 없다. 1차원의 NULL 제거(F2)는 그대로이고 마이그레이션은 없다. 2차원 목록 DB 시험 2건을 더했다 | `runtime/node/prompts.ts`, `scripts/set-user-models.mjs`, `runtime/node/assistant-models.db.test.ts` |
| F12 | 마지막 선택과 저장 줄을 모듈에 둔다(`@MX:WARN`). 어느 화면에서 골랐든 한 번에 하나씩 보내고, 차례가 왔을 때 더 새 선택이 있으면 보내지 않는다. 저장이 남은 채 돌아온 화면은 그 선택을 보이고, 끝나면 서버 값과 결과 안내를 맞춘다. 실패해 받은 값이 없는 저장은 기다린 앞선 저장의 서버 값을 쓴다 | `app/prompt-settings.tsx` |
| F13 | 지시문 저장 응답의 models는 보낼 때 남은 모델 저장이 없었고 그 뒤로 새로 고르지 않았을 때 반영한다(되돌리기 응답에는 models가 없다). 목록이 하나로 줄면 고르기와 앞선 모델 안내를 함께 감춘다 | `app/prompt-settings.tsx` |

지시보다 좁힌 점: 지시의 조건("그 지시문 요청 뒤에 모델 저장이 시작되지 않았을 때")에 "보낼 때 남은 모델 저장이 없었을 때"를 더했다. 먼저 보낸 모델 저장이 남아 있으면 늦은 지시문 응답이 저장 전 값을 담아 새 선택을 덮을 수 있다(`[F13] 모델 저장이 남아 있을 때 보낸 …` 장면). 1회차 기록의 "지시문 저장 응답은 이제 모델 목록을 새로 고치지 않는다"는 위험은 F13으로 없어졌다.

#### 확인 (수정 커밋 내용)

| 확인 | 상태 | 실제 출력 (파일) |
|---|---|---|
| `npm run lint` | PASS | 종료 0, `8 problems (0 errors, 8 warnings)`, 바뀐 파일의 지적 없음 (`fix2-lint.txt`) |
| `npm run typecheck` | PASS | 종료 0 (`fix2-typecheck.txt`) |
| 모델 DB 시험 3회 연속 | PASS | `Tests 46 passed (46)` × 3 (`fix2-db-green-1~3.txt`). 이 뒤로 서버 코드는 바뀌지 않았다 |
| `npm run test:db -- --coverage` | PASS | `Test Files 19 passed (19)`, `Tests 620 passed (620)`, 81.51 / 76.15 / 87.09 / 83.79, `runtime/assistant-models.ts`·`node/prompts.ts` 100% (`fix2-coverage.txt`) |
| 화면 확인 | PASS | `checks=72 failed=0` (`fix2-browser-check.txt`, 사진 `fix2-shots/`). 다시 돌리기: `timeout 220 node .moai/state/verify/SPEC-ASSIST-003/fix2-browser-check.mjs` |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 0 |
| `docker build -t pn-check .` / 이미지 안 사용법 | PASS | 종료 0 / 종료 1, `사용법: …`, 모듈 오류·경고 0줄 |
| 이미지 안 흐름 | PASS | `m4-image-flow.sh pn-check` 종료 0, 비밀값 0건, 남은 컨테이너·네트워크 0 (`fix2-image-flow.txt`). 끝난 뒤 `docker rmi pn-check`, 남은 `pn-check` 이미지 0 |
| Sites·의존성·마이그레이션 | PASS | merge-base `3778d1ae…` 대비 `runtime/sites db/schema.ts drizzle package.json package-lock.json` diff 없음, `a2c2b12` 대비 `drizzle-postgres db package.json package-lock.json` diff 없음 |

#### 미검증 (Gaps)

- 화면 확인은 가짜 서버를 썼다. 실제 서버와 묶은 브라우저 확인, 실제 휴대폰·Safari·Firefox·화면 읽기, 두 탭 동시 사용은 확인하지 않았다.
- F11의 2차원 목록은 로컬 DB 시험으로만 확인했고 운영 이미지 안에서는 돌리지 않았다. 2차원 목록에 `{model}` 저장을 보내는 경우는 확인하지 않았다(화면에는 고르기가 없다).
- 로그아웃 뒤 같은 탭에서 다른 계정으로 로그인하는 경우는 장면이 없다(아래 위험은 코드로 본 것이다).
- 푸시하지 않아 CI는 돌지 않았다.

#### 남은 위험 (Residual risk)

- 앞선 모델 저장이 끝까지 답하지 않으면, 다시 연 화면의 새 선택은 그 요청이 실패로 끝날 때까지 보내지지 않고 안내 없이 선택된 것처럼 보인다. 새로고침하면 서버 값이 보인다.
- 계정 전환: 로그아웃과 로그인이 `router.replace`라(`app/notebook.tsx`, `app/login/page.tsx`) 모듈 값이 남는다. 답하지 않는 모델 저장이 있는 동안 로그아웃하고 같은 탭에서 다른 계정으로 로그인하면, 대기 선택이 새 계정의 세션으로 보내질 수 있고(1회차 코드부터), 2회차부터는 새 계정 화면에 앞 계정의 대기 선택이 잠깐 보일 수 있다. 서버는 새 계정의 허용 목록 안에서만 저장한다. 고치려면 `app/notebook.tsx`를 바꿔야 해(plan.md §A.4 밖) 이번에는 고치지 않았다. 후속 후보다.
- 서버가 저장했는데 응답만 끊기면 같은 화면은 이전 모델을 보인다.
- 400 뒤에 남은 모델이 하나면 고르기가 사라져 키보드 초점은 문서로 돌아간다.

### 사후 감사 지적 수정 3회차 (2026-12-05, manager-develop, cycle_type ddd)

- 동기화 감사 반복 3(`.moai/reports/sync-audit/SPEC-ASSIST-003-review-3.md`, 대상 `9c51bfa`)은 FAIL(0.84)이었다. F14: 같은 탭에서 계정을 바꾸면 앞 계정의 모델 저장 상태가 새 계정에 보이고 새 계정에 저장될 수 있다(REQ-ASSIST-003-008).
- 사용자 승인 범위 확장(2026-12-05, `7a6f787`, spec 0.1.4): plan.md §A.4에 `app/login/page.tsx`, acceptance.md에 AC-ASSIST-003-016. 결정: 로그인에 성공하면 페이지를 새로 읽는다. F15·F16은 PR 설명으로 넘기고 고치지 않는다.
- 시작 확인: `git rev-parse --short HEAD` → `9c51bfa`, 작업 트리 깨끗. `git merge --ff-only worktree-assistant-models` → `7a6f787`(SPEC 문서 4개만 바뀜).

#### 재현 (고치기 전)

- `7a6f787`(코드는 `9c51bfa`와 같음)로 만든 운영 이미지에 감사 스크립트를 돌렸다(`audit-fix2-account-switch-fix3-red.txt`). 다섯 장면 모두 AC-ASSIST-003-016에 어긋났다. S1·S1b·S3·S4는 B 화면에 A의 목록이 보였고, S1·S1b·S2에는 "저장했어요" 줄이 보였으며, S2는 B 행에 `selected=shared`가 저장됐다. 다섯 장면 모두 `same document after sign-out and login: true`였다.
- Then 조항 확인(`fix3-ac016-then.mjs`가 감사 출력을 읽기만 한다): 재현 출력 `checks=31 failed=22`(`fix3-ac016-red.txt`).

#### 수정

| 지적 | 수정 | 파일 |
|---|---|---|
| F14 | 로그인에 성공하면 `router.replace("/")` 대신 `window.location.replace("/")`로 첫 화면을 열어 문서를 새로 읽는다. 쓰지 않게 된 `useRouter`를 지웠고, 되돌리지 말아야 할 까닭을 `@MX:NOTE`(`@MX:SPEC`)로 적었다. 로그인 요청, 세션 처리, 설정 화면, 런타임 코드는 그대로다 | `app/login/page.tsx` |

#### 확인 (수정 커밋 내용)

| 확인 | 상태 | 실제 출력 (파일) |
|---|---|---|
| AC-ASSIST-003-016 (운영 이미지 `pn-fix3-green`, 실브라우저) | PASS | 다섯 장면 모두 `RESULT … names on B's screen=no; B's row changed=no`, `same document … false`. S1·S2·S3·S4의 B 화면은 선택지 `["b-model","shared"]`에 선택 `b-model`(잠금 전후), S1b는 고르기 없음. 안내 줄은 S3의 `alert: Failed to fetch`(B가 고른 `shared`, `intercepted: failed {"model":"shared"}`) 하나뿐. 끝난 뒤 B 행 `b-model,shared selected=-`, S1b `no row`. `fix3-ac016-green.txt`: `checks=31 failed=0` |
| 로그인 실패·성공 경로 (같은 이미지) | PASS | 틀린 비밀번호: `/login`에 남고 서버 안내가 `role="alert"`로 보이며 버튼이 다시 활성, 문서 그대로. 맞는 비밀번호: `/` 노트 화면, 문서를 새로 읽음, 방문 기록 항목 수 그대로. `checks=6 failed=0` (`fix3-login-check.txt`, 사진 `fix3-login-wrong.png`) |
| `npm run lint` | PASS | 종료 0, `8 problems (0 errors, 8 warnings)`, `app/login` 지적 없음 (`fix3-lint.txt`) |
| `npm run typecheck` | PASS | 종료 0 (`fix3-typecheck.txt`) |
| `npm run test:db -- --coverage` | PASS | `Test Files 19 passed (19)`, `Tests 620 passed (620)`, 81.51 / 76.15 / 87.09 / 83.79 (`fix3-coverage.txt`). `app/login/page.test.ts` 2/2 (`fix3-login-test.txt`) |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 0 |
| `docker build` / 이미지 안 사용법 | PASS | 종료 0 / 종료 1, `사용법: …`, 모듈 오류·경고 0줄 |
| 이미지 안 흐름 | PASS | `m4-image-flow.sh pn-fix3-green` 종료 0, 비밀값 0건 (`fix3-image-flow.txt`) |
| Sites·D1·의존성·마이그레이션 | PASS | merge-base `3778d1ae…` 대비 `runtime/sites db/schema.ts drizzle package.json package-lock.json` diff 없음, `9c51bfa` 대비 `drizzle-postgres db runtime package.json package-lock.json app/prompt-settings.tsx app/notebook.tsx` diff 없음 |
| 정리 | 완료 | 만든 이미지 `pn-fix3-red`·`pn-fix3-green` 삭제. `pn` 이미지·`pn-` 컨테이너·네트워크 0, 임시 폴더 0 |

#### 미검증 (Gaps)

- 다른 탭에서 계정을 바꾸는 경우는 확인하지 않았다(AC-ASSIST-003-016 범위 밖).
- 로그인 뒤 [뒤로] 가기, 실제 휴대폰·Safari·Firefox는 확인하지 않았다. Sites 판은 빌드만 했다.
- 설정 화면 코드는 바뀌지 않아 `fix2-browser-check.mjs`는 다시 돌리지 않았다.
- 푸시하지 않아 CI는 돌지 않았다.

#### 남은 위험 (Residual risk)

- 알려진 한계: 다른 탭에서 계정을 바꾸면 앞 탭의 대기 선택이 새 계정의 쿠키로 나갈 수 있다(plan.md §G R16, 감사의 코드 확인).
- 알려진 한계(PR 설명으로 넘김): F15(응답 없는 저장 하나가 같은 탭의 이후 모델 저장을 막고 고른 값이 안내 없이 보임), F16(2차원·하한 지정 목록의 원소로 `PATCH {model}`을 보내면 200과 빈 목록이 응답되고 `selected`에 저장).
- 로그인 응답을 받은 뒤 새 문서가 열리기 전의 짧은 사이에는 앞 문서의 스크립트가 아직 돈다. 그 사이에 앞 계정의 보류 요청이 끝나면 대기 선택이 새 세션으로 나갈 수 있다. 코드로 본 추정이며 재현하지 않았다.
- 로그아웃 때 대기 중이던 선택(S2·S4의 `shared`)은 보내지 않고 버려진다. 앞 계정이 같은 탭에서 다시 로그인해도 같다.
- `app/login/page.test.ts`의 `next/navigation` 대역은 이제 쓰이지 않는다. plan.md §A.4 밖이라 그대로 두었다.

### 사후 감사 지적 수정 4회차 (2026-12-05, manager-develop, cycle_type ddd)

- 재감사(`.moai/reports/sync-audit/SPEC-ASSIST-003-review-4.md`, 대상 `d04c556`)는 FAIL(0.86)이었다. F17: 로그인 뒤 새로 읽어도 새 문서가 열리기 전까지 앞 문서가 대기 선택을 새 계정의 세션으로 보낼 수 있다. 3회차에 "코드로 본 추정"으로 적은 위험이 재현됐고, 브라우저의 취소를 앱에 넘기지 않는 전달 프록시를 거치면 AC-ASSIST-003-016이 S2·S4에서 실패했다.
- 사용자 결정(2026-12-05): `app/prompt-settings.tsx`의 `if (latestPick !== pick) return waited;` 바로 아래에 `if (window.location.pathname === "/login") return waited;`. F18~F21은 PR 설명으로 넘긴다.
- 시작 확인: `git rev-parse --short HEAD` → `d04c556`, 작업 트리 깨끗.

#### 재현 (고치기 전, `d04c556`의 운영 이미지 `pn-fix4-red`)

- 전달 프록시 경유(`fix4-account-switch-red-proxy.txt`, `fix4-ac016-red-proxy.txt`): Then 조항 `checks=31 failed=4`. S2·S4에서 B의 선택 값이 `shared`, B 행이 `selected=shared`. 감사 스크립트의 `RESULT` 줄은 `no`로 적는다(F18: 잠금 해제 전후만 견준다).
- 늦은 첫 화면, 장면 W(`fix4-window-red.txt`): 앞 문서가 B의 세션 쿠키로 `PATCH {"model":"shared"}`를 보내 200, `RESULT W: … =YES`.
- 지연 없는 전환, 프록시 6회(`fix4-teardown-red.txt`): B 행이 6/6 바뀜. 앞 문서 기록은 `/login`에서 첫 저장이 `Failed to fetch`로 끝난 직후 대기 선택을 보냄.

#### 수정

| 지적 | 수정 | 파일 |
|---|---|---|
| F17 | 더 새 선택 검사 바로 아래에서, 문서가 `/login`이면 대기 선택을 보내지 않는다(한 줄). `@MX:WARN`의 이유에 계정 경계를 적고, 로그인 화면의 `@MX:NOTE`는 새로 읽기만으로는 그 저장을 막지 못한다고 고쳤다. 다른 코드는 바꾸지 않았다 | `app/prompt-settings.tsx`, `app/login/page.tsx`(주석만) |

#### 확인 (수정 커밋 내용, 운영 이미지 `pn-fix4-green`)

| 확인 | 상태 | 실제 출력 (파일) |
|---|---|---|
| AC-ASSIST-003-016, 전달 프록시 경유 | PASS | `checks=31 failed=0` (`fix4-ac016-green-proxy.txt`) |
| AC-ASSIST-003-016, 컨테이너 포트 직접 접속 | PASS | `checks=31 failed=0` (`fix4-ac016-green-direct.txt`) |
| 지연 없는 전환, 프록시 6회 | PASS | `B's row changed in 0 of 6`, 앞 문서의 `shared` 전송 0건 (`fix4-teardown-green.txt`) |
| 늦은 첫 화면(W)과 뒤로 가기(BK) | PASS | W: 앞 문서가 보낸 PATCH 없음, B 행 그대로. BK: B 행 그대로, 앞 문서 복원 없음 (`fix4-window-green.txt`) |
| 로그인 실패·성공 경로 | PASS | `checks=6 failed=0` (`fix4-login-check.txt`). `fix3-login-check.mjs`를 `fix4-login-check.mjs`로 복사해 결과·사진 파일 이름 두 곳만 바꿨다 |
| 설정 화면 확인 | PASS | `checks=72 failed=0` (`fix4-browser-check.txt`). `fix2-browser-check.mjs`는 고치지 않고 `OUT`·`SHOTS`만 지정 |
| `npm run lint` / `npm run typecheck` | PASS | 종료 0, `8 problems (0 errors, 8 warnings)`, 바뀐 파일 지적 없음 / 종료 0 |
| `npm run test:db -- --coverage` | PASS | `Test Files 19 passed (19)`, `Tests 620 passed (620)`, 81.51 / 76.15 / 87.09 / 83.79 (`fix4-coverage.txt`) |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 0 |
| `docker build` / 이미지 안 사용법 / 이미지 안 흐름 | PASS | 종료 0 / 종료 1, `사용법: …`, 모듈 오류·경고 0줄 / `m4-image-flow.sh` 종료 0, 비밀값 0건 (`fix4-image-flow.txt`) |
| Sites·D1·의존성·마이그레이션 | PASS | merge-base `3778d1ae…` 대비 `runtime/sites db/schema.ts drizzle package.json package-lock.json` diff 없음, `d04c556` 대비 `drizzle-postgres db runtime scripts package.json package-lock.json app/notebook.tsx` diff 없음 |
| 정리 | 완료 | 만든 이미지 `pn-fix4-red`·`pn-fix4-green` 삭제. `pn` 이미지·`pn-` 컨테이너·네트워크 0, 임시 폴더 0, 크롬 0 |

감사 스크립트가 정하는 이름의 결과(`audit-fix3-*-fix4-*.txt`, `audit-fix2-account-switch-fix4-green-direct.txt`)는 같은 폴더에 `fix4-` 이름의 사본도 두었다.

#### 미검증 (Gaps)

- 다른 탭에서 계정을 바꾸는 경우는 확인하지 않았다.
- 문서상 운영 경로(Cloudflare → 호스트 nginx → k3s Traefik)는 확인하지 못했고 전달 프록시로 대신했다. nginx 앞단 장면은 이번에 다시 돌리지 않았다.
- Firefox·Safari·실제 휴대폰·화면 있는 Chrome은 확인하지 않았다.
- 이 한 줄은 `.tsx`라 커버리지 범위 밖이고 저장소 시험이 없다. 브라우저 확인에 의존한다(F21).
- 푸시하지 않아 CI는 돌지 않았다.

#### 남은 위험 (Residual risk)

- 알려진 한계: 다른 탭에서 계정을 바꾸면 앞 탭은 `/login`이 아니므로 대기 선택이 새 계정의 쿠키로 나갈 수 있다.
- 문서가 `/login`에 있는 동안 차례가 온 선택은 로그아웃 여부와 관계없이 보내지 않고 버린다. 앞 계정이 같은 탭에서 다시 로그인해도 보내지 않는다.
- PR 설명으로 넘긴 지적: F15, F16, F18(감사 스크립트의 `B's row changed` 기준과 AC 확인 방법 문구), F19(`app/login/page.test.ts`의 남은 대역), F20(spec.md D15 문구), F21.

### 사후 보안 강화: 관리자 스크립트가 DATABASE_URL의 비밀번호 조각을 출력하지 않게 함 (2026-12-06, manager-develop, cycle_type tdd)

- 사용자 결정(2026-12-06): sync 단계 뒤의 보안 강화다. `scripts/set-user-models.mjs`의 마지막 `catch`가 모든 실패에 `error.message`를 찍어, 잘못된 `DATABASE_URL`에서 비밀번호 조각이 출력된다. 비밀번호의 인코딩하지 않은 `@`와 `/`가 드라이버에서 호스트 이름으로 잘리면 그 조각이 `getaddrinfo ENOTFOUND <조각>` 문구에 나온다. 인수 기준 16개와 SPEC 본문은 그대로다.
- 같은 종류의 결함을 로컬 브랜치 `fix/database-url-redaction`(PR #8)이 `scripts/create-user.mjs`, `scripts/migrate-postgres.mjs`, `db/postgres/index.ts`에서 고쳤다. 그 브랜치는 합치거나 불러오지 않았고 방식만 따랐다. PR #8이 바꾸는 파일(`git diff --name-only main...fix/database-url-redaction`: `CHANGELOG.md`, `db/` 아래 5개, `scripts/create-user.mjs`, `scripts/migrate-postgres.mjs`, `test/connection.ts`, `test/run-script.ts`)과 이번 변경은 경로가 겹치지 않는다. 시험 도우미는 PR #8의 `test/run-script.ts`와 부딪히지 않게 새 시험 파일 안에 두었다. PR #8이 합쳐진 뒤 하나로 모으는 일은 후속 후보다.
- 시작 확인: `git fetch origin main`, `git merge-base --is-ancestor HEAD worktree-assistant-models` → 종료 0, `git merge --ff-only worktree-assistant-models` → HEAD `0f5cb69`. `npm ci` 종료 0. `.env`는 읽지 않았다.
- 바꾸지 않은 것: `sync_commit_sha`, §E.3, §E.4, spec.md·plan.md·acceptance.md, README.md, CHANGELOG.md. README(176행)와 CHANGELOG(26행)의 "`DATABASE_URL`을 출력하지 않는다"는 문장은 이 수정 뒤에도 맞다.
- 수정 커밋: `249dce1`(커밋은 자기 SHA를 알 수 없어 바로 뒤 기록 커밋에서 채웠다). 증거는 `.moai/state/verify/SPEC-ASSIST-003/`(git 제외)의 `fix5-` 파일이다.

#### 재현 (고치기 전, HEAD `0f5cb69`)

- 보고된 주소로 직접 실행: `DATABASE_URL='postgresql://notebook:a@FAKEPW-probe-1234/x@127.0.0.1:1/notebook' node scripts/set-user-models.mjs someone@example.test` → `DB 작업에 실패했어요: getaddrinfo ENOTFOUND FAKEPW-probe-1234`, 종료 1.
- 실패하는 시험을 먼저 썼다(`fix5-red.txt`). DB 없이 도는 새 파일 `runtime/node/set-user-models.test.ts`는 12개 중 10개가 실패했다(주소 모양 10개 전부). 접속 전 안내 2개는 통과했다(바뀌면 안 되는 동작). 시험은 `PGHOST=127.0.0.1`, `PGPORT=1`(닫힌 포트)로 돌려 어떤 서버에도 닿지 않는다. 고치기 전 출력은 다음과 같다.

| 주소 모양 | 고치기 전 출력 | 어긋난 점 |
|---|---|---|
| 닫히지 않은 호스트 대괄호, 숫자가 아닌 포트, 범위를 벗어난 포트, 인코딩하지 않은 `#`, 따옴표까지 넣은 값(5개) | `DB 작업에 실패했어요: Invalid URL` | 오류 코드가 없다 |
| 잘못된 퍼센트 인코딩 | `DB 작업에 실패했어요: URI malformed` | 오류 코드도 이름도 없다 |
| 인코딩하지 않은 `@`와 `/` | `DB 작업에 실패했어요: getaddrinfo ENOTFOUND FAKE-pw-9f3c1d7a.invalid` | 비밀번호 조각이 출력된다(보고된 결함) |
| 스킴이 없는 값, 형식은 맞지만 연결할 수 없는 주소(2개) | `DB 작업에 실패했어요: connect ECONNREFUSED 127.0.0.1:1` | 드라이버 문구가 그대로 나온다. 조각은 없다 |
| 둘째 호스트의 포트가 잘못된 목록 | Node의 처리되지 않은 오류 출력(`node:net:1754`, `at lookupAndConnect`, `RangeError [ERR_SOCKET_BAD_PORT]`) | 스택이 출력되고 안내가 없다 |

- PostgreSQL 18에서 새 시험 둘(`fix5-red.txt` 둘째 묶음, `1 failed | 1 passed | 46 skipped (48)`). 스킴이 없는 주소는 실패했다. 서버가 비밀번호 조각이 든 DB 이름을 되돌려 주고 스크립트가 그대로 출력했다: `database "AKE-pw-9f3c1d7a@127.0.0.1:52515/notebook_test" does not exist`. 연결한 뒤의 SQL 오류 시험은 통과했다. 서버가 알려 주는 문구(`cannot execute DELETE in a read-only transaction`)를 지금도 그대로 보여 주기 때문이며, 고친 뒤에도 지켜야 할 동작이다.

#### 수정

| 파일 | 수정 |
|---|---|
| `scripts/set-user-models.mjs` | 연결하기 전(첫 질의 `BEGIN`이 끝나기 전)의 오류는 드라이버 문구를 숨기고 `DB 작업에 실패했어요: DB에 연결하지 못했어요. DATABASE_URL(비밀번호의 특수 문자는 퍼센트 인코딩)과 DB 상태를 확인해 주세요. (오류 코드: <코드, 없으면 이름>)` 한 줄만 보인다. 연결한 뒤(`sql.begin` 콜백 안)의 SQL 오류는 지금까지처럼 문구를 보인다. `await` 밖에서 던져지는 오류(호스트 목록의 잘못된 포트)는 `process.on("uncaughtException")`이 받아 같은 안내를 한 줄로 보이고 종료 코드 1로 끝낸다. 종료 코드, 기존 메시지, 사용법, 보기·바꾸기·`--reset`, LiteLLM 경고, DB 앞의 인자 검사는 그대로다. 이유를 `@MX:NOTE`(`@MX:SPEC`)로 적었다. 새로 불러오는 파일은 없다(이미지는 이 파일과 `runtime/assistant-models.ts`만 복사한다) |
| `runtime/node/set-user-models.test.ts`(새 파일) | DB 없이 도는 시험 12개. 주소 모양 10개를 자식 프로세스로 돌려 종료 코드 1, 비밀번호·조각·주소 없음, 오류 객체·스택 없음, 오류 코드를 붙인 안내 한 줄만 남음을 확인한다. 접속 전 안내 2개(사용법, `DATABASE_URL이 필요해요.`)가 그대로인지도 확인한다 |
| `runtime/node/assistant-models.db.test.ts` | PostgreSQL 18 시험 2개를 "관리자 스크립트" 묶음에 더했다. 스킴이 없는 주소(서버가 DB 이름을 되돌려 주는 경우)와, 연결한 뒤의 SQL 오류가 문구를 그대로 보이는 경우다. 기존 시험은 바꾸지 않았다. 한 모양만 보던 기존 시험("DATABASE_URL이 잘못돼도 주소와 비밀번호를 출력하지 않는다")은 그대로 두었고 같은 모양을 새 시험도 포함한다 |

#### 확인 (수정 커밋 내용)

| 확인 | 상태 | 실제 출력 (파일) |
|---|---|---|
| DB 없이 도는 새 시험 | PASS | `Test Files 1 passed (1)`, `Tests 12 passed (12)`. 허용 오류 코드 하나를 더한 최종 시험 파일로 다시 돌린 결과도 12/12이고, 연속 3회 모두 12/12다 (`fix5-green.txt`, `fix5-stability.txt`) |
| PostgreSQL 18의 `assistant-models.db.test.ts` 전체 | PASS | `Tests 48 passed (48)`. 새 시험 둘과 기존 관리자 스크립트 시험이 모두 들어 있다 (`fix5-green.txt`) |
| `npm run lint` | PASS | 종료 0, `8 problems (0 errors, 8 warnings)`. 기준선과 같고 상한 9 안이며, 바뀐 파일의 지적은 0이다 (`fix5-lint.txt`) |
| `npm run typecheck` | PASS | 종료 0 (`fix5-typecheck.txt`) |
| `npm run test:db -- --coverage` | PASS | `Test Files 20 passed (20)`, `Tests 634 passed (634)`(수정 4회차 기록의 620 + 새 시험 14와 같다). 구문 81.51 / 분기 76.15 / 함수 87.09 / 줄 83.79로 수정 4회차 기록과 같다 (`fix5-coverage.txt`) |
| `npm run build:node` / `npm run build` | PASS | 둘 다 종료 0 (`fix5-build-node.txt`, `fix5-build.txt`) |
| `docker build` | PASS | 종료 0, 이미지 `pn-fix5-green` (`fix5-docker-build.txt`) |
| 이미지 안 사용법 | PASS | `docker run --rm pn-fix5-green node scripts/set-user-models.mjs` → 사용법 4줄, 종료 1, 모듈 오류·경고 0줄 (`fix5-image-usage.txt`) |
| 이미지 안 실행(임시 PostgreSQL 18, 게시 포트 없음) | PASS | 이미지의 마이그레이션 종료 0. 좋은 주소: 바꾸기 종료 0(`허용 모델: auto,strong`), 보기 종료 0. 나쁜 주소: 보고된 `@`·`/` 주소 → `(오류 코드: ENOTFOUND)`, 종료 1, `FAKEPW-probe-1234` 없음. 스킴 없는 값(서버가 DB 이름을 되돌려 주는 경우) → `(오류 코드: 3D000)`, 종료 1 (`fix5-image-run.txt`) |
| Sites·D1·의존성 | PASS | 3778d1a 대비 `runtime/sites db/schema.ts drizzle drizzle.config.ts worker vite.config.ts cloudflare-env.d.ts package.json package-lock.json` diff 0바이트 (`fix5-diff-sites-d1-deps.txt`) |
| 새 마이그레이션·의존성 변경 없음 | PASS | 0f5cb69 대비 `drizzle-postgres db drizzle package.json package-lock.json` diff 0바이트. `drizzle-postgres/`는 0000~0005 그대로다 (`fix5-diff-migrations.txt`) |
| 정리 | 완료 | 만든 컨테이너 `pn-fix5-db`, 네트워크 `pn-fix5-net`, 이미지 `pn-fix5-green`을 지웠다. 이미지·컨테이너(종료된 것 포함)·네트워크 목록이 시작 전과 같다(`fix5-docker-before-*.txt`와 `fix5-docker-after-*.txt`의 `diff` 종료 0). 다른 프로젝트의 것은 건드리지 않았다 |

- 허용 오류 코드에 `CONNECT_TIMEOUT`을 더한 시험 파일 수정은 첫 게이트 뒤에 했다. 그래서 DB 없이 도는 시험, lint, typecheck, 커버리지, 빌드 둘, 이미지 확인은 그 최종 트리에서 다시 돌렸다. `assistant-models.db.test.ts` 48/48 한 줄만 수정 전 실행이다. 그 파일과 스크립트는 그 수정으로 바뀌지 않았고, 최종 트리의 전체 실행 634/634에 들어 있다.

#### 미검증 (Gaps)

- 비밀번호에 인코딩하지 않은 `@`와 `,`가 함께 든 주소는 여전히 끝나지 않는다. 드라이버는 `,`로 나뉜 조각을 호스트 목록으로 보고, 모든 호스트가 실패해도 오류를 올리지 않고 돌아가며 다시 시도한다(`node_modules/postgres/src/connection.js`의 `error()`가 늘지 않는 `retries`로 오류를 삼킨다. `NODE_DEBUG=net`으로 두 호스트를 번갈아 시도하는 것을 확인했다). `postgresql://notebook:p@ss,FAKE-pw-9f3c1d7a@127.0.0.1:1/notebook`로 실행하면 고친 스크립트와 고치기 전 스크립트 모두 20초 안에 끝나지 않고(종료 124) 출력은 없다(`fix5-f9-hang.txt`). 비밀값 출력은 없고, 앞서 PR 설명으로 넘긴 지적 F9와 같은 동작이다. 이번 범위(출력)가 아니라 고치지 않았다.
- `kubectl exec`·compose를 거친 실제 운영 경로의 실행은 하지 않았다. 이미지 안 실행으로 대신했다. `m4-image-flow.sh`는 돌리지 않았다(사용자가 직접 돌린다).
- 인증 실패(`28P01`)나 SSL 오류처럼 이 시험이 직접 다루지 않은 연결 단계 오류는 시험하지 않았다. 코드상 모두 `reason()`의 같은 경로(코드, 없으면 이름만)를 지난다.
- Sites 빌드는 `SOURCEMAP_BROKEN` 경고 한 줄(플러그인 `rsc:virtual:vite-rsc/assets-manifest`)을 출력한다. 기준 빌드와 비교하지는 않았다.
- 푸시하지 않아 CI는 돌지 않았다.

#### 남은 위험 (Residual risk)

- 연결하기 전의 오류는 코드만 보여 주므로 운영자가 얻는 정보가 예전보다 적다. 예를 들어 `password authentication failed for user "…"`는 `28P01`로만 나온다. 비밀번호 조각이 새지 않게 하려는 의도한 절충이며, 문구가 필요하면 같은 주소로 `psql`을 연결해 본다.
- 연결한 뒤의 오류 문구는 그대로 둔다. 드라이버의 연결 오류 문구(`write CONNECTION_CLOSED <호스트>:<포트>`, `node_modules/postgres/src/errors.js`를 읽어 확인)는 호스트와 포트를 담지만 비밀번호나 사용자·DB 이름은 담지 않는다. 시험으로 모든 경우를 확인하지는 않았다.
- DB 없이 도는 시험은 출력 한 줄 전체를 견준다. Node가 시작 경고를 한 줄이라도 더 찍는 버전에서는 깨진다. CI와 Dockerfile은 Node 24이고 이 환경(v24.22.2)에서 경고가 없는 것을 확인했다. 이름 해석이 연결 제한 시간(10초)을 넘기는 환경을 위해 해당 모양의 허용 코드에 `CONNECT_TIMEOUT`을 더했다.
- `uncaughtException` 핸들러는 연결한 뒤에 처리되지 않은 오류가 나도 한 줄 안내 뒤 종료 코드 1로 끝낸다. 예전에는 Node가 스택을 그대로 출력했다. 이 동작 변화는 의도한 것이다.
- 위 F9(`@`와 `,`가 든 주소가 끝나지 않음)는 남아 있다.

## §E.3 Run-phase Audit-Ready Signal

```yaml
run_status: complete            # M1~M4와 감사 지적 수정 1~4회차 완료, 인수 기준 16개 통과. CI는 푸시 뒤에 돈다
milestone_completed: M4
run_complete_at: 2026-12-05T18:49:17+09:00
run_commit_sha: e5c5075            # 감사 지적 수정 4회차 커밋. 게이트는 이 커밋과 같은 코드의 작업 트리에서 다시 돌렸다
milestone_commits:
  m1: cd554d0
  m2: 1dd6c06
  m3: debbc3a
  m4: 386ef6c
  audit_fix1: 611d7be
  audit_fix2: 5c6ffc0
  audit_fix3: b8327e4
  audit_fix4: e5c5075
ac_pass_count: 16
ac_pass: [AC-ASSIST-003-001, AC-ASSIST-003-002, AC-ASSIST-003-003, AC-ASSIST-003-004, AC-ASSIST-003-005, AC-ASSIST-003-006, AC-ASSIST-003-007, AC-ASSIST-003-008, AC-ASSIST-003-009, AC-ASSIST-003-010, AC-ASSIST-003-011, AC-ASSIST-003-012, AC-ASSIST-003-013, AC-ASSIST-003-014, AC-ASSIST-003-015, AC-ASSIST-003-016]
ac_fail_count: 0
preserve_list_post_run_count: 0   # plan.md §A.5 파일 중 바뀐 것 없음
l44_pre_commit_fetch: "감사 수정 4회차: git fetch origin main 뒤 origin/main...HEAD = 0 14"
l44_post_push_fetch: not-applicable   # 푸시하지 않음
new_warnings_or_lints_introduced: 0
cross_platform_build:
  build_node: pass
  build_sites: pass
  docker_build: pass              # pn-fix4-green(확인 뒤 삭제), AC-ASSIST-003-015
total_run_phase_files: 21         # plan.md §A.4의 19개(생성 3개, 선택 2개, 수정 3회차의 app/login/page.tsx 포함) + spec.md + progress.md
m1_to_mN_commit_strategy: "마일스톤마다 커밋 하나, 감사 수정 회차마다 커밋 하나, run_commit_sha를 채우는 작은 커밋, 푸시 없음"
```

## §E.4 Sync-phase Audit-Ready Signal

```yaml
sync_complete_at: 2026-12-05T20:20:54+09:00
sync_commit_sha: 1fe5b3a937bc5893db5961a2893c78d693d64abb
sync_parent_sha: 4e00e927e894cf8e28f1048a9272596ca2c1e1e4
sync_status: audit-ready
b12_self_test_a: "grep -c 'SPEC-ASSIST-003' CHANGELOG.md → 0(exit 1). 중복 없이 새로 적음"
b12_self_test_b: "acceptance.md의 인수 기준 제목(^### AC-ASSIST-003-NNN) 16개 = CHANGELOG의 '인수 기준 16개'. 일반 정규식 AC-([A-Z0-9]+-)*[0-9]+의 고유 값은 17개이고, 남는 하나는 경계 상황이 인용한 SPEC-ASSIST-001의 AC-ASSIST-007(b)이다"
b12_self_test_c: "CHANGELOG에 적은 저장소 경로 13개와 /api/prompts의 처리 파일 app/api/prompts/route.ts 모두 있음(ls exit 0)"
changelog_entry_position: "CHANGELOG.md [Unreleased]의 ### Added(항목 1개, 하위 5개), ### Changed(5개), ### Security(1개) 각 목록 끝"
frontmatter_status_transitions:
  spec.md: "in-progress → completed(implemented는 같은 sync 커밋 안에서 거침). updated는 이미 2026-12-05라 그대로"
  plan.md: "frontmatter 없음, 해당 없음"
  acceptance.md: "frontmatter 없음, 해당 없음"
  progress.md: "frontmatter 없음, 해당 없음"
canary_compliance_check: "해당 없음"
sync_audit: "반복 5 PASS 0.91(위임 기준: Critical/High만 보안 FAIL). strict 프로필이면 보안 Low 2건(F22·F23) 때문에 FAIL. 사본 sync-audit-review-5.md"
ci_status: not-run                # 푸시 전. PR에서 돈다
deploy_check_pending: "배포된 LiteLLM의 GET /v1/models 확인(plan.md §B.3 U1)"
```

- 커밋은 자기 SHA를 알 수 없으므로 `sync_commit_sha`는 sync 커밋에 자리 표시만 두고, 바로 뒤 기록 커밋에서 채운다.
- 증거 폴더: `.moai/state/verify/SPEC-ASSIST-003/`(아래 `$S`, git 제외).

### 동기화 감사 이력

| 반복 | 대상 | 판정 | 점수 | 요점 | 사본 |
|---|---|---|---|---|---|
| 1 | `26a83d8` | PASS | 0.93 | 인수 기준 15개 통과, 지적 F1~F10 모두 선택. 사용자가 F1·F2·F3·F5·F7을 골라 수정 1회차 | `sync-audit-review-1.md` |
| 2 | `a2c2b12` | PASS | 0.94 | 고른 지적 해결. 수정 1회차의 부작용 F11·F12·F13 → 수정 2회차 | `sync-audit-review-2.md` |
| 3 | `9c51bfa` | FAIL | 0.84 | F14(같은 탭 계정 전환, REQ-ASSIST-003-008 위반, 보안 Low) → 범위 확장(spec 0.1.4, AC-ASSIST-003-016)과 수정 3회차 | `sync-audit-review-3.md` |
| 4 | `d04c556` | FAIL | 0.86 | F17(새 문서가 열리기 전에 앞 문서가 대기 선택을 새 세션으로 보냄, 보안 Low) → 수정 4회차 | `sync-audit-review-4.md` |
| 5 | `4e00e92` | PASS | 0.91 | F17 해결. 남은 경로 F22·F23(둘 다 선택, 보안 Low) | `sync-audit-review-5.md` |

- strict 프로필: 반복 5는 위임 기준(Critical/High만 보안 FAIL)으로 PASS다. SPEC의 strict 프로필(보안 지적이 하나라도 있으면 FAIL)을 적용하면 보안 Low 2건(F22·F23) 때문에 FAIL이다(`sync-audit-review-5.md` 10행). 반복 1·2는 strict의 커버리지 90%를 저장소 전체에 적용하면 미달이라고 적었다(새 TS 코드는 충족).
- 계획 감사: run 단계 Plan Audit Gate의 반복 4(PASS 0.97)를 `plan-audit-review-4.md`로 복사했다. 반복 1~3은 이미 `plan-audit-review-1.md`~`-3.md`로 있다.
- 원본 보고서는 `.moai/reports/`(git 제외)에 그대로 있다. 사본 6개 모두 `cmp`로 원본과 바이트 단위까지 같다.

### 알려진 한계와 PR 설명으로 넘긴 지적

사용자가 고치지 않고 PR 설명으로 넘긴 지적과 알려진 한계다. 지적 번호는 동기화 감사 보고서의 번호다.

| 지적 | 처음 나온 반복 | 내용 | 위치 |
|---|---|---|---|
| F4 | 1 | 모델 저장 중 연결이 끊기면 영어 `Failed to fetch`가 보인다(지시문 저장도 같다) | `app/prompt-settings.tsx` |
| F6 | 1 | AI 모드 판단이 두 곳에 복제되어 있다 | `runtime/node/prompts.ts`, `runtime/node/assistant.ts` |
| F8 | 1 | 가입되지 않은 이메일에도 LiteLLM 목록을 먼저 조회해, 경고 뒤에 "가입된 계정이 없어요"가 나올 수 있다(DB 변화 없음) | `scripts/set-user-models.mjs` |
| F9 | 1 | 인코딩하지 않은 `@`·`,`가 든 비밀번호의 잘못된 `DATABASE_URL`에서 60초 안에 끝나지 않는다(비밀값 출력 없음, 신뢰도 낮음) | `scripts/set-user-models.mjs` |
| F10 | 1 | 텍스트 모델을 정할 수 없는 계정은 사진 모델이 있어도 상태 확인이 `up: false`라 사진 요청까지 막힌다(DB를 직접 고쳐야 생기는 상태) | `runtime/node/assistant.ts` |
| F15 | 3 | 응답 없는 모델 저장 하나가 같은 탭의 이후 모델 저장을 막고, 고른 값이 안내 없이 선택된 것처럼 보인다 | `app/prompt-settings.tsx` |
| F16 | 3 | 2차원(또는 하한을 지정한) 목록의 원소로 `PATCH {model}`을 보내면 200과 빈 목록이 오고 `selected`에 저장된다(화면에는 고르기가 없어 API를 직접 불러야 생긴다) | `runtime/node/prompts.ts` |
| F18 | 4 | 감사 스크립트의 `B's row changed`가 잠금 해제 전후만 견준다. AC-ASSIST-003-016 확인 방법 문구도 함께 맞출 일 | `audit-fix2-account-switch.mjs`(git 제외), acceptance.md |
| F19 | 4 | `app/login/page.test.ts`에 쓰지 않는 `next/navigation` 대역과 라우터 주석이 남았다 | `app/login/page.test.ts` |
| F20 | 4 | spec.md D15의 "로그인 변경은 두지 않는다"가 §5보다 넓게 읽힌다(실질 모순은 아님) | spec.md |
| F21 | 4 | `.tsx`는 커버리지 범위 밖이라 F14·F17 수정을 되돌려도 저장소 시험이 실패하지 않는다. 브라우저 확인에 기댄다 | `app/login/page.tsx`, `app/prompt-settings.tsx` |
| F22 | 5 | 로그인 뒤 첫 화면이 열리기 전에 [뒤로]를 누르고 A의 저장이 `/login`에서 이미 끝났으면, 되살아난 화면에서 B에게 A의 모델 목록이 보인다(보안 Low, 수정 4회차가 만듦, DB 변화 없음) | `app/prompt-settings.tsx:173` |
| F23 | 5 | 같은 조작에서 A의 저장이 아직 끝나지 않았으면 B의 행이 바뀐다(B에게 허용된 이름만, 보안 Low, 수정 4회차 전부터 있음). `@MX:REASON`의 "저장되지 않는다"는 이 경로에서 맞지 않는다 | `app/prompt-settings.tsx:170-176` |
| 다른 탭 전환 | 3 | 다른 탭에서 계정을 바꾸면 앞 탭은 `/login`이 아니므로 저장 차례를 기다리던 선택이 새 계정의 쿠키로 나갈 수 있다. 서버는 새 계정의 허용 목록에 있는 이름만 저장한다(코드로 확인, 재현하지 않음, plan.md §G R16) | `app/prompt-settings.tsx` |

- F22·F23은 새로고침하면 끝난다. 반복 5는 수정안 B(`latestPick`·`modelSaves`를 처음 값으로 되돌리는 함수를 내보내 로그인 성공 분기에서 부름)의 시제품이 두 장면과 프록시 경유 AC-ASSIST-003-016(31/31)을 통과했다고 적었다.

### 아직 확인하지 않은 것

- CI: 푸시하지 않아 돌지 않았다. PR에서 `ci.yml`의 `Verify`와 `Docker build`(새 단계 "Check admin script in image" 포함)가 녹색이어야 acceptance.md 완료 정의 2를 채운다.
- 배포: 배포된 LiteLLM의 `GET /v1/models`가 관리자가 정할 이름을 돌려주는지(plan.md §B.3 U1), k3s에서 `kubectl exec`로 스크립트를 실행하는 것, 운영 경로(Cloudflare → 호스트 nginx → k3s Traefik)에서의 계정 전환 장면은 배포 때 확인한다.
- 이 sync 단계는 시험·빌드·브라우저 확인을 다시 돌리지 않았다. 반복 5 뒤로 바뀐 것은 문서와 이 SPEC 폴더뿐이다. 인수 기준 16개 통과는 §E.2·§E.3과 반복 5의 근거를 따른다.
- 한국어 윤문 스킬(`moai-domain-humanize`)이 이 저장소와 사용자 범위에 없어, 새 문장은 손으로만 다시 읽었다.
- `.moai/project/tech.md:182`와 `codemaps/dependencies.md:105`의 LiteLLM 설명은 계정별 모델을 다루지 않는다. 승인된 문서 범위 밖이라 고치지 않았다(후속 후보).

### sync 단계 확인 (2026-12-05)

| 확인 | 결과 | 증거 |
|---|---|---|
| `npm run lint`(문서 반영 전) | exit 0, `✖ 8 problems (0 errors, 8 warnings)` | `$S/sync-lint-before.txt` |
| `npm run lint`(문서 반영 뒤) | exit 0, `✖ 8 problems (0 errors, 8 warnings)` | `$S/sync-lint-after.txt` |
| `moai spec lint .moai/specs/SPEC-ASSIST-003/spec.md`(반영 전·뒤) | 둘 다 exit 0, `✓ No findings — all SPEC documents are valid` | `$S/sync-spec-lint-before.txt`, `$S/sync-spec-lint-after.txt` |
| `moai spec audit --json`(sync 전) | SPEC-ASSIST-003 `V3R5`, `H-3 (§E.2 present, sync_commit_sha missing)`, INFO | `$S/sync-spec-audit-before.json` |
| 감사 사본 | `cmp` 6/6 같음 | 위 "동기화 감사 이력" |
| 사본의 개인 정보·키 | 이메일 패턴 0건, `sk-`·개인 키·Bearer 토큰·`postgres://사용자:비밀번호@` 패턴 0건. `antam2010`은 `plan-audit-review-4.md` 38행의 `author:` 인용 한 줄뿐이고 spec.md frontmatter와 같은 값 | 이 sync의 grep 결과 |
| B12 | 위 YAML의 a·b·c | |
| 원격과 세션 | `git fetch origin main` 뒤 `origin/main...HEAD` = `0 16`, `moai session list --json --filter-spec=SPEC-ASSIST-003` → `[]` | |

### MX 태그 검증 (sync 하위 단계)

- 이 SPEC이 바꾼 소스 8개를 `grep -nE '@MX:(NOTE|WARN|ANCHOR|TODO|DEBT|REASON|SPEC):'`로 봤다. 태그 12개(ANCHOR 2, WARN 2, NOTE 8, TODO·DEBT 0), `@MX:REASON` 4개(ANCHOR·WARN마다 하나), `@MX:SPEC: SPEC-ASSIST-003` 12개, `[AUTO]` 12/12 — `$S/sync-mx-tags.txt`
- plan.md §I의 10개가 모두 있고, 감사 수정에서 2개가 늘었다. `app/prompt-settings.tsx:25`의 모델 저장 순서 `@MX:WARN`(수정 2회차, 4회차에 이유 보강)과 `app/login/page.tsx:29`의 `@MX:NOTE`(수정 3회차, 4회차에 고침)다.
- `resolveModel`의 `@MX:ANCHOR` 설명(부르는 곳 다섯)은 시험을 뺀 호출 5곳(`runtime/node/assistant.ts:41`, `:60`, `runtime/node/prompts.ts:41`, `scripts/set-user-models.mjs:46`, `:67`)과 같다.
- 파일당 한도(ANCHOR 3, WARN 5, NOTE 10) 안이다. 이 단계는 소스를 고치지 않으므로 추가·제거·갱신은 0이다.
- 주의 필요 1: `app/prompt-settings.tsx:26`의 `@MX:REASON` 가운데 "저장되지 않는다"는 F23 경로(첫 화면 로딩 중 [뒤로])에서 맞지 않는다(반복 5). F23과 함께 후속에서 다룬다.

### 문서 동기화

| 파일 | 바꾼 내용 |
|---|---|
| `README.md` | 로그인 절에 로그인 뒤 새로 읽기와 대기 선택을 보내지 않는다는 한 줄, LiteLLM 표의 세 설정 설명, 새 절 "계정별 AI 모델"(기본 모델, 허용 목록, AI 모델 고르기, 서버 재확인, 공용 사진 모델과 키, 스크립트 명령 표와 compose·k3s 실행 예, 이름 규칙, 대조 경고), k3s 계정 만들기 뒤 스크립트 실행 예 |
| `problem-notebook-spec.md` | 머리 v0.13·2026-12-05, 6절의 모델 설명과 계정별 모델 항목, 7절의 AI 모델 고르기와 로그인 뒤 새로 읽기, 버전 표 v0.13 |
| `CHANGELOG.md` | `[Unreleased]`의 Added·Changed·Security에 이 SPEC 항목 |
| `.env.example` | LiteLLM 설명에 `LITELLM_MODEL`이 관리자 설정 없는 계정의 기본 모델이라는 한 줄. 값은 모두 빈 채 그대로 |
| `.moai/project/product.md` | OI-02에 계정별 모델 권한이 생겼다는 기록 |
| `spec.md` | frontmatter `status`만 |
| `progress.md` | 이 §E.4만 |
| 감사 사본 6개 | `sync-audit-review-1.md`~`-5.md`, `plan-audit-review-4.md` |

- `.env.example`의 주석은 파일 전체가 영어라 영어로 적었다.
- spec.md·plan.md·acceptance.md·spec-compact.md 본문은 고치지 않았다. sync 단계에서 본문을 고쳐야 할 차이는 찾지 못했다(F18·F20은 PR 설명으로 넘긴 지적이다).

### 계획과 실제의 차이 (sync 분석)

| 분류 | 내용 | 처리 |
|---|---|---|
| 범위 확장 | 수정 3회차에 `app/login/page.tsx`를 바꿀 파일에 더함(사용자 승인, spec 0.1.4, AC-ASSIST-003-016) | plan.md §A.4·§G R16에 이미 있음 |
| 계획 밖 추가 | MX 태그 2개(위) | 기록만 |
| 미룬 항목 | 위 "알려진 한계와 PR 설명으로 넘긴 지적" 14건 | PR 설명 |
| 구조 변화 | 새 표 `assistant_models`, 새 모듈 `runtime/assistant-models.ts`, 새 스크립트 `scripts/set-user-models.mjs` | README·명세·CHANGELOG에 반영. tech.md·codemaps는 후속 후보 |

## §F Phase 4 Mode Selection

기록(2026-12-05, 오케스트레이터)

- **구현 착수 승인(Implementation Kickoff Approval)**: 사용자가 AskUserQuestion에 "구현 시작 (권장)"을 골랐다.
- **진행 방식**: "끝까지 자동 (권장)". M1~M4, 품질 감사, 문서 정리를 이어서 진행하고, 문제가 생기거나 결정이 필요할 때만 묻는다. `/moai goal`은 걸지 않는다. 백그라운드 에이전트를 기다리는 동안 `stop-goal` 평가가 일 없는 턴을 반복할 수 있어서, 에이전트 완료 알림을 받아 다음 단계를 잇는 방식으로 한다.
- **마무리 방식**: "PR까지 만들기 (권장)". 작업 브랜치를 올리고 PR을 만든다. 병합은 사용자가 한다.
- **착수 전 점검**: `git fetch origin main` 뒤 `git rev-list --count --left-right origin/main...HEAD` → `0 1`(원격 앞섬 없음), `moai session list --json --filter-spec=SPEC-ASSIST-003` → `[]`, HEAD `3b6b993`, 브랜치 `worktree-assistant-models`. `node --version` → v24.22.2, `docker info` → 서버 29.9.1(종료 코드 0). plan.md §C의 P-1~P-4는 manager-develop이 M1 시작 때 확인해 §E.2에 남긴다.
- **의존 SPEC 확인**: spec.md에 `depends_on`이 없어 통과.

### 입력 값

| 항목 | 값 |
|---|---|
| tier | M |
| 범위 | 파일 18개(drizzle-kit 생성 3개, 선택 2개 포함) |
| 분야 | 4개(DB 스키마·마이그레이션, 서버 런타임, 화면, 관리자 스크립트·운영 이미지) |
| 파일 종류 | TypeScript·TSX, MJS, SQL(생성), CSS, Dockerfile, YAML |
| 병렬 이득 | 낮음. 코드 작성 위주이고 M1 → M2 → M3·M4가 이어지며, DB 시험 파일을 M2와 M4가 함께 쓴다 |
| Agent Teams | 요청 없음 |

### 방식 비교

| 방식 | 선택 | 이유 |
|---|---|---|
| direct | 아니오 | 여러 파일의 동작 변경이다 |
| serial | **예** | 코드 작성 위주이고 단계가 서로 이어진다 |
| fanout | 아니오 | 같은 파일과 의존 순서가 있어 동시에 쓰면 덮어쓰기 위험이 있다 |
| sweep | 아니오 | 한 규칙으로 하는 기계적 변환이 아니다 |

Decision: serial

- **까닭**: 코드 작성 작업은 조사 작업보다 진짜로 나눠 할 수 있는 부분이 적다(Anthropic의 코딩 작업 병렬화 주의). manager-develop 하나를 마일스톤마다 이어서 맡긴다. 앞 마일스톤에서 만든 것을 아는 채로 다음 단계를 하고, 마일스톤마다 결과를 확인해 사용자에게 짧게 알린다. 쓰기 권한 에이전트는 동시에 둘을 돌리지 않는다.
- **경계 사례**: 분야 4개(3 이상)와 파일 18개(10 이상)는 fanout 자동 기준을 넘지만, 코딩 위주의 여러 분야 작업은 serial로 정한다(§B.2 동률 규칙). Tier M이고 분야 간 동시 진행 계획이 없어 manager-lead는 쓰지 않는다.
