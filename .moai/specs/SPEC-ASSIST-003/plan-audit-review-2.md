# SPEC Review Report: SPEC-ASSIST-003
Iteration: 2/3
Verdict: PASS
Overall Score: 0.90

Reasoning context ignored per M1 Context Isolation. 요청에는 작성자의 판단 근거가 없었다. 읽은 것은 SPEC 산출물과 1회차 보고서뿐이다.

- **감사 대상**: 작업 트리 `.claude/worktrees/assistant-models`, 브랜치 `worktree-assistant-models`, HEAD `3778d1a`. 코드 인용은 이 트리에서 다시 읽어 확인했다.
- **Tier**: M(`spec.md:14`). 통과 기준은 0.80이다.
- **읽은 파일**: `spec.md`(243줄), `plan.md`(439), `acceptance.md`(254), `spec-compact.md`(93), `progress.md`(39), 1회차 보고서 `SPEC-ASSIST-003-review-1.md`(275).
- **감사 범위**: 1회차 결함 D1~D17이 풀렸는지 확인하고, 이번 수정이 들어간 줄에 새 결함이 생겼는지 본다.
- **교차 모델 감사**: 부르지 않았다. `.moai/config/`에 `audit_model` 키가 없다(`grep -rn audit_model .moai/config/` 종료 코드 1, 출력 없음). Claude 단독 감사다.
- **1회차 원문과의 비교**: SPEC 폴더가 git에 추적되지 않아(`git status`에 `?? .moai/specs/SPEC-ASSIST-003/`) 1회차 원문과 diff할 수 없었다. 1회차 문구는 1회차 보고서의 인용으로 확인했다.

## Must-Pass Results

- [PASS] **MP-1 REQ 번호**: REQ-ASSIST-003-001~015가 `spec.md:120`, `:124`, `:130`, `:134`, `:138`, `:142`, `:148`, `:152`, `:156`, `:162`, `:166`, `:170`, `:176`, `:180`, `:184`에 빠짐과 중복 없이 세 자리 번호로 이어진다.
- [PASS] **MP-2 GEARS 형식** (요구사항 계층에서 판정):
  - 15개 모두 다섯 패턴 가운데 하나다.
    - Ubiquitous: 001(`:122`)
    - State-driven: 002·008·013(`:126`, `:154`, `:178`)
    - Event-driven: 003·004·007·009·010·014·015(`:132`, `:136`, `:150`, `:158`, `:164`, `:182`, `:186`)
    - Unwanted: 005·011(`:140`, `:168`)
    - Where: 006(`:144`)
    - Where + When: 012(`:172`)
  - 1회차에 MP-2를 떨어뜨린 결함은 남아 있지 않다. 그 결함은 shall 표시 뒤에 법조동사 없는 문장이 붙은 것이었다. 각 REQ 본문을 `\(shall( not)?\)` 기준으로 잘라 보면, 15개 모두 마지막 표시 뒤에 마침표 하나만 남는다.
  - REQ-005·011은 조건이 붙은 금지(shall not)와 그때 지켜야 할 의무(shall)를 한 문장으로 잇는다. 1회차와 같은 기준으로 Unwanted로 본다.
  - 인수 기준의 Given-When-Then은 검증 계층의 정상 형식이므로 여기서 평가하지 않았다. `moai spec lint`는 종료 코드 0, 결과 없음이다.
- [PASS] **MP-3 프런트매터**: 필수 12개 칸이 `spec.md:2-13`에 모두 있다.
  - `id: SPEC-ASSIST-003`, `title`(따옴표 문자열), `version: "0.1.1"`(따옴표 semver), `status: draft`
  - `created: 2026-12-04`, `updated: 2026-12-04`, `author: antam2010`, `priority: P2`
  - `phase: "v0.4.0 target"`(단계 이름이 아닌 릴리스 대상), `module`(문자열), `lifecycle: spec-anchored`, `tags`(쉼표 문자열)
  - 거절되는 별칭(`created_at`, `updated_at`, `labels`, `spec_id`)은 없다. `tier: M`(`:14`)은 선택 칸이다.
