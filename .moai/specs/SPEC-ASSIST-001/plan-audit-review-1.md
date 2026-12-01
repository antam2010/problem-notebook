# SPEC 검토 보고서: SPEC-ASSIST-001

Iteration: 1/3
Verdict: FAIL
Overall Score: 0.79 (네 항목의 조화평균 0.785. Tier M 통과 기준 0.80)

- 검토일: 2026-11-30
- 검토 대상: spec.md, plan.md, acceptance.md (Tier M 입력 세 개). spec-compact.md와 progress.md는 정합성 확인에만 썼다.
- 판정 요지: 필수 통과 항목 일곱 개는 모두 통과했다. 종합 점수가 Tier M 기준에 못 미쳐 FAIL이다. 막는 결함(blocking) 다섯 건은 모두 문서 몇 줄을 고치면 해결된다.

검토 조건

- 작성자의 추론 맥락은 전달되지 않았다. M1(맥락 격리)에 따라 SPEC 폴더의 산출물과 저장소 코드만 근거로 삼았다.
- 외부 감사 도구(audit_multi, codex, GLM)는 지시에 따라 부르지 않았다. Claude 단독 검토다.
- 점수는 조화평균으로 냈다(agent-common-protocol § Skeptical Evaluation Stance). 참고로 산술평균은 0.80이다.
- 코드 주장은 파일과 기호 이름으로 확인했다. 같은 작업 트리에서 다른 세션이 로드맵 ①을 진행 중이므로 줄 번호는 2026-11-30 기준이다.

## Must-Pass Results

- [PASS] MP-1 REQ 번호 일관성: spec.md:L84-L152에 `### REQ-ASSIST-001`부터 `016`까지 16개가 빠짐과 중복 없이 이어지고, 모두 세 자리 번호다. 본문 L80 "열여섯 개"와도 맞다.
- [PASS] MP-2 GEARS 형식(요구사항 계층 기준): spec.md §3의 REQ 16개를 판정했다. Ubiquitous 5개(001, 002, 003, 009, 011), Event-driven 8개(004, 005, 006, 008, 010, 012, 014, 016), Where 2개(007, 015), Unwanted 1개(013, L140 "쓰지 않아야 한다(shall not)")이며 모두 주어와 shall/shall not을 갖춘다. acceptance.md의 Given/When/Then은 검증 계층이므로 MP-2가 아니라 Group 4에서 봤다.
- [PASS] MP-3 frontmatter: spec.md:L2-L13에 12칸이 모두 있다. `id` 형식 맞음, `version: "0.1.0"`(따옴표), `status: draft`, `created`·`updated` 2026-11-30, `priority: P2`, `phase: "v0.2.0 target"`(배포 목표 이름이며 단계 이름이 아님. package.json 판 0.1.0과도 맞음), `lifecycle: spec-anchored`, `tags`는 쉼표 문자열이다. 거부되는 별칭(`created_at`, `updated_at`, `labels`, `spec_id`)은 없다. 선택 칸 `tier: M`(L14).
- [N/A] MP-4 언어 중립성: TypeScript/Next.js 앱 하나를 다루는 SPEC이다. 템플릿용 내용이나 여러 언어 도구를 다루지 않는다.
- [PASS] MP-5 D7 교차 SPEC: `grep -Eo 'SPEC-([A-Z][A-Z0-9]+-)+[0-9]+'` 결과 spec.md에는 자기 자신 SPEC-ASSIST-001만 있다(2회, status: draft). BLOCKING 0건, SHOULD 0건.
- [PASS] MP-6 D8 교차 플랫폼: SPEC 폴더 전체에 `syscall`이 없다. 자동 통과.
- [PASS] MP-7 명확화 게이트: SPEC 폴더 전체에 `[NEEDS CLARIFICATION` 표시가 없다. plan.md는 있고 research.md는 없다(Tier M).

## Category Scores

