# SPEC Review Report: SPEC-ASSIST-003
Iteration: 4 (run 단계 Plan Audit Gate, 0.1.3 변경분 재감사)
Verdict: PASS
Overall Score: 0.97

Reasoning context ignored per M1 Context Isolation. 요청에는 작성자의 판단 근거가 없었다. 읽은 것은 SPEC 산출물, 0.1.2 사본, 3회차 보고서뿐이다.

- **감사 대상**: 작업 트리 `.claude/worktrees/assistant-models`, 브랜치 `worktree-assistant-models`, HEAD `3b6b993`(감사 중 다시 읽음). `git status --short`는 출력이 없다. 0.1.3 산출물은 커밋 `3b6b993`에 들어 있다.
- **이번 감사의 성격**: 3회차(PASS 0.95) 뒤 N6~N10을 반영해 계획 산출물이 바뀌었고(spec.md 0.1.3), 해시가 달라져 `/moai run`의 Plan Audit Gate가 다시 돈다. 3회차 보고서 Recommendation 3이 예고한 재감사다. 계획 단계 반복 상한(3회)을 늘리는 네 번째 계획 감사가 아니다.
- **Tier**: M(`spec.md:14`). 통과 기준은 0.80이다. 필수 항목 MP-1~MP-7을 모두 필수로 다뤘다.
- **읽은 파일**: `spec.md`(245줄), `plan.md`(441), `acceptance.md`(261), `spec-compact.md`(93), `progress.md`(54), 0.1.2 사본 다섯 개, 3회차 보고서(241). research.md는 없다(Tier M).
- **감사 범위**: 필수 항목은 현재 문서 전체로 다시 판정했다. 결함 판정은 0.1.2에서 0.1.3으로 바뀐 줄과 3회차 결함 N6~N10의 해소 여부에 맞췄고, 2회차 N1~N5와 1회차 D1~D17은 되살아났는지만 확인했다. 변경분이 인용한 코드는 HEAD에서 다시 읽었다.
- **교차 모델 감사**: 부르지 않았다. `.moai/config/`에 `audit_model` 키가 없다(`grep -rn audit_model .moai/config/` 종료 코드 1, 출력 없음). Claude 단독 감사다.
- **0.1.2와의 비교**: 사본(`/tmp/claude-1000/s/076620377660/scratchpad/orig-0.1.2/`)의 줄 수(244, 441, 261, 93, 45)는 3회차 보고서가 적은 줄 수와 같다. `diff`로 찾은 변경은 다음과 같다(현재 줄 번호).
  - spec.md: `:4`(버전), `:27`(새 HISTORY 줄), `:156`(REQ-008). 그 아래 줄은 3회차보다 한 줄씩 밀렸다.
  - plan.md: `:87`, `:96`, `:102-103`, `:349`, `:352`(줄 수 변화 없음)
  - acceptance.md: `:15`, `:26`, `:36`(줄 수 변화 없음)
  - spec-compact.md: `:24`, `:41`, `:43`
  - progress.md: `:33`이 `:33-42`로 늘었다.
  - 코드: `git diff --stat 3778d1a HEAD`의 파일 8개가 모두 `.moai/specs/SPEC-ASSIST-003/` 아래에 있다. 3회차 이후 코드는 바뀌지 않았다.

## Must-Pass Results

- [PASS] **MP-1 REQ 번호**: REQ-ASSIST-003-001~015가 `spec.md:122`, `:126`, `:132`, `:136`, `:140`, `:144`, `:150`, `:154`, `:158`, `:164`, `:168`, `:172`, `:178`, `:182`, `:186`에 빠짐과 중복 없이 세 자리 번호로 이어진다.
- [PASS] **MP-2 GEARS 형식** (요구사항 계층에서 판정):
  - 15개 모두 다섯 패턴 가운데 하나다.
    - Ubiquitous: 001(`:124`)
    - State-driven: 002·008·013(`:128`, `:156`, `:180`)
    - Event-driven: 003·004·007·009·010·014·015(`:134`, `:138`, `:152`, `:160`, `:166`, `:184`, `:188`)
    - Unwanted: 005·011(`:142`, `:170`)
    - Where: 006(`:146`)
    - Where + When: 012(`:174`)
  - 이번에 바뀐 REQ는 008 하나다. 바뀐 것은 되돌릴 대상("고르기 전의 모델(지금 쓰일 모델)")뿐이고, **While** 범위 안에 "사용자가 다른 모델을 고르면"이라는 계기를 품은 While+When 복합절 구조는 그대로다. 복합절 규칙에 따라 통과로 본다(제목 표기는 I-1).
  - 각 REQ 본문을 `\(shall( not)?\)` 기준으로 자르면 15개 모두 마지막 표시 뒤에 마침표 하나만 남는다. REQ-005·011은 표시가 두 개다(shall not 뒤에 shall).
  - 인수 기준의 Given-When-Then은 검증 계층의 정상 형식이므로 여기서 평가하지 않았다. `moai spec lint`는 종료 코드 0, "✓ No findings — all SPEC documents are valid"다.