- [N/A] **MP-4 언어 중립성**: TypeScript·Node 단일 스택 프로젝트의 기능 SPEC이며 템플릿용 내용이 아니다. 자동 통과.
- [PASS] **MP-5 교차 SPEC 정합(D7)**: BLOCKING도 SHOULD도 없다.
  - 참조하는 SPEC과 상태는 다음과 같다.
    - SPEC-ASSIST-001: `draft`
    - SPEC-ASSIST-002: `draft`
    - SPEC-INFRA-001: `completed`(plan.md에서만 참조)
    - 이 SPEC 자신
  - retired·superseded·archived 상태인 SPEC도, 존재하지 않는 SPEC도 없다.
- [PASS] **MP-6 교차 플랫폼(D8)**: `syscall`은 spec.md·plan.md·acceptance.md 어디에도 없다(0/0/0). 자동 통과.
- [PASS] **MP-7 확인 필요 표시**: research.md가 없고(Tier M), plan.md에서 `\[NEEDS CLARIFICATION`을 찾으면 종료 코드 1(일치 없음)이다.

## Category Scores

| 차원 | 점수 | 루브릭 구간 | 근거 |
|---|---|---|---|
| Clarity | 0.90 | 0.75~1.0 구간의 위쪽 | 1회차의 모순 네 건(D2, D5, D6, D8)이 풀렸다(spec.md:154, :136, :172, :150). 남은 모호함은 하나다. REQ-011의 "읽을 수 없을 때"(spec.md:168)가 일부만 잘못된 목록을 어떻게 다룰지 SPEC 본문에서 정하지 않는다(N4). plan.md:33·:46이 일관되게 풀어 주므로, 엔지니어마다 다르게 읽을 위험은 작다. |
| Completeness | 1.00 | 1.0 | 프런트매터 12칸(spec.md:2-13), HISTORY(`:20`), 개요와 배경(§1, `:27`), 결정과 전제(§2, `:59`), 요구사항(§3, `:114`), 제약(§4, `:188`)이 있다. 제외 범위(§5, `:200`)에는 `### Out of Scope — …` 소제목 여덟 개(`:204-234`)가 있고 각각 `-` 항목을 담는다. 인수 기준 15개(acceptance.md:23-200)와 완료 정의(`:227`)도 있다. |
| Testability | 0.85 | 0.75~1.0 구간 | 1회차에 판단이 필요하던 문구 세 곳이 부분 문자열로 바뀌었다(acceptance.md:79, :87, :113-122). 화면 확인도 보임과 숨김을 `getBoundingClientRect()` 크기로 기계적으로 판정한다(:15). 남은 감점은 두 가지다. AC-002 Then 3의 "기본 모델을 쓴다는 사실"(:48)에 판정 문구가 없다(N5). AC-005 1의 입력은 중복 제거 방향을 가르지 못한다(N3). |
| Traceability | 0.85 | 0.75~1.0 구간 | 인수 기준 제목에서 뽑은 (REQ, AC) 짝 34개가 추적표(:236-254)의 짝 34개와 정확히 같다. AC가 없는 REQ는 없다. C-12·C-14는 AC-015에 이어진다. 감점은 두 가지다. REQ-009의 계기인 "사용자가 고르면"을 화면에서 검증하지 않아, AC-001과의 연결이 API 수준에 그친다(N1). REQ-004의 "`LITELLM_MODEL` 없음" 분기에는 묶인 AC가 없다(N2). |

- **조화평균**: 4 / (1/0.90 + 1/1.00 + 1/0.85 + 1/0.85) = 0.896이고, 둘째 자리로 반올림해 0.90이다.
- **STOP 판단**: 1회차 0.78(다시 계산하면 0.783)보다 높으므로 STOP 신호는 없다.
- **해석에 따른 영향**: 감점한 세 차원에 각 구간의 하단값 0.75를 그대로 넣어도 조화평균은 0.80이다. 어느 경우든 Tier M 기준 이상이라 판정은 바뀌지 않는다.

## Defects Found

번호 규칙: 1회차 번호(D1~D17)는 아래 Regression Check에서만 쓰고, 이번 회차에 새로 찾은 결함은 N 번호로 적는다. 심각도 순서로 늘어놓았다.