| 항목 | 점수 | 구간 | 근거 |
|---|---|---|---|
| Clarity | 0.75 | 0.75 | REQ 문장은 대체로 해석이 하나다(예: spec.md:L100 REQ-004, L140 REQ-013). 그러나 REQ-008(L118)의 다듬기 규칙 목록이 plan.md:L163-164와 어긋나고(D1), 프롬프트 문장 새 자리 표가 날짜 형식 지시를 놓쳤으며(D2), D6·D7이 REQ 밖에만 있다(D3). |
| Completeness | 1.0 | 1.0 | HISTORY L19, 목적 L27, 배경 L45, 요구사항 L78, 인수 기준 acceptance.md:L14, 제외 범위 L170-L228(`### Out of Scope —` 13개, 모두 `-` 항목 있음), frontmatter 12칸 L2-L13. HOW는 plan.md에 있다. |
| Testability | 0.70 | 0.75와 0.50 사이 | 대부분 문구·칸 이름·개수까지 정해 두어 이분 판정이 된다(예: AC-006 acceptance.md:L73-L79, AC-012a L146). 약한 표현(적절, 충분 등)은 검색되지 않았다. 다만 AC-013 규칙 모드 부분은 쓰인 대로 실행할 수 없고(D4), AC-011은 전제가 빠졌다(D5). AC-010b·010c도 설정이 덜 정해졌다(D6, D7). 날짜 형식 누락은 어떤 인수 기준으로도 잡히지 않는다(D2). |
| Traceability | 0.75 | 0.75 | REQ 16개 모두 인수 기준이 있고(추적표 acceptance.md:L245-L264), 모든 인수 기준이 실제 REQ를 가리킨다. 그러나 인수 기준 네 곳이 REQ 문장에 없는 결정(D6·D7)을 확인하고(D3), AC-008c는 REQ-008에 없는 규칙을 확인하며, 용어 선택 여부 복원 규칙은 확인하는 인수 기준이 없다(D1). |

조화평균: 4 / (1/0.75 + 1/1.0 + 1/0.70 + 1/0.75) = 0.785

## Defects Found

### 막는 결함 (blocking)

D1. REQ-008-REFINE-GAP — spec.md:L118 (관련: plan.md:L163-L164, acceptance.md:L104-L107)
- 내용: REQ-008 괄호 안의 다듬기 규칙 목록에 plan.md §A.2 5번 표의 규칙 두 개가 없다. (1) 강의: 이전 강의가 있었으면 선택 여부를 유지한다(plan.md:L163. 의도한 동작 변경으로 §B.3 2번 L279, R13 L438, §J A5 L487에 기록됨). (2) 용어: 같은 용어의 이전 선택 여부를 복원한다(plan.md:L164). AC-008c는 (1)을 확인하지만 근거가 되는 REQ 문장이 없고, (2)는 확인하는 인수 기준이 없다. 요구사항만 보고 구현하면 두 규칙이 빠지고, sync 단계의 요구사항 대조에서도 드러나지 않는다.
- Severity: major — Class: blocking
- Required fix: REQ-008 목록에 "이전 강의가 있었으면 그 선택 여부 유지"와 "같은 용어의 이전 선택 여부 복원"을 더한다. AC-008a의 Given에 선택 해제된 기존 용어(예: "광합성")를 두고, 응답에 같은 용어가 다시 오면 선택 해제가 유지되는지, 새 용어("ATP")는 선택 상태인지를 Then에 더한다. 강의 규칙은 §J A5(사용자 확인을 권하는 기본값)이므로 아래 "사용자 결정이 필요한 것" 1번을 먼저 본다.

D2. EXAM-DATE-FORMAT-DROPPED — plan.md:L144-L154 (관련: plan.md:L65-L71)
- 내용: 지금 시스템 프롬프트에서 날짜 형식을 알려 주는 곳은 출력 틀의 `"date":"YYYY-MM-DD"` 하나다(runtime/node/assistant.ts:43). 계획은 이 틀을 "Fill only the parts in the provided JSON schema"로 바꾸고(L149), 시험 JSON Schema 조각에는 형식을 넣지 않으며(L67, L71), 시험 프롬프트 조각(L152)에도 형식 문장이 없다. 반면 서버 검증은 날짜를 `^\d{4}-\d{2}-\d{2}$`와 실제 날짜 여부로 거른다(app/study-model.ts:6-10). 결국 형식 지시가 모델에 전혀 가지 않고, 사용자 메시지의 `today` 값(runtime/node/assistant.ts:40)만 간접 단서로 남는다. 형식이 다른 응답은 작업 전체 실패가 된다(REQ-010). L144는 "지금 프롬프트 문장의 새 자리"를 모두 옮긴다고 적었지만 이 정보는 옮겨지지 않았다. 가짜 모델로 하는 인수 기준은 이 누락을 잡지 못하고, 실제 모델 확인(V-4)은 미뤄져 있다. 실제 모델에서 실패가 얼마나 늘지는 확인하지 않았다.
- Severity: major — Class: blocking
- Required fix: plan.md L152의 시험 조각에 날짜 형식 문장(예: "Write date as YYYY-MM-DD.")을 더하고, L149 설명에 "틀이 담던 날짜 형식은 시험 조각으로 옮긴다"를 적는다. AC-005의 Then에 "시스템 프롬프트에 시험 조각의 날짜 형식 문장이 있다"를 더한다(새 인수 기준 번호는 만들지 않는다).