- [PASS] **MP-3 프런트매터**: 필수 12개 칸이 `spec.md:2-13`에 모두 있다.
  - `id: SPEC-ASSIST-003`, `title`(따옴표 문자열), `version: "0.1.3"`(따옴표 semver), `status: draft`
  - `created: 2026-12-04`, `updated: 2026-12-04`, `author: antam2010`, `priority: P2`
  - `phase: "v0.4.0 target"`(단계 이름이 아닌 릴리스 대상), `module`(문자열), `lifecycle: spec-anchored`, `tags`(쉼표 문자열)
  - 거절되는 별칭(`created_at`, `updated_at`, `labels`, `spec_id`)을 찾는 grep은 종료 코드 1이다. `tier: M`(`:14`)은 선택 칸이고, `related_specs`(`:15`)는 1회차 D16에서 그대로 두기로 한 칸이다.
- [N/A] **MP-4 언어 중립성**: TypeScript·Node 단일 스택 프로젝트의 기능 SPEC이며 템플릿용 내용이 아니다. 자동 통과.
- [PASS] **MP-5 교차 SPEC 정합(D7)**: BLOCKING도 SHOULD도 없다.
  - spec.md·plan.md·acceptance.md가 참조하는 SPEC과 상태는 다음과 같다.
    - SPEC-ASSIST-001: `draft`
    - SPEC-ASSIST-002: `draft`
    - SPEC-INFRA-001: `completed`
    - 이 SPEC 자신: `draft`
  - retired·superseded·archived 상태인 SPEC도, 존재하지 않는 SPEC도 없다.
- [PASS] **MP-6 교차 플랫폼(D8)**: `syscall`은 spec.md·plan.md·acceptance.md 어디에도 없다(0/0/0). 자동 통과.
- [PASS] **MP-7 확인 필요 표시**: research.md가 없고(Tier M), `\[NEEDS CLARIFICATION`을 plan.md에서 찾으면 종료 코드 1(일치 없음)이다. spec.md와 acceptance.md에서도 종료 코드 1이다.

## Category Scores

| 차원 | 점수 | 루브릭 구간 | 근거 |
|---|---|---|---|
| Clarity | 0.95 | 0.75~1.0 구간의 위쪽 | 3회차의 두 모호함이 풀렸다. REQ-008의 되돌릴 대상이 정의된 용어 "지금 쓰일 모델"(spec.md:43)로 묶였고(spec.md:156, N9), plan.md:96은 `send`를 따르는 부분(서버 안내 표시)과 새로 넣는 동작(선택 되돌리기)을 갈라 적는다(N10). 남은 것은 작다. 요약본 AC-001의 Then이 설정 응답이라는 한정어 없이 `["auto","strong"]`을 적어, 같은 줄 When의 가짜 서버 목록 `["strong","auto"]`와 어긋나 보인다(spec-compact.md:43, N12). 원본 acceptance.md:30에는 한정어가 있어 뜻은 하나로 정해진다. |
| Completeness | 1.00 | 1.0 | 프런트매터 12칸(spec.md:2-13), HISTORY(`:20`, 0.1.3 줄 `:27`), 개요(§1, `:29`), 결정과 전제(§2, `:61`), 요구사항(§3, `:116`), 제약(§4, `:190`), 후속 반영(§6, `:240`)이 있다. 제외 범위(§5, `:202`)에는 `### Out of Scope — …` 소제목 여덟 개(`:206`, `:211`, `:216`, `:220`, `:224`, `:228`, `:232`, `:236`)가 있고 각각 `-` 항목을 1~2개 담는다. acceptance.md에는 시험 대역과 공통 전제(`:5`), 인수 기준 15개(`:23`~`:199`), 경계 상황(`:209`), 품질 게이트(`:222`), 완료 정의(`:234`), 추적표(`:241`)가 있다. |
| Testability | 0.95 | 0.75~1.0 구간의 위쪽 | 15개 인수 기준이 모두 이분 판정이다. 3회차 감점 두 건 가운데 N7은 풀렸다. "아래" 판정에 48px 상한이 붙었다(acceptance.md:15). N8은 화면 쪽만 풀렸다. 400 장면이 `role="alert"` 줄의 글자와 `role="status"` 줄이 없는지를 본다(:36). 남은 감점은 실제 처리기의 400 본문이다. plan.md:87이 정한 본문을 어떤 인수 기준도 실제 처리기에서 확인하지 않는다(N11). 루브릭 문구만 보면 1.0도 가능하지만, 계획이 명시해 막은 구현(`invalid()` 재사용)이 15개 기준을 모두 통과하므로 0.95를 유지한다. |
| Traceability | 1.00 | 1.0 | 인수 기준 제목에서 뽑은 짝 37개(REQ 짝 35개, C-12·C-14 짝 2개)가 추적표(acceptance.md:245-261, 17행)의 짝 37개와 정확히 같다(`diff` 종료 코드 0). AC가 없는 REQ는 없다. 3회차 감점(N6)이 풀렸다. REQ-008의 "지금 쓰일 모델을 선택된 상태로 표시"와 "고르기 전의 모델로 되돌리기"가 AC-001의 :33·:36에 이어져 있고, 이제 첫 항목을 보이거나 첫 항목으로 되돌리는 구현을 가른다. |

- **조화평균**: 4 / (1/0.95 + 1/1.00 + 1/0.95 + 1/1.00) = 0.9744이고, 둘째 자리로 반올림해 0.97이다.
- **STOP 판단**: 3회차 0.95(다시 계산하면 0.9487)보다 높으므로 STOP 신호는 없다.
- **해석에 따른 영향**:
  - Testability를 0.90으로 낮춰도 조화평균은 0.9607이다.
  - 감점한 두 차원(Clarity, Testability)에 구간 하단값 0.75를 넣으면 0.8571이고, Traceability까지 세 차원에 넣어도 0.8000이다. 두 경우 모두 Tier M 기준 0.80 이상이므로 판정은 바뀌지 않는다.