N1. **PICKER-SAVE-PATH-UNVERIFIED**
- **위치**: spec.md:L158(REQ-009의 계기 "사용자가 "AI 모델"에서 모델을 고르면"), acceptance.md:L26, :L33, :L35(AC-001), plan.md:L95, :L101.
- **문제**:
  - REQ-009의 서버 동작은 API 수준에서 검증된다(AC-001 Then `:31`, AC-007).
  - 화면에서 실제로 모델을 고르는 단계는 어느 인수 기준도 수행하지 않는다.
    - 헤드리스 브라우저 확인은 가짜 서버가 "`strong`을 고른 뒤의 설정 응답"을 처음부터 돌려주는 화면만 연다(acceptance.md:26).
    - plan.md:101의 장면 목록에도 고르는 장면이 없다.
  - 그래서 다음과 같은 구현도 인수 기준 15개를 모두 통과한다. 어느 쪽이든 사용자의 선택은 저장되지 않는다.
    - 고르기가 저장 요청을 보내지 않는 구현
    - `{model}`이 아닌 본문을 보내는 구현
  - 다른 시험도 이를 잡지 못한다. `.tsx`는 커버리지 범위 밖이고(`vitest.config.ts:25`), 저장소에는 DOM 시험 도구가 없다(plan.md:99).
  - plan.md:95가 설계한 저장 안내 줄과 실패 때 되돌리기도 검증되지 않는다.
  - 1회차 D7과 같은 기준을 적용했다. 그럴듯한 잘못된 구현이 모든 인수 기준을 통과하는 경우다.
  - 이번 수정이 화면 확인 범위를 새로 정한 줄(acceptance.md:26 둘째 문장, plan.md:101)에서 생겼다.
- **Severity**: minor. **Class**: blocking.
- **Required fix**:
  1. plan.md:101에 장면을 하나 더한다. "모델 2개, 지금 쓰일 모델 `auto`인 넓은 화면에서 `strong`을 고른다. 가짜 서버는 받은 요청을 기록하고, PATCH를 받으면 `strong`이 선택된 설정 응답을 돌려준다."
  2. AC-001 Then의 `:33` 뒤에 한 줄을 더한다. "헤드리스 브라우저 확인에서 `auto`가 선택된 "AI 모델"에서 `strong`을 고르면, 가짜 서버가 받은 `/api/prompts` PATCH 요청은 1회이고 본문은 `{"model":"strong"}`이며, 고르기 아래 `role="status"` 줄에 `저장했어요`가 보인다."
  3. 선택 사항: plan.md:95의 실패 처리를 확인하려면 가짜 서버가 PATCH에 400을 돌려주는 장면을 더한다. `role="alert"` 줄이 보이고 선택이 `auto`로 되돌아가는지 본다.
  4. spec-compact.md:43의 AC-001 요약에도 반영한다.

N2. **VIEW-NAME-UNKNOWN-BRANCH-UNTESTED**
- **위치**: spec.md:L136(REQ-004 "없으면 이 환경에서는 이름을 알 수 없다는 사실을 출력한다"), acceptance.md:L39, :L48, :L213, :L229, plan.md:L70, :L78.
- **문제**:
  - 이번 수정은 1회차 D5의 처방대로 이 분기를 REQ-004에 넣었다. 하지만 인수 기준은 "있으면" 분기만 확인한다.
    - AC-002의 Given은 자식 환경에 `LITELLM_MODEL=auto`만 넣는다(:39).
    - Then 3은 그 이름 `auto`를 확인한다(:48).
  - "없으면" 분기는 경계 상황 :213에만 있다. 완료 정의(:229)가 묶는 것은 인수 기준 15개뿐이다. 1회차 D4를 blocking으로 분류한 것과 같은 꼴이다.
  - `LITELLM_MODEL`이 없을 때 `undefined`나 빈 이름을 출력하는 구현도 모든 인수 기준을 통과한다.
  - 1회차 D5의 처방이 인수 기준 추가를 요구하지 않았으므로, 이 빈틈은 감사 쪽 누락에서 나왔다. 작성자가 처리를 잘못한 것은 아니다.