D3. D6-D7-OUTSIDE-REQ — spec.md:L62-L63 (관련: acceptance.md:L48, L78, L99, L136)
- 내용: D6(모듈 낱말이 없는 후속 요청의 모듈 범위)과 D7(용어 뜻은 원문에 적힌 것만 쓰고 없으면 빈 값과 "뜻 확인 필요")은 §2 결정 표에만 있고 REQ 문장에는 없다. AC-003 마지막 줄, AC-006 여섯째 줄, AC-008a의 "엽록체", AC-011의 "뜻 확인 필요"가 이 결정을 확인하는데, 추적표는 이들을 REQ-004·007·008·011로 잇는다. 그 REQ 문장들에는 해당 동작이 없다. acceptance.md:L3이 "이 문서는 그 요구사항을 확인하는 인수 기준"이라고 한 것과도 맞지 않는다. 요구사항 수가 Tier M 상한 16개에 닿아 있어 새 REQ를 더할 수 없다(D10).
- Severity: minor — Class: blocking
- Required fix: 기존 REQ에 접어 넣고 번호는 그대로 둔다. 예: REQ-005를 "When 요청 문구에 모듈 낱말이 없으면, 모듈 선택기는 현재 초안에 항목이 있는 모듈만 고르고, 초안이 비어 있고 원문 표기 규칙에도 걸리지 않을 때에만 네 모듈을 모두 골라야 한다(shall)."처럼 고친다. REQ-008에 "용어의 뜻은 원문에 적힌 것만 쓰고, 원문에 없으면 빈 값으로 초안에 넣는다"를, REQ-011의 셈 목록에 "뜻 확인 필요"를 더한다.

D4. AC-013-RULE-MODE-SETUP — acceptance.md:L160 (관련: spec.md:L218-L220)
- 내용: 규칙 모드로는 "강의·문제·시험·용어가 모두 든 초안"을 요청과 작업 완료로 만들 수 없다. 규칙 모드는 요청 하나에 한 종류(지금은 강의 또는 문제, 계획 뒤에는 용어도)만 만들고 시험은 만들지 않으며, 내용이 있는 초안은 바꾸지 않는다(app/assistant-model.ts:62-80, spec.md §5 "규칙 모드 기능 넓히기"). 쓰인 대로는 규칙 모드 부분을 실행할 수 없고, 제외 범위와도 어긋난다.
- Severity: minor — Class: blocking
- Required fix: When을 모드별로 나눈다. AI 모드는 지금 문장대로 둔다. 규칙 모드는 빈 초안 세 개에서 각각 "문제와 답 나누기", "강의 메모 정리", "용어 정리"를 보내 작업을 끝내거나, 초안 저장으로 네 종류를 넣은 초안에 규칙 모드 요청을 보낸 뒤, 다섯 표에 대한 쓰기가 0건인지 본다.