## Defects Found

번호 규칙: 1회차 번호(D1~D17), 2회차 번호(N1~N5), 3회차 번호(N6~N10)는 아래 Regression Check에서만 쓰고, 이번에 새로 찾은 결함은 N11부터 적는다. 새 결함 두 건은 모두 minor·optional이고 run 단계 진입을 막지 않는다.

N11. **REAL-HANDLER-400-BODY-UNBOUND**
- **위치**: plan.md:L87(실제 처리기의 400 본문), acceptance.md:L26(가짜 서버의 같은 본문), :L105, :L107(AC-007 Then 1·3), spec-compact.md:L49, plan.md:L300(§E의 AC-007 행). 3회차 N8 처방 4번이 반영되지 않고 남은 부분이다.
- **문제**:
  - plan.md:87은 고른 모델 저장의 400 본문을 두 경우(바뀐 행이 없을 때, 이름 규칙에 맞지 않을 때) 모두 `{"error":"고를 수 없는 모델이에요."}`로 정하고, 지시문용 `invalid()`(`runtime/node/prompts.ts:12`)를 쓰지 말라고 적었다.
  - 이 본문을 확인하는 곳은 AC-001의 헤드리스 브라우저 확인뿐이다(acceptance.md:26, :36). 그 확인은 손으로 쓴 가짜 `/api/prompts` 서버를 쓰므로(:13), 실제 처리기가 무엇을 돌려주는지는 보지 않는다.
  - 실제 처리기를 부르는 AC-007은 상태 코드와 행만 본다. Then 1(:105)은 "400이고, A의 행은 그대로다", Then 3(:107)은 "400이고, B의 행은 생기지 않는다"이다. 저장 본문 사례는 `evil`, `strong`(+`owner`), `auto`뿐이고(:99-101), 이름 규칙을 어긴 이름으로 저장하는 경우는 어떤 인수 기준에도 없다.
  - 그래서 지금 PATCH 처리기의 모양(본문 검사 실패 → `invalid()`, `prompts.ts:33-34`)을 따라 바뀐 행이 없을 때도 `invalid()`를 돌려주는 구현이 15개 인수 기준을 모두 통과한다. 화면은 응답의 `error`를 그대로 보이므로(`app/api-client.ts:15`, `app/prompt-settings.tsx:95`), 관리자가 화면을 연 사이에 목록을 줄여 바뀐 행이 없는 400이 나면 "AI 모델" 아래 줄에 지시문 길이 안내가 뜬다. plan.md:87이 막으려던 바로 그 결과다.
  - REQ-009(spec.md:160)는 400만 말하고 문구는 정하지 않으므로 요구사항을 어긴 것은 아니다. progress.md:36은 AC-007을 바꾸지 않았다고 적었고, 3회차가 N8을 optional로 분류했으므로 그 선택은 오케스트레이터의 재량 안에 있다. 이 결함은 그 선택 뒤에 남은 검증의 빈틈을 기록한 것이다.
- **Severity**: minor. **Class**: optional.
- **Required fix** (둘 가운데 하나):
  1. SPEC을 고치는 길(manager-spec):
     - acceptance.md:105를 "400이고, 응답 본문을 JSON으로 읽은 값은 `{"error":"고를 수 없는 모델이에요."}`다. A의 행은 그대로다."로, :107을 "400이고, 응답 본문은 1과 같다. B의 행은 생기지 않는다."로 바꾼다.
     - 이름 규칙 분기까지 가르려면 When 6 "A가 `{model: "bad name"}`을 저장한다"와 Then 6 "400이고, 응답 본문은 1과 같으며, A의 행은 그대로다"를 더한다. 5번 뒤에 두므로 Then 5의 기대값(`strong`)은 바뀌지 않는다.
     - spec-compact.md:49와 plan.md:300(§E의 AC-007 행에 "400과 그 본문")에도 옮긴다.
     - acceptance.md와 plan.md가 바뀌므로 해시가 달라져 Plan Audit Gate가 다시 돈다. 그때 다시 볼 범위는 이 변경분으로 좁힐 수 있다.
  2. SPEC을 그대로 두는 길: run 단계 위임 지시(manager-develop 지시문 Section D)에 다음을 적는다. "고른 모델 저장의 400 응답 본문은 두 경우 모두 `{"error":"고를 수 없는 모델이에요."}`다. 지시문용 `invalid()`를 쓰지 않는다. AC-ASSIST-003-007 DB 시험에서 When 1·3의 응답 본문과, `{model:"bad name"}` 저장의 400과 본문을 함께 확인한다." 계획 산출물이 바뀌지 않으므로 Gate를 다시 돌리지 않아도 된다.
- **run 단계 진입 차단 여부**: 막지 않는다.