- **Severity**: minor. **Class**: blocking.
- **Required fix**:
  1. AC-002에 When 5를 더한다. "3과 같은 보기 명령을 자식 환경에 `LITELLM_*` 없이 실행한다."
  2. Then 5를 더한다. "종료 코드 0으로 끝나고, 출력에 `기본 모델`과 이름을 알 수 없다는 문구(예: `알 수 없어요`)가 있으며, `undefined`는 없다."
  3. 두 부분 문자열을 plan.md:78의 출력 문구 목록에 더한다.
  4. 경계 상황 :213이 AC-002의 5번을 가리키게 고치고, spec-compact.md:44에도 반영한다.

N3. **DEDUPE-DIRECTION-UNDISCRIMINATED**
- **위치**: spec.md:L132("같은 이름은 처음 것만 남긴다"), acceptance.md:L76, :L79, :L204, plan.md:L67.
- **문제**:
  - AC-005 1의 입력 `" auto , auto ,"`와 경계 상황 :204의 `" auto , auto ,strong "`은 중복 제거 방향을 가리지 못한다. 처음 것을 남기든 마지막 것을 남기든 결과가 같다. 중복된 두 이름이 붙어 있고 그 앞에 다른 이름이 없기 때문이다.
  - 목록의 첫 항목이 기본 선택이므로(spec.md:122), 중복을 어느 쪽에서 지우느냐에 따라 계정이 쓰는 모델이 바뀔 수 있다.
  - 이 입력은 1회차 D4의 처방을 그대로 옮긴 것이고, 처방 자체가 방향을 가리지 못했다(감사 쪽 누락).
  - 흔한 중복 제거 방식은 처음 것을 남기므로, 잘못 구현될 가능성은 낮다.
- **Severity**: minor. **Class**: optional.
- **Required fix**:
  1. AC-005 When 1의 입력을 `" auto , other , auto ,"`로 바꾼다.
  2. Then 1을 다음으로 바꾼다. "DB의 허용 모델 목록은 `auto`, `other` 순서이고 고른 모델은 비어 있으며, 출력에 `고른 모델을 지웠어요`가 있고, 생성 요청의 `model`은 `auto`다." 마지막 것을 남기는 구현은 목록이 `other`, `auto`가 되어 떨어진다. Then 2의 "목록의 첫 항목 `auto`"는 그대로 맞는다.
  3. 경계 상황 :204와 spec-compact.md:47도 맞춘다.

N4. **PARTIAL-INVALID-LIST-RULE-UNSTATED**
- **위치**: spec.md:L168(REQ-011 "허용 모델 목록이 비었거나 읽을 수 없을 때"), spec.md:L41(용어 "지금 쓰일 모델"), plan.md:L33, :L46, acceptance.md:L181.
- **문제**:
  - 맞는 이름과 규칙에 어긋난 이름이 섞인 행을 다루는 규칙은 plan.md:33·:46에만 있다. 어긋난 항목은 버리고, 남는 이름이 없을 때만 정할 수 없다고 본다.
  - spec.md의 용어 정의(:41)와 REQ-011(:168)은 이 경우를 정하지 않는다.
  - AC-014는 맞는 이름이 하나도 없는 행(`{}`, `{"bad name"}`)만 쓴다. 그래서 두 구현이 모두 통과한다.
    - 어긋난 항목만 버리는 구현
    - 행 전체를 읽을 수 없다고 보는 구현
  - 스크립트가 이름을 검사하므로(REQ-005), 이런 행은 DB를 직접 고쳤거나 나중에 이름 규칙이 바뀐 경우에만 생긴다.
- **Severity**: minor. **Class**: optional.
- **Required fix**: 다음 둘 중 하나를 하고, 바꾼 내용을 spec-compact.md에도 반영한다.
  - AC-014를 늘린다. Given에 계정 E의 행 `{"auto","bad name"}`을 더한다. Then에는 "E의 설정 응답은 고를 수 있는 모델 `["auto"]`, 지금 쓰일 모델 `auto`이고, E의 정리하기 생성 요청 `model`은 `auto`다"를 더한다.
  - 또는 spec.md:41의 용어 정의나 REQ-011에 "규칙에 맞지 않는 항목은 버리고, 남는 이름이 없을 때 정할 수 없다"를 적는다.