D5. AC-011-PRECONDITION — acceptance.md:L129-L138
- 내용: Then이 Given/When에 없는 일을 전제한다. (1) "생성 작업이 끝나면 초안 탭으로 자동 전환된다"(L135)인데 Given/When에 생성 작업이 없다. (2) "뜻이 빈 카드는 '뜻 확인 필요'로 세어진다"(L136)인데 Given의 용어 2개에 뜻이 빈 용어가 있는지 정해져 있지 않다. 계획은 이 셈을 "답 확인 필요"와 같은 방식으로 한다고 했고(plan.md:L108), 그 셈은 선택된 항목만 센다(app/study-assistant.tsx:256). 어느 용어를 해제하느냐에 따라 셈 결과와 일괄 저장 성공 여부(AC-012c의 빈 뜻 거절)가 달라진다.
- Severity: minor — Class: blocking
- Required fix: Given을 "규칙 모드에서 '용어 정리'로 만든(또는 가짜 모델 응답으로 만든) 초안에 용어 A(뜻 있음)와 용어 B(뜻 빈 값)가 있다"로 바꾼다. Then은 순서대로 적는다. 작업이 끝나면 초안 탭으로 바뀐다 → "2개 선택"과 "뜻 확인 필요 1개"가 보인다 → B를 해제하면 "1개 선택"이 되고 "뜻 확인 필요"가 사라진다 → A만 일괄 저장하면 결과 문구에 "용어 1건"이 들어간다.

### 선택 결함 (optional)

D6. AC-010B-SELECTION — acceptance.md:L120
- 내용: AC-010 세 경우에 공통인 요청이 정해져 있지 않다. "proposal에 `terms` 칸이 없음"은 용어 모듈이 선택됐을 때만 실패다.
- Severity: minor — Class: optional
- Required fix: `terms`가 빠진 경우는 요청 "용어 정리", 빈칸 답 개수가 틀린 경우는 요청 "문제와 답 나누기"로 적는다.

D7. AC-010C-TIMEOUT — acceptance.md:L121 (관련: plan.md:L180, runtime/node/assistant.ts:51)
- 내용: 제한 시간 초과를 어떻게 흉내 낼지 정해져 있지 않다. 계획은 `fetch`만 주입받고 150초 제한 값은 주입하지 않는다.
- Severity: minor — Class: optional
- Required fix: "가짜 `fetch`가 `TimeoutError` 이름의 오류로 거절한다"처럼 시험 방법을 적거나, 제한 시간을 설정으로 주입받게 한다.

D8. EDGE-CASES-UNTRACED — acceptance.md:L203-L214 (관련: L230)
- 내용: "경계 상황"이 구체적인 기대 동작(고른 용어가 모두 이미 있을 때 새 0건·건너뜀 N건, 사전 확인과 저장 사이 경쟁 시 409, 용어 31개 응답 실패, 규칙 모드에서 `용어: 뜻` 줄이 없을 때의 안내)을 적지만 번호도, REQ 연결도, 확인 방법도 없다. 완료 정의(L230)도 인수 기준 16개만 본다.
- Severity: minor — Class: optional
- Required fix: 이 절이 구속력 없는 참고임을 밝히거나, 중요한 것(고른 용어가 모두 이미 있음, 규칙 모드 안내)을 기존 인수 기준의 꼬리표 경우로 옮긴다.

D9. REQ-IMPLEMENTATION-DETAIL — spec.md:L90, L114, L140
- 내용: 요구사항 계층에 구현 산출물 이름이 들어 있다. REQ-002의 zod와 `additionalProperties`, "계약 테스트로 확인되어야"(확인 방법), REQ-007의 요청 본문 형태, REQ-013의 표 이름이다. 외부 연동 규약과 기존 제약(C-03)이라 해석에는 문제가 없다.
- Severity: minor — Class: optional
- Required fix: 고치지 않아도 된다. 고친다면 "구조만 담은 모델용 틀과 규칙까지 검사하는 서버 검증"처럼 동작으로 적고, 도구 이름은 §4 제약과 plan.md에 둔다.

D10. BUDGET-AT-CEILING — spec.md:L80, acceptance.md:L3
- 내용: 요구사항 16개, 인수 기준 16개로 Tier M 상한에 닿아 있다. 꼬리표 경우까지 세면 Given/When/Then 시나리오는 26개다.
- Severity: minor — Class: optional
- Required fix: D1·D3 수정은 기존 번호 안에서 한다. 새 REQ·AC 번호가 필요해지면 등급 상향이나 분할 신호로 본다.