N12. **COMPACT-AC001-SCOPE-QUALIFIER**
- **위치**: spec-compact.md:L43(AC-001 요약의 Then). 원본은 acceptance.md:L30.
- **문제**:
  - 0.1.3에서 요약본 When에 가짜 서버 목록 `["strong","auto"]`가 들어갔는데(N6 반영), 같은 줄 Then은 "고를 수 있는 모델 `["auto","strong"]`(이 순서)과 지금 쓰일 모델 `auto`"를 한정어 없이 적는다.
  - 원본 acceptance.md:30은 이 값이 "설정 응답(스크립트가 쓰고 앱이 읽은 값)"이라고 밝혀 가짜 서버의 목록과 구별된다. 요약본에는 이 한정어가 없어, 한 줄 안에서 두 순서가 서로 어긋나 보인다.
  - 요약본만 읽고 가짜 서버를 만드는 사람이 Then의 순서를 따르면 첫 항목이 `auto`가 되어 N6에서 고친 구별력이 사라진다. 원본을 보면 뜻이 하나로 정해지므로 위험은 작다.
  - 0.1.3 변경분이 새로 만든 어긋남이다. 0.1.2 요약본에서는 가짜 서버 목록과 Then의 목록이 모두 `["auto","strong"]`이었다(사본 spec-compact.md에서 grep으로 확인).
- **Severity**: minor. **Class**: optional.
- **Required fix**: spec-compact.md:43 Then의 "고를 수 있는 모델 `["auto","strong"]`(이 순서)과"를 "설정 응답(스크립트가 쓰고 앱이 읽은 값)의 고를 수 있는 모델 `["auto","strong"]`(이 순서)과"로 바꾼다. 고치는 주체는 manager-spec이다. `spec-workflow.md` § Report Persistence에 적힌 해시 대상(`acceptance.md`, `design.md`, `plan.md`, `research.md`, `spec.md`, `tasks.md`)에 spec-compact.md는 없으므로, 이 줄만 고치면 Gate 판정의 해시 조건은 바뀌지 않는다.
- **run 단계 진입 차단 여부**: 막지 않는다.

참고(결함 아님, 조치 불필요):
- **I-1**(이어짐): REQ-008(spec.md:156)은 **While** 안에 계기를 품은 복합절인데, 제목 표기는 `[State-driven]` 하나다(:154). REQ-012는 복합절에 `[Where + Event-driven]`을 쓴다(:172). 표기만의 차이이고 lint 결과는 없다.
- **I-2**(이어짐): 읽을 때의 규칙(REQ-010, spec.md:166)은 이름 규칙만 다시 적용하고, 20개 상한과 중복 제거는 말하지 않는다. 모델을 정하는 동작에는 차이가 없다.
- **I-3**(이어짐): plan.md:97은 860px 이하 상세 보기에서 안내 줄도 숨긴다고 하지만, AC-001(acceptance.md:37)은 고르기만 본다. REQ-008의 괄호는 고르기에 대한 조건이므로 결함으로 보지 않는다.
- **I-4**(바뀜): progress.md §E.1에 오케스트레이터 기록(`:40`)과 `plan_complete_at`·`plan_status: audit-ready`(`:41-42`)가 이번 Gate 감사보다 먼저 들어갔다. `:40`은 자기가 돌린 점검(lint, REQ·AC 수, 요약본 일치)만 적고 0.1.3에 대한 감사 판정을 주장하지 않으므로 결함이 아니다. 다만 `:40`의 "리뷰 보고서 세 개는 이 폴더의 … 로 옮겼고"는 실제로는 복사다. 원본이 `.moai/reports/plan-audit/`에 그대로 있고(`.gitignore:83`으로 추적되지 않음), `cmp`로 세 쌍 모두 같다.
- **I-5**(새로): REQ-008의 "(지금 쓰일 모델)"은 화면이 마지막으로 받은 `models.selected`로 읽힌다. 관리자가 화면을 연 사이에 목록을 바꾸면 서버가 지금 정할 모델과 다를 수 있지만, 생성 때마다 서버가 모델을 다시 정하므로(REQ-010, spec.md:166) 되돌릴 값은 표시에만 영향을 준다. 이 경로의 400 문구는 N11과 이어진다.
- **I-6**(새로): N8 처방 2번(가짜 서버의 400 본문)은 공통 전제 :13이 아니라 AC-001 When :26에 들어갔다. 400을 돌려주는 장면은 AC-001에만 있고, :13은 여전히 "PATCH에 200이나 400"을 적으므로 효과는 같다.

## Regression Check

**3회차 결함 N6~N10**