N5. **DEFAULT-VIEW-MESSAGE-NEEDS-JUDGMENT**
- **위치**: acceptance.md:L48(AC-002 Then 3), plan.md:L78.
- **문제**: Then 3은 이름 `auto`를 정확히 확인하지만, "기본 모델을 쓴다는 사실"이 출력에 담겼는지는 시험하는 사람이 판단해야 한다. plan.md:78의 출력 문구 목록에도 이 문구가 없다. 1회차 D12와 같은 종류다.
- **Severity**: minor. **Class**: optional.
- **Required fix**: Then 3에 부분 문자열(예: `기본 모델`)을 적고 plan.md:78에도 더한다. N2를 고칠 때 함께 하면 된다.

참고(결함 아님, 조치 불필요):
- **I1**: "목록 보기"와 "상세 보기"(spec.md:154)는 용어 정리(spec.md:33-45)에 없다. 그래도 일관되게 읽힌다.
  - acceptance.md:34가 상세 보기를 "지시문 하나를 연 상세 보기"로 정한다.
  - 코드는 `data-view`의 `list`·`detail`로 두 보기를 나눈다(`app/prompt-settings.tsx:143`).
- **I2**: REQ-013(spec.md:178)의 마지막 절은 금지문("켜지게 해서는 안 된다")인데 `(shall)`로 표시되어 있다. REQ-005·011은 금지에 `(shall not)`을 쓴다. 표기만의 차이이고 lint 결과는 없다.
- **I3**: REQ-004(spec.md:136)는 보기와 `--reset` 두 계기를 한 요구사항에 묶는다. 이번 수정 전부터 그랬고, 두 계기 모두 AC-002가 확인한다.
- **I4**: `scripts/create-user.mjs` 인용은 acceptance.md:199의 `:53-54`와 plan.md:64의 `:52-54` 모두 맞다. `:52`는 인자 해석, `:53`은 이메일 검사, `:54`는 `DATABASE_URL` 검사다.

## Regression Check