D11. M1-TEST-SEAM — plan.md:L373, L378 (관련: runtime/node/assistant.ts:1, 3, 7, 32, 71)
- 내용: M1은 지금의 AI 생성 동작을 "테스트 파일만"으로 고정하라고 하지만, `generate()`는 모듈 안 함수이고 밖으로는 `GET`·`POST`만 나간다. 이 파일은 `next/server`, `../../db/postgres`, `./auth`를 가져온다.
- Severity: minor — Class: optional
- Required fix: M1에 시험 연결 방법을 적는다. 예: 세 모듈을 대역으로 바꾸고 전역 `fetch`를 대신한 뒤, 내보낸 `POST`와 바로 실행되는 `after` 대역으로 생성을 돌린다. 또는 M1에서 최소한의 내보내기를 허용한다고 적는다.

D12. PROGRESS-AUDIT-READY — progress.md:L21
- 내용: §E.1은 감사 준비 신호를 감사 통과 뒤로 미뤘고, `plan_status: audit-ready`와 `plan_complete_at` 칸이 없다. spec-workflow는 plan→run 전제 조건으로 이 두 칸을 요구한다.
- Severity: minor — Class: optional
- Required fix: 계획 확정 시점에 두 칸을 기록한다. SPEC 본문 결함은 아니다.

## Regression Check

1회차라 해당 없음.

## Recommendation

manager-spec이 고칠 것 (막는 결함, 순서대로)

1. D1: spec.md L118 REQ-008 목록에 강의 선택 여부 유지와 용어 선택 여부 복원을 더하고, acceptance.md AC-008a에 기존 용어 선택 해제 유지와 새 용어 선택 상태를 확인하는 줄을 더한다.
2. D2: plan.md L152 시험 조각에 날짜 형식 문장을 더하고 L149 설명을 고친다. acceptance.md AC-005 Then에 날짜 형식 문장 확인을 더한다.
3. D3: spec.md REQ-005(또는 REQ-004)에 D6 규칙을, REQ-008과 REQ-011에 D7 동작을 접어 넣는다. REQ 번호와 개수(16개)는 그대로 둔다.
4. D4: acceptance.md L160 AC-013의 When을 AI 모드와 규칙 모드로 나눈다.
5. D5: acceptance.md AC-011의 Given과 Then을 위 고칠 내용대로 다시 적는다.
6. 고친 뒤 spec-compact.md를 다시 만든다. 이 파일은 REQ 문장과 인수 기준 요약을 그대로 옮겨 두고 있어(spec-compact.md:L11-L38, L44-L59), 원본만 고치면 어긋난다.

선택 결함 D6~D12는 오케스트레이터가 판단해 반영한다. 반영하지 않아도 판정에는 영향이 없다.

사용자 결정이 필요한 것

1. §J A5(강의 선택 여부를 코드가 유지하는 동작 변화)는 plan.md가 "사용자 확인을 권하는 기본값"으로 둔 가정이다. D1 수정은 이 가정을 요구사항으로 굳힌다. 오케스트레이터가 사용자에게 확인할지 정해야 한다. 사용자가 받아들이지 않으면 REQ-008에 넣는 대신 AC-008c, §B.3 2번, R13, plan.md L163의 강의 규칙을 지운다.

참고

- C-7(plan.md:L295)대로 나중에 frontmatter에 `depends_on`을 넣으면 spec.md가 바뀌어 감사 결과 캐시가 무효가 되고, run 단계 진입 때 감사가 다시 돈다. 예정된 동작이다. 그 전까지는 run 게이트의 `depends_on` 사전 확인이 그냥 통과하므로, 로드맵 ① 완료 여부는 C-1이 유일한 확인 수단이다.
- 2회차 검토는 D1~D5 해결 여부와 그로 인한 회귀만 본다.

## 확인한 코드 주장