| 결함 | 3회차 내용(심각도, 등급) | 상태 | 근거(현재 줄 번호) |
|---|---|---|---|
| N6 | 처음 선택 표시와 되돌릴 값을 첫 항목과 구별하지 못함(minor, blocking) | 해소 | 가짜 서버 목록이 `["strong","auto"]`(첫 항목 `strong`)이고 지금 쓰일 모델은 `auto`다(acceptance.md:26). 처방대로 Then 기대값은 그대로다(:33 `auto`, :34 `{"model":"strong"}`, :35 `strong`, :36 `auto`). 첫 항목을 선택해 보이는 구현은 :33에서 `strong`을 보여 떨어진다. 첫 항목으로 되돌리는 구현과 되돌리지 않는 구현은 :36에서 `strong`을 보여 떨어진다. 처방 1번의 까닭 문장이 :26에 있고, plan.md:102와 spec-compact.md:43의 When도 같은 순서다. 2회차 기준에 따라 바른 구현을 떨어뜨리지 않는지도 확인했다. 기대값이 모두 그대로이므로 바른 구현은 계속 통과한다. |
| N7 | "아래" 판정이 REQ-008의 "바로 아래"보다 약함(minor, optional) | 해소 | acceptance.md:15와 spec-compact.md:41에 "그 차이(줄의 `top` − 고르기의 `bottom`)가 48px 이하"가 더해졌다. HEAD에서 CSS를 다시 읽었다. `.study-message`의 위 여백 13px(`app/globals.css:347`), `.form-error`는 여백 없음(`:139`, `p`의 여백 0은 `:30`), grid 간격 18px(`:408`), 안내 문단의 전체 폭(`:409`)이다. plan.md:95-96이 정한 배치에서 둘 사이는 0px, 13px, 18px, 31px(18+13) 가운데 하나이므로 48px 기준은 바른 구현을 떨어뜨리지 않는다. plan.md에는 "아래" 판정 문장이 따로 없고 인수 기준을 따르므로 어긋남도 없다. |
| N8 | 고른 모델 저장의 400 문구가 정해지지 않음(minor, optional) | 부분 해소(남은 부분은 N11) | 처방 1번: plan.md:87에 본문 `{"error":"고를 수 없는 모델이에요."}`와 `invalid()` 금지가 들어갔다. 인용한 코드(`prompts.ts:12`, `:33`, `api-client.ts:15`, `prompt-settings.tsx:95`)는 HEAD와 맞다. 처방 2번: 본문이 AC-001 When :26에 들어갔다(I-6). 처방 3번: :36이 `role="alert"` 줄의 글자 `고를 수 없는 모델이에요.`와 `role="status"` 줄이 없는지를 본다. 이 화면의 다른 `role="status"`는 불러오는 중 자리표시(`prompt-settings.tsx:130`)뿐인데, 설정을 받기 전(`:127`)에만 그려지므로 이 확인을 흐리지 않는다. plan.md:102-103, :352와 spec-compact.md:43도 맞다. 처방 4번(AC-007 Then 1·3의 본문 확인, spec-compact.md:49)은 반영되지 않았다(progress.md:36). N8은 optional이었으므로 반영 범위는 오케스트레이터의 재량이고, Retry Loop Contract의 "풀리지 않은 결함은 FAIL"은 blocking 결함에 대한 규정이므로 여기에 적용하지 않는다. 남은 빈틈은 N11로 다시 적었다. |
| N9 | 되돌릴 대상 "저장되어 있던 모델"이 용어 풀이에 없음(minor, optional) | 해소 | spec.md:156과 spec-compact.md:24가 "선택을 고르기 전의 모델(지금 쓰일 모델)로"로 바뀌었고, 두 파일의 REQ 본문 15개가 같다(`diff` 종료 코드 0). "지금 쓰일 모델"은 spec.md:43에 정의된 용어다. plan.md:96, :349도 같은 말을 쓴다. 옛 문구 "저장되어 있던"은 HISTORY(:26, :27)에만 남는다. 처방이 plan.md에 제안한 "고르기 전의 값"보다 REQ와 같은 말을 쓴 쪽이 낫다. |
| N10 | `send` 인용이 되돌리기까지 덮는 것처럼 읽힘(minor, optional) | 해소 | plan.md:96에서 "(`send`의 방식, `:86-99`)"가 "서버 안내를 보이고" 바로 뒤로 옮겨졌고, "선택을 되돌리는 것은 `send`에 없는 새 동작이다."가 더해졌다. HEAD의 `send`(`app/prompt-settings.tsx:86-99`)는 실패하면 결과 줄에 서버 문구를 넣을 뿐(`:95`) 아무것도 되돌리지 않는다. |

**2회차 결함 N1~N5** (되살아난 것 없음)

| 결함 | 2회차 내용(심각도, 등급) | 상태 | 근거(현재 줄 번호) |
|---|---|---|---|
| N1 | 화면에서 고르는 단계와 저장 요청을 검증하지 않음(minor, blocking) | 해소 유지(강화) | REQ-008(spec.md:156)과 AC-001의 고르는 두 장면(acceptance.md:26, :33-36). 이번에 처음 선택 표시와 되돌릴 값까지 가른다(N6). |
| N2 | REQ-004 "이름 모름" 분기에 인수 기준 없음(minor, blocking) | 해소 유지 | REQ-004(spec.md:138), AC-002 When 5·Then 5(acceptance.md:48, :54). 이번 변경분에 들어 있지 않다. |
| N3 | 중복 제거 방향을 가르지 못함(minor, optional) | 해소 유지 | AC-005 When 1·Then 1(acceptance.md:81, :84). 변경 없음. |
| N4 | 일부만 잘못된 목록의 규칙이 SPEC 본문에 없음(minor, optional) | 해소 유지 | REQ-010(spec.md:166), 용어 "허용 모델 목록"(:41), AC-014 4번. 줄 번호만 한 줄 밀렸다. |
| N5 | AC-002 Then 3에 판정 문구 없음(minor, optional) | 해소 유지 | acceptance.md:52. 변경 없음. |

**1회차 결함 D1~D17** (되살아난 것 없음)

