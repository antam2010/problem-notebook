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

_<pending run-phase>_

## §E.3 Run-phase Audit-Ready Signal

_<pending run-phase>_

## §E.4 Sync-phase Audit-Ready Signal

_<pending sync-phase>_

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