| 주장 | 결과 | 근거 |
|---|---|---|
| F1 단일 프롬프트와 결과 틀, 용어 칸 없음 | 맞음 | runtime/node/assistant.ts:43, app/assistant-model.ts:8-12 |
| F3 코드 울타리 제거, 문제 연결·선택 복원, 시험 연결 조건 | 맞음 | runtime/node/assistant.ts:60, 62-67 |
| F5 lease 4분, 150초 제한, 폴링 resume | 맞음 | runtime/assistant-service.ts:26, runtime/node/assistant.ts:51, app/study-assistant.tsx:132-133 |
| F6 `decode` 검증 없음, `receipt`에 용어 칸 없음 | 맞음 | runtime/assistant-store.ts:28, app/assistant-model.ts:35 |
| F7 `glossary_word_per_owner`(owner, normalized) | 맞음 | db/schema.ts:67, db/postgres/schema.ts:67. glossary 칸은 id·owner·word·normalized·definition·revision뿐이라 plan.md:L115의 INSERT와 맞다 |
| F8·N8 용어를 세야 할 곳 | 맞음 | app/study-assistant.tsx:139, 250, 312, 343, 344, runtime/assistant-service.ts:87, 89, 103, app/assistant-model.ts:62 |
| F9 Sites는 `previewProposal`, LiteLLM 없는 Node도 규칙 모드 | 맞음 | runtime/sites/assistant.ts:17, runtime/node/assistant.ts:35 |
| F10 예시 버튼과 예시 원문 고정 | 맞음 | app/study-assistant.tsx:10, 333 |
| F11·N7 zod 3.25.76, 패키지 안 `zod/v4` JSON Schema 변환 | 맞음 | package.json:46, node_modules/zod/v4/core/to-json-schema.d.ts |
| F12 런타임 모듈 이름은 소문자만 | 맞음 | vite.config.ts:49 |
| F13 ddd, 테스트 명령과 vitest 없음 | 맞음 | quality.yaml:4·16, package.json scripts, node_modules/.bin/vitest 없음 |
| F14 `next/server` 사용 | 맞음 | runtime/node/assistant.ts:1 |
| N1 용어사전은 처음과 focus 때만 다시 읽음 | 맞음 | app/glossary.tsx:33-40, app/notebook.tsx:145 |
| N2 도우미가 `GlossaryProvider` 밖, `apiRequest`에 glossary 경로 | 맞음 | app/layout.tsx:14, app/api-client.ts:7 |
| N3 `run()`이 결과 전체를 엄격 검증 | 맞음 | runtime/assistant-service.ts:30 |
| 정규화 용어 = NFC + 소문자(ATP/atp 중복 판정 전제) | 맞음 | app/glossary-model.ts:11-13 |
| 용어사전 입력 규칙(1~80자 한 줄, 뜻 1~3,000자) | 맞음 | app/glossary-model.ts:3-6 |
| 기존 문구("초안을 만들지 못했어요…", "이 환경에서는 사진…", "미리보기에서는…", "원문을 붙여넣고…", "선택 항목 일괄 저장", "다시 시도") | 모두 있음 | runtime/assistant-service.ts:36·108, app/assistant-model.ts:63, app/study-assistant.tsx:344·406·293 |
| 저장 결과 문구 형식("저장 완료 · 강의 N건 · 문제 N건 · 시험 연결 완료") | 맞음 | app/study-assistant.tsx:343 |
| 두 빌드 명령과 lint 명령 | 있음 | package.json `build`, `build:node`, `lint` |
| REQ-013의 다섯 표와 `assistant_drafts` | 맞음 | db/schema.ts:3·20·31·45·58·70 |
| 백로그 카드 t1의 원래 선행 조건 | 맞음 | .moai/state/kanban/backlog.json |
| 인용한 프로젝트 문서 절(tech.md §1·§3.2 규칙 2·§3.7·§3.10·§5, product.md §7·§8 OI-02) | 해당 절과 내용 있음 | .moai/project/tech.md, .moai/project/product.md |

## 확인하지 못한 것

- 외부 문서 주장(LiteLLM `drop_params`·JSON mode, OpenAI strict 규칙, Cloudflare D1 batch 원자성): 이번 검토에서 다시 확인하지 않았다. 판정 근거로 쓰지 않았다.
- 실제 모델 동작: D2로 실패가 늘어나는지는 확인하지 않았다(V-4 보류 항목).
- 타입 검사, lint, 빌드: 실행하지 않았다. 읽기 전용 검토이고 같은 작업 트리를 다른 세션이 쓰고 있다.
- 테스트 파일 위치와 커버리지 명령: 로드맵 ①이 정할 몫이라 아직 확인할 대상이 없다.