| 결함 | 1회차 내용(심각도, 등급) | 상태 | 근거(현재 줄 번호) |
|---|---|---|---|
| D1 | REQ-005·010·011에서 shall 뒤에 법조동사 없는 문장이 붙음(critical, blocking) | 해소 유지 | 15개 REQ 모두 마지막 표시 뒤에 마침표만 남는다. 이번에 바뀐 REQ-008(spec.md:156)도 같다. |
| D2 | 860px 이하 표시 조건이 REQ-008과 AC-001에서 어긋남(major, blocking) | 해소 유지 | REQ-008의 괄호가 그대로다(spec.md:156). AC-001 :37, plan.md:97, `app/globals.css:419-422`(HEAD에서 다시 읽음)와 맞다. |
| D3 | 다시 시도 경로를 검증하지 않음(major, blocking) | 해소 유지 | AC-013(acceptance.md:178, :181). 변경 없음. |
| D4 | 이름 정리를 검증하지 않음(minor, blocking) | 해소 유지 | AC-005(:81, :84), 경계 상황 :211. 변경 없음. |
| D5 | REQ-004의 보기 출력과 경계 상황이 모순됨(minor, blocking) | 해소 유지 | REQ-004(spec.md:138), 경계 상황 :220, plan.md:71. 변경 없음. |
| D6 | 사진 모델 규칙과 AI 꺼짐 규칙이 충돌함(minor, blocking) | 해소 유지 | REQ-012(spec.md:174), REQ-013(:180). 변경 없음. |
| D7 | 목록을 정할 수 없는 계정의 사진 작업을 검증하지 않음(minor, blocking) | 해소 유지 | AC-014(acceptance.md:186, :190, :195). 변경 없음. |
| D8 | 설정 응답의 모양이 정해지지 않음(minor, optional) | 해소 유지 | REQ-007(spec.md:152), plan.md:86. 변경 없음. |
| D9 | REQ에 없는 출력을 AC가 확인함(minor, optional) | 해소 유지 | REQ-003(spec.md:134), AC-005 Then 1(:84). |
| D10 | 읽기 요청의 401이 REQ에 없음(minor, optional) | 해소 유지 | REQ-007(spec.md:152), AC-007 Then 4(:108). |
| D11 | 추적표의 REQ-001 행에 AC-015가 빠짐(minor, optional) | 해소 유지 | 추적표 :245에 AC-015가 있고, 짝 37개가 양방향으로 일치한다. |
| D12 | 판단이 필요한 안내 문구 세 곳(minor, optional) | 해소 유지 | AC-008 표(:118-127), :92, :84. 변경 없음. |
| D13 | 스크립트 출력에 비밀 값이 없는지 검증하지 않음(minor, optional) | 해소 유지 | AC-009 f(:141). 변경 없음. |
| D14 | 고르기를 보일지 사람이 손으로만 확인함(minor, optional) | 대안 처리 수용 유지 | 헤드리스 브라우저 확인(acceptance.md:12-17, plan.md:99-104). 이번에 기대값의 구별(N6)과 "아래" 상한(N7)이 더해졌다. |
| D15 | 고르기 안내 줄의 자리가 정해지지 않음(minor, optional) | 해소 유지 | plan.md:96과 A12(:440). `send` 인용의 범위는 N10으로 바로잡혔다. |
| D16 | `related_specs`가 표준 칸이 아님(info, optional) | 그대로 둠, 수용 유지 | spec.md:15. |
| D17 | 참조하는 SPEC이 `draft` 상태(info, optional) | 조치 없음, 수용 유지 | SPEC-ASSIST-001·002 모두 지금도 `draft`다. |

**정체 판단**: 세 회차 넘게 같은 모양으로 남은 결함은 없다. 3회차의 유일한 blocking 결함 N6이 풀렸다. N11은 3회차 N8에서 반영되지 않은 부분이고, N12는 0.1.3 변경분이 새로 만든 어긋남이다.

## Testing-Level Assessment (moai-ref-testing-pyramid)

| 수준 | 인수 기준 | 판단 |
|---|---|---|
| 단위(순수 함수, 가짜 `fetch`) | AC-009 a~e, 규칙 모듈의 단위 시험 | 적절하다. 이번 변경분과 관계없다. |
| 스크립트 실행(`spawnSync`, PG18) | AC-002 1~3·5, AC-005 1, AC-006, AC-008, AC-009 f, AC-013 2 | 적절하다. 변경 없음. |
| DB 통합(PG18, 가짜 LiteLLM) | AC-001, AC-002 4, AC-003, 004, 005, 007, 010, 011, 013, 014 | 적절하다. 실제 처리기의 400 본문을 확인할 수 있는 유일한 수준인데, AC-007은 지금 상태 코드와 행만 본다(N11). 본문 확인을 더해도 같은 시험 안에서 끝난다. |
| 상태 확인 처리기(설정 읽기 대역 또는 시험 DB) | AC-012 | 적절하다. |
| 브라우저(헤드리스, 가짜 서버) | AC-001·004의 화면 부분 | 3회차의 빈틈이 메워졌다. 처음 선택 표시와 되돌릴 값을 가르고(N6), "아래"에 상한이 생겼으며(N7), 400 장면에서 오류 줄의 글자와 성공 줄이 없는지를 본다(N8). 가짜 서버의 400 본문이 plan.md:87의 실제 본문과 같게 정해졌다. |
| 컨테이너 스모크 | AC-015 | 적절하다. |

화면에서 서버까지의 흐름은 브라우저 확인(가짜 서버)과 DB 시험(실제 처리기)이 나눠 맡는다. 0.1.3에서 두 시험이 공유하는 약속이 응답 모양 `{prompts, models}`(plan.md:88)와 상태 코드에서 400 본문까지 늘었다. 다만 실제 처리기 쪽에서 그 본문을 확인하는 시험이 아직 없어, 약속의 한쪽만 검증된다(N11).

## Mechanical Checks Run (이번 감사, HEAD 3b6b993)