| 결함 | 1회차 내용(심각도, 등급) | 상태 | 근거 |
|---|---|---|---|
| D1 | REQ-005·010·011에서 shall 뒤에 법조동사 없는 문장이 붙음(critical, blocking) | 해소 | spec.md:140, :164, :168이 한 문장으로 끝난다. 15개 REQ 모두 마지막 shall 표시 뒤에 마침표만 남는다. |
| D2 | 860px 이하에서 고르기를 보이는 조건이 REQ-008과 AC-001에서 어긋남(major, blocking) | 해소 | REQ-008에 "(폭 860px 이하에서는 목록 보기에서만 보여 준다)"가 들어갔다(spec.md:154). AC-001은 목록 보기에서 보이는 것과 상세 보기에서 숨는 것을 모두 확인한다(acceptance.md:34). 설계는 plan.md:96과 `app/globals.css:419-422`다. |
| D3 | 다시 시도 경로를 검증하지 않음(major, blocking) | 해소 | AC-013 When 2에서 관리자가 목록을 바꾼 뒤 `action: "resume"`으로 다시 시도한다(acceptance.md:173). Then 2는 `model`이 `auto`이고 `strong`이 어디에도 없음을 확인한다(:176). 추적표는 :247, :252이고, 경로는 `runtime/assistant-service.ts:72-83`이다. |
| D4 | 이름 정리(공백, 빈 항목, 중복)를 검증하지 않음(minor, blocking) | 해소 | AC-005 When 1은 `" auto , auto ,"`(acceptance.md:76), Then 1은 "DB의 허용 모델 목록은 `auto` 하나"(:79)다. 경계 상황은 :204다. 중복 제거 방향 문제는 N3으로 남는다. |
| D5 | REQ-004의 보기 출력과 경계 상황이 모순됨(minor, blocking) | 해소 | REQ-004의 괄호가 1회차 처방 문구와 같다(spec.md:136). acceptance.md:39·:48·:213, plan.md:70과 맞는다. "없으면" 분기에 인수 기준이 없는 문제는 N2로 남는다. |
| D6 | 사진 모델 규칙과 AI 꺼짐 규칙이 충돌함(minor, blocking) | 해소 | REQ-012가 "AI 모드(`LITELLM_BASE_URL`과 `LITELLM_MODEL`이 모두 있음)"를 조건으로 건다(spec.md:172). §2의 :93도 같다. REQ-013(:178), `runtime/node/assistant.ts:42`의 `vision: !!(url && model && vision)`과 맞는다. |
| D7 | 목록을 정할 수 없는 계정의 사진 작업을 검증하지 않음(minor, blocking) | 해소 | AC-014 Given에 `LITELLM_VISION_MODEL=eye`가 있다(acceptance.md:181). When 3(:185)과 Then 3 "요청 1회, `model`=`eye`, 작업 성공"(:189)이 이를 확인한다. 추적표의 REQ-012 행에도 들어갔다(:249). |
| D8 | 설정 응답의 모양이 정해지지 않음(minor, optional) | 해소 | REQ-007이 AI가 꺼진 환경과 모델을 정할 수 없는 계정에 빈 목록과 `null`을 정한다(spec.md:150). acceptance.md:151, :187, plan.md:85와 맞는다. |
| D9 | REQ에 없는 출력을 AC가 확인함(minor, optional) | 해소 | REQ-003에 "고른 모델을 지웠으면 그 사실도 출력"이 들어갔다(spec.md:132). AC-005 Then 1(acceptance.md:79)과 맞는다. |
| D10 | 읽기 요청의 401이 REQ에 없음(minor, optional) | 해소 | REQ-007에 "로그인하지 않은 요청은 401로 거절"이 들어갔다(spec.md:150). AC-007 Then 4(acceptance.md:103)와 맞는다. |
| D11 | 추적표의 REQ-001 행에 AC-015가 빠짐(minor, optional) | 해소 | AC-015 제목에 REQ-001이 있고(acceptance.md:192), 추적표 :238에도 있다. 짝 34개가 양방향으로 일치한다. |
| D12 | 판단이 필요한 안내 문구 세 곳(minor, optional) | 해소 | 표의 부분 문자열(acceptance.md:113-122), `가입된 계정이 없어요`(:87), `고른 모델을 지웠어요`(:79)로 바뀌었다. 같은 종류가 한 곳 남은 것은 N5다. |
| D13 | 스크립트 출력에 비밀 값이 없는지 검증하지 않음(minor, optional) | 해소 | AC-009 f에 "출력에는 `LITELLM_API_KEY` 값과 `DATABASE_URL` 값이 없다"가 들어갔다(acceptance.md:136). |
| D14 | 고르기를 보일지 사람이 손으로만 확인함(minor, optional) | 대안으로 처리, 수용 | 아래 D14 상세 참고. |
| D15 | 고르기 안내 줄의 자리가 정해지지 않음(minor, optional) | 해소 | plan.md:95가 고르기 바로 아래에 안내 줄을 따로 둔다. 성공하면 `study-message`·`role="status"`, 실패하면 `form-error`·`role="alert"`와 되돌리기다. `app/prompt-settings.tsx:43`, `:172`, `:93`, `:86-99`와 맞는다. |
| D16 | `related_specs`가 표준 칸이 아님(info, optional) | 그대로 둠, 수용 | 1회차 처방이 "조치 불필요, `depends_on`으로 바꾸지 말 것"이었다. 이유는 progress.md:24에 있고, SPEC-ASSIST-001·002는 지금도 `draft`다. |
| D17 | 참조하는 SPEC이 `draft` 상태(info, optional) | 조치 없음, 수용 | 1회차 처방이 "이 SPEC에서는 조치 없음"이었다(progress.md:25). `draft`는 D7 BLOCKING 대상이 아니다. |

**D14 상세**:
- **처리 방식**: 순수 함수와 단위 시험 대신, 스크립트로 도는 헤드리스 브라우저 확인으로 바꿨다(acceptance.md:12-17, plan.md:98-102, progress.md:23).
- **판정 방식**: 판정 기준이 기계적이고(:15), 결과를 PASS·FAIL 줄과 `checks=N failed=M`으로 남긴다(:16).
- **확인한 전제**: 처리 방식이 기대는 전제를 모두 이 트리에서 확인했다.
  - `vitest.config.ts:17`·`:25`
  - DOM 시험 도구가 없음
  - `package-lock.json`의 esbuild 0.28.2
  - `app/api-client.ts:8`, `app/prompt-settings.tsx:37`, `.gitignore:76`
  - SPEC-ASSIST-002 progress.md `:305`·`:324`·`:487-490`