| 점검 | 명령 | 관측 |
|---|---|---|
| 작업 트리 상태 | `git rev-parse --short HEAD`, `git branch --show-current`, `git status --short` | `3b6b993`, `worktree-assistant-models`, 출력 없음 |
| SPEC 폴더 커밋 | `git log --oneline -3 -- .moai/specs/SPEC-ASSIST-003` | `3b6b993` 한 줄 |
| 3회차 이후 코드 변경 | `git diff --stat 3778d1a HEAD` | 파일 8개 모두 `.moai/specs/SPEC-ASSIST-003/` 아래, 1850줄 추가. 코드 파일 없음 |
| 0.1.2와의 차이 | 다섯 파일마다 `diff <사본> <현재>`의 변경 범위 줄 | spec `4c4 26a27 155c156`, plan `87c87 96c96 102,103c102,103 349c349 352c352`, acceptance `15c15 26c26 36c36`, compact `24c24 41c41 43c43`, progress `33c33,42` |
| 줄 수 | `wc -l` | 현재 245/441/261/93/54, 0.1.2 사본 244/441/261/93/45 |
| SPEC lint | `moai spec lint .moai/specs/SPEC-ASSIST-003/spec.md` | 종료 코드 0, "✓ No findings — all SPEC documents are valid" |
| REQ 번호 | `grep -n '^### REQ-' spec.md` | 15줄, 001~015 연속 |
| shall 표시 뒤 남는 글 | REQ 본문을 awk로 `\(shall( not)?\)` 기준으로 자름 | 15개 모두 `tail=[.]`, REQ-005·011은 표시 2개 |
| 프런트매터 | `sed -n '1,16p' spec.md`, `grep -nE '^(created_at\|updated_at\|labels\|spec_id):' spec.md` | 12칸 모두 있음, 별칭 grep 종료 코드 1 |
| Out of Scope | `grep -n '^### Out of Scope — '`, 소제목마다 `-` 항목 수(awk) | 8개, 항목 수 2/2/1/1/1/1/1/1 |
| 인수 기준 수 | `grep -c '^### AC-ASSIST-003-' acceptance.md` | 15(`:23`~`:199`) |
| 요약본 일치 | spec.md와 spec-compact.md에서 REQ 본문 15개를 뽑아 `diff` | 15 대 15, 종료 코드 0 |
| 추적 양방향 일치 | AC 제목의 짝과 추적표(:245-261)의 짝을 정렬해 `diff` | 37 대 37(REQ 짝 35, C 짝 2), 종료 코드 0, AC 없는 REQ 0개 |
| 옛 되돌리기 문구 | `grep -n -e '저장되어 있던' -e '저장된 값으로'` | spec.md:26, :27(HISTORY)만 |
| 되돌릴 대상 문구 | `grep -n '고르기 전의 모델'` | spec.md:156, spec-compact.md:24, plan.md:96, :349(그리고 HISTORY :27) |
| 목록 순서 | `["auto","strong"]`, `["strong","auto"]` grep | 가짜 서버 `["strong","auto"]`: plan.md:102, acceptance.md:26, spec-compact.md:43. 설정 응답 `["auto","strong"]`: acceptance.md:30, spec-compact.md:43 |
| 400 본문과 글자 | `{"error":"…"}`와 `고를 수 없는 모델이에요` grep | 본문: plan.md:87, :102, acceptance.md:26, spec-compact.md:43. 글자: acceptance.md:36, plan.md:103, :352, spec-compact.md:43. spec.md에는 없음 |
| 48px | `grep -n '48px'` | acceptance.md:15, spec-compact.md:41, progress.md:35 |
| 저장 본문 사례 | `grep -n '{model'` acceptance.md, spec-compact.md | acceptance.md:99-101(`evil`, `strong`+`owner`, `auto`), spec-compact.md:49. 이름 규칙을 어긴 이름 없음 |
| 0.1.2 요약본 | 사본 spec-compact.md에서 목록 grep | 가짜 서버 `["auto","strong"]`, `["strong"]`, Then `["auto","strong"]`(이 순서) |
| D7 참조 | `grep -Eoh 'SPEC-([A-Z][A-Z0-9]+-)+[0-9]+'`, 각 SPEC에 `grep '^status:'` | ASSIST-001 draft, ASSIST-002 draft, ASSIST-003 draft, INFRA-001 completed |
| D8 | spec·plan·acceptance에 `grep -c syscall` | 0 / 0 / 0 |
| MP-7 | `ls research.md`, `grep -n '\[NEEDS CLARIFICATION'`(plan, spec, acceptance) | research.md 없음, 세 파일 모두 종료 코드 1 |
| 교차 모델 설정 | `grep -rn audit_model .moai/config/` | 종료 코드 1, 출력 없음 |
| 보고서 사본 | `git check-ignore -v`, `cmp` 세 쌍 | `.gitignore:83:.moai/reports/plan-audit/*.md`, review-1~3 사본 모두 같음 |
| 점수 계산 | node로 조화평균 계산 | 이번 0.9744, Testability 0.90일 때 0.9607, 두 차원 하단 0.8571, 세 차원 하단 0.8000, 3회차 다시 계산 0.9487 |

코드 인용을 확인한 위치(HEAD `3b6b993`, 3회차의 `3778d1a`와 코드가 같음):
- `runtime/node/prompts.ts:10-12`(`invalid()`의 문구는 `지시문을 1~${promptLimit}자로 입력해 주세요.`, 400), `:30-34`(`readBody(request, 30000)`, 본문 검사 실패 → `invalid()`), `:41`
- `app/api-client.ts:13-15`(응답의 `error`를 그대로 `RequestError`에 담음)
- `app/prompt-settings.tsx:43`, `:86-99`(성공 문구 `:93`, 실패 `:95`, 되돌리기 없음), `:127-131`(설정을 받기 전에만 그리는 `role="alert"`·`role="status"`), `:143-144`, `:172`
- `app/globals.css:30`, `:139`, `:347`, `:408`, `:409`, `:414`, `:419-422`

## Gaps and Residual Risk

**검증하지 않은 것**
- **헤드리스 브라우저 확인, DB 시험, `docker build`**: 실행하지 않았다. 계획 단계 감사의 범위 밖이다.
- **판단의 근거**: N6과 N7의 해소 판단은 문서의 기대값, `<select>`의 표준 동작, CSS 상자 계산에 근거한다. N11의 "`invalid()`를 다시 쓰는 구현이 15개 기준을 모두 통과한다"는 인수 기준 문장을 읽고 내린 판단이다. 어느 쪽도 해당 구현을 만들어 시험을 돌려 본 것은 아니다.
- **교차 모델 감사**: `audit_model` 설정이 없어 codex와 GLM의 의견은 받지 않았다.
- **0.1.2 사본의 출처**: 사본이 3회차 감사 때의 문서와 같은지는 줄 수가 3회차 보고서의 줄 수와 같은 것으로만 확인했다.
- **해시 대상 목록**: N12의 "spec-compact.md는 해시 대상이 아니다"는 `spec-workflow.md` § Report Persistence의 기술을 따른 것이다. 그 목록을 구현한 Go 코드는 이 저장소에 없어 직접 읽지 않았다.

**남은 위험**
- **가짜 서버와 실제 처리기의 약속**: 400 본문이 문서로는 맞춰졌지만, 실제 처리기의 본문을 보는 시험이 없다(N11). run 단계에서 위임 지시로 막지 않으면 잘못된 문구가 시험을 통과할 수 있다.
- **관리자 동시 변경**: 화면을 연 사이에 관리자가 목록을 줄이면, 바뀐 행이 없는 400이 화면에서 실제로 난다. 그때 보이는 문구가 맞는지는 N11에 달려 있다(I-5).
- **헤드리스 확인의 재현성**: CI에서 돌지 않고, 결과 파일은 git이 추적하지 않는 폴더에 남는다(plan.md:104). run 단계에서는 결과 파일의 `checks=N failed=0` 줄을 증거로 남겨야 한다.
- **코드 인용의 유효 기간**: 코드 인용은 HEAD `3b6b993` 기준이다. run 전에 main이 움직이면 인용이 어긋날 수 있다.

## Recommendation

1. **판정 PASS의 근거**:
   - 필수 항목 MP-1·2·3·5·6·7이 PASS이고, MP-4는 해당 없음이라 자동 통과다.
   - 점수 0.97이 Tier M 기준 0.80 이상이다. 가장 엄한 구간 해석에서도 0.80이다.
   - 3회차의 유일한 blocking 결함 N6이 풀렸고, N7·N9·N10도 처방대로 풀렸다. N8은 optional 결함의 일부만 반영되었고, 남은 부분은 optional N11로 다시 적었다.
   - 2회차 N1~N5와 1회차 D1~D17 가운데 되살아난 것은 없다. 점수가 0.95에서 0.97로 올랐으므로 STOP 신호도 없다.
2. **이번 판정의 위치**: 이번 감사는 run 단계 Plan Audit Gate이며 계획 단계 반복 상한(3회)에 더해지지 않는다. 계획 산출물(spec.md, plan.md, acceptance.md)이 다시 바뀌지 않는 한 이 PASS가 Gate 건너뛰기 조건의 판정으로 남는다.
3. **Implementation Kickoff Approval은 그대로 필수다**. 이번 PASS는 실행 승인을 대신하지 않는다.
4. **N11은 optional이다**. 둘 가운데 하나를 권한다.
   - manager-spec이 AC-007 Then 1·3에 본문 확인을 더한다(선택으로 `{model:"bad name"}` 경우도). 해시가 바뀌므로 Gate가 다시 돌고, 다시 볼 범위는 그 변경분으로 좁힐 수 있다.
   - SPEC은 그대로 두고, run 단계 위임 지시의 Section D에 400 본문과 `invalid()` 금지, AC-007 DB 시험에서의 본문 확인을 적는다. manager-develop은 acceptance.md 본문을 고칠 수 없지만, 시험 코드에 확인을 더하는 일은 할 수 있다. 이 길은 Gate를 다시 돌리지 않는다.
5. **N12는 한 줄 수정이다**. spec-compact.md:43 Then에 "설정 응답(스크립트가 쓰고 앱이 읽은 값)의"를 더한다. 고치는 주체는 manager-spec이다. N11을 SPEC 쪽에서 고친다면 같은 차례에 함께 고친다.
6. **progress.md 기록**: 오케스트레이터가 §E.1에 이번 Gate 판정(PASS, 0.97, 이 보고서 경로)을 더한다. 그때 `:40`의 "옮겼고"를 "복사했고"로 바로잡으면 기록이 사실과 맞는다(I-4). 이전 보고서처럼 SPEC 폴더에 이 보고서의 사본을 둘지는 오케스트레이터가 정한다.
7. **run 단계 준비**: 헤드리스 브라우저 확인 전에 plan.md §B.3 U6의 도구 준비를 확인한다. M3의 끝난 조건(plan.md:352)이 0.1.3의 400 장면 확인을 모두 담고 있으므로, 결과 파일의 PASS 줄을 그 조건과 하나씩 맞춰 본다.