- **남은 위험**: CI 밖에서 돌고, 먼저 `npm ci`가 필요하다(plan.md §B.3 U6). 고르는 동작을 확인하지 않는 문제는 N1로 남는다.

**정체 판단**: 1회차 결함 가운데 고쳐지지 않은 채 남은 것은 없다. D1~D13과 D15는 해소되었고, D14·D16·D17은 처리 방식을 받아들였다.

## Testing-Level Assessment (moai-ref-testing-pyramid)

| 수준 | 인수 기준 | 판단 |
|---|---|---|
| 단위(순수 함수, 가짜 `fetch`) | AC-009 a~e, 규칙 모듈 `runtime/assistant-models.ts`(plan.md:39)의 단위 시험 | 적절하다. 대조 함수가 `fetch`를 인자로 받는다(plan.md:76). |
| 스크립트 실행(`spawnSync`, PG18) | AC-002 1~3, AC-005 1, AC-006, AC-008, AC-009 f, AC-013 2 | 적절하다. 종료 코드와 출력이 계약이다. |
| DB 통합(PG18, 가짜 LiteLLM) | AC-001, AC-002 4, AC-003, 004, 005, 007, 010, 011, 013, 014 | 적절하다. 위험이 조건부 갱신 문장과 작업마다의 DB 조회에 있다. |
| 상태 확인 처리기(설정 읽기 대역 또는 시험 DB) | AC-012 | 적절하다. 기존 시험(`runtime/node/assistant-status.test.ts:17-33`)의 기대를 그대로 살린다. |
| 브라우저(헤드리스, 가짜 서버) | AC-001·004의 화면 부분 | 표시 규칙과 폭에 따른 숨김을 보기에는 적절하다. 다만 고르기에서 저장까지의 상호작용이 빠져 있다(N1). |
| 컨테이너 스모크 | AC-015 | 적절하다. 운영 이미지에 새 스크립트와 TS 모듈이 들어가는지 확인한다(C-14). |

시험은 통합 수준에 무게가 실려 있다. 이 기능의 정확성은 SQL 조건과 작업마다의 조회에 달려 있으므로 이 배치가 맞다. 피라미드에서 빠진 것은 하나다. 핵심 사용자 흐름을 화면부터 서버까지 한 번에 잇는 확인이 없다(N1).

## Mechanical Checks Run (이번 감사, HEAD 3778d1a)

| 점검 | 명령 | 관측 |
|---|---|---|
| SPEC lint | `moai spec lint .moai/specs/SPEC-ASSIST-003/spec.md` | 종료 코드 0, "✓ No findings — all SPEC documents are valid" |
| shall 표시 뒤 남는 글 | 각 REQ 본문을 awk로 `\(shall( not)?\)` 기준으로 자름 | 15개 모두 `tail=[.]`. REQ-005·011은 표시가 2개 |
| Out of Scope 소제목 | `grep -n '^### Out of Scope — ' spec.md` | 8개(:204, :209, :214, :218, :222, :226, :230, :234) |
| 요약본 일치 | spec.md와 spec-compact.md에서 REQ 본문 15개를 뽑아 `diff` | 차이 없음 |
| 추적 양방향 일치 | AC 제목의 (REQ, AC) 짝과 추적표의 짝을 정렬해 `diff` | 34 대 34, 차이 없음. AC 없는 REQ 0개 |
| D7 참조 | `grep -Eo 'SPEC-([A-Z][A-Z0-9]+-)+[0-9]+'`, 각 SPEC에 `grep '^status:'` | ASSIST-001 draft, ASSIST-002 draft, INFRA-001 completed |
| D8 | spec.md·plan.md·acceptance.md에 `grep -c syscall` | 0 / 0 / 0 |
| MP-7 | `ls research.md`, `grep -n '\[NEEDS CLARIFICATION' plan.md` | research.md 없음, grep 종료 코드 1 |
| 교차 모델 설정 | `grep -rn audit_model .moai/config/` | 종료 코드 1, 출력 없음 |
| 코드 인용 | 인용된 파일과 줄을 HEAD에서 읽음 | 아래 목록 모두 SPEC의 서술과 일치 |
| 점수 계산 | node로 조화평균 계산 | 이번 회차 0.8960, 1회차 다시 계산 0.7832 |

코드 인용을 확인한 위치:
- `app/prompt-settings.tsx:37`, `:43`, `:86-99`, `:93`, `:143`, `:172`
- `app/globals.css:409`, `:419-422`
- `app/api-client.ts:8`
- `app/assistant-model.ts:23-34`
- `runtime/assistant-service.ts:39-40`, `:72-83`
- `runtime/node/assistant.ts:42`
- `runtime/assistant-generate.ts:60`, `:89`
- `scripts/create-user.mjs:52-54`
- `.gitignore:76`

## Gaps and Residual Risk

**검증하지 않은 것**
- **헤드리스 브라우저 확인**: 돌려 보지 않았다. 이 작업 트리에 `node_modules`가 없어 esbuild 묶음과 CDP 구동을 실행할 수 없었다(plan.md §B.3 U6, progress.md:26). 방법이 기대는 전제만 코드와 설정에서 확인했다.
- **`docker build`와 DB 시험**: 실행하지 않았다. 계획 단계 감사의 범위 밖이다. AC-015와 DB 인수 기준이 실제로 통과하는지는 run 단계에서 증명된다.
- **교차 모델 감사**: `audit_model` 설정이 없어 codex와 GLM의 의견은 받지 않았다.
- **1회차 원문 diff**: SPEC 폴더가 git에 추적되지 않아 원문끼리 비교할 수 없었다. 1회차와의 차이는 1회차 보고서의 인용으로만 확인했다.

**남은 위험**
- **헤드리스 확인의 재현성**: 이 확인은 CI에서 돌지 않는다. 구동 스크립트는 저장소 밖에 있고, 다시 돌릴 사본은 git이 추적하지 않는 폴더에 있다(plan.md:102). 로컬 크롬과 `npm ci`에 기대므로, run 단계에서는 결과 파일의 `failed=0`을 증거로 남겨야 한다.
- **코드 인용의 유효 기간**: 코드 인용은 HEAD `3778d1a` 기준이다. run 전에 main이 움직이면 인용이 어긋날 수 있다.

## Recommendation

1. **판정 PASS의 근거**: 다음 세 가지를 모두 충족한다.
   - 필수 항목 가운데 MP-1·2·3·5·6·7이 PASS이고, MP-4는 해당 없음이라 자동 통과다.
   - 점수 0.90이 Tier M 기준 0.80 이상이다.
   - 1회차 결함 17건은 모두 해소되었거나 처리 방식을 받아들였다.
   - 점수가 0.78에서 0.90으로 올랐으므로 STOP 신호는 없다.
2. **N1·N2는 blocking 등급이다**.
   - 판정은 필수 항목과 루브릭 점수에 묶이므로(M6) 이 둘 때문에 판정이 FAIL로 바뀌지는 않는다.
   - 다만 blocking 등급이므로 실행 승인(Implementation Kickoff Approval) 전에 manager-spec에 돌려 고친다.
   - 둘 다 기존 내용에 덧붙이는 수정이다. 고칠 곳은 acceptance.md의 AC-001과 AC-002, plan.md:78과 :101, spec-compact.md:43-44다.
3. **수정 뒤 재확인**: 고치면 계획 산출물의 해시가 바뀌어 run 단계의 Plan Audit Gate가 다시 돈다. 그때 다시 볼 범위는 N1·N2 변경분으로 좁히면 된다.
4. **N3~N5**: optional 등급이므로 반영 여부는 오케스트레이터가 정한다. N3과 N5는 N1·N2를 고칠 때 같은 파일에서 함께 처리할 수 있다.
5. **run 단계 준비**: 헤드리스 브라우저 확인 전에 `npm ci`로 esbuild를 설치한다(plan.md §B.3 U6).
