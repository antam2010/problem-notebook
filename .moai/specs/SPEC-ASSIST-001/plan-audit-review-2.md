# SPEC 검토 보고서: SPEC-ASSIST-001

Iteration: 2/3
Verdict: PASS
Overall Score: 0.88 (네 항목의 조화평균 0.882. Tier M 통과 기준 0.80. 1회차 0.79보다 0.09 높다)

- 검토일: 2026-11-30
- 검토 대상: spec.md, plan.md, acceptance.md (Tier M 입력 세 개). spec-compact.md와 progress.md는 정합성 확인에만 썼다. 결함 목록의 기준은 1회차 보고서(plan-audit-review-1.md)다.
- 판정 요지: 1회차의 막는 결함 D1~D5가 모두 해결됐고, 필수 통과 항목 일곱 개도 모두 통과했다. 종합 점수가 기준을 넘어 PASS다. 남은 막는 결함은 없다. 이번 편집에서 드러난 선택 결함 다섯 건(D13~D17)과 범위 밖 관찰 한 건(D18)을 남긴다.

검토 조건

- 범위는 1회차 보고서가 정한 대로다. D1~D5의 해결 여부와 그 편집이 낳은 회귀만 봤고, 처음부터 다시 감사하지 않았다. 편집과 관계없는 기존 문장에서 눈에 띈 것은 범위 밖 관찰로 따로 적고 점수에 넣지 않았다(D18).
- 오케스트레이터가 알려 준 편집 위치는 어디를 읽을지 정하는 데만 썼고, 판정은 모두 파일 내용으로 했다. M1(맥락 격리)에 따라 편집 의도에 관한 설명은 근거로 쓰지 않았다(Reasoning context ignored per M1 Context Isolation).
- 외부 감사 도구(audit_multi, codex, GLM)는 지시에 따라 부르지 않았다. Claude 단독 검토다.
- 점수는 1회차와 같이 조화평균으로 냈다. 참고로 산술평균은 0.89다.
- 저장소에 커밋이 없어 git diff를 볼 수 없다. 1회차 보고서가 인용한 줄과 지금 파일을 대조해 바뀐 곳을 확인했다.
- 편집이 기대는 코드 주장은 소스 파일에서 다시 확인했다. 참조한 코드 파일은 모두 수정 시각이 2026-11-30 14:16이라 1회차 검토(21:26) 뒤로 바뀌지 않았고, 1회차의 줄 번호가 그대로 맞다.
- 이 보고서의 D1~D18은 감사 결함 번호다. spec.md §2와 plan.md의 사용자 결정 D1~D8과는 다른 체계이므로, 사용자 결정은 "결정 D8"처럼 앞에 "결정"을 붙여 구별한다.

## Must-Pass Results

- [PASS] MP-1 REQ 번호 일관성: spec.md:L87-L155에 `### REQ-ASSIST-001`부터 `016`까지 16개가 빠짐과 중복 없이 이어지고, 모두 세 자리 번호다. L83 "열여섯 개"와 맞는다. 이번 수정은 번호를 더하거나 바꾸지 않았다.
- [PASS] MP-2 GEARS 형식(요구사항 계층 기준): spec.md §3의 REQ 16개를 판정했다. 고친 다섯 개는 REQ-004(L103, When … shall), REQ-005(L107, When … shall), REQ-008(L121, When … shall), REQ-011(L135, Ubiquitous, "세어야 한다(shall)"), REQ-015(L153, Where … shall)로 모두 형식을 지킨다. 분포는 1회차와 같다(Ubiquitous 5, Event-driven 8, Where 2, Unwanted 1). acceptance.md의 Given/When/Then은 검증 계층이므로 MP-2가 아니라 Group 4에서 봤다.
- [PASS] MP-3 frontmatter: spec.md:L2-L13에 12칸이 모두 있다. `version: "0.1.1"`(따옴표 있는 semver, 1회차 뒤 올림), `status: draft`, `created`·`updated` 2026-11-30, `priority: P2`, `phase: "v0.2.0 target"`, `lifecycle: spec-anchored`, `tags`는 쉼표 문자열이다. 거부되는 별칭(`created_at`, `updated_at`, `labels`, `spec_id`)은 없다. 선택 칸 `tier: M`(L14).
- [N/A] MP-4 언어 중립성: TypeScript/Next.js 앱 하나를 다루는 SPEC이다. 템플릿용 내용이나 여러 언어 도구를 다루지 않는다.
- [PASS] MP-5 D7 교차 SPEC: 검증 명령 결과 spec.md에는 자기 자신 SPEC-ASSIST-001만 있다(2회, status: draft). SPEC 폴더의 모든 문서로 넓혀도 SPEC-ASSIST-001(15회)뿐이다. BLOCKING 0건, SHOULD 0건.
- [PASS] MP-6 D8 교차 플랫폼: spec.md, plan.md, acceptance.md, spec-compact.md, progress.md 모두 `syscall`이 0건이다. 자동 통과.
- [PASS] MP-7 명확화 게이트: `grep -rn '\[NEEDS CLARIFICATION' plan.md research.md` 결과 plan.md는 0건이고 research.md는 없다(Tier M). 폴더 안의 유일한 일치는 1회차 보고서가 표시 이름을 인용한 문장이라 대상이 아니다.

## Category Scores

| 항목 | 점수 | 구간 | 근거 |
|---|---|---|---|
| Clarity | 0.80 | 0.75와 1.0 사이(0.75 쪽) | 1회차 감점 원인 세 가지가 모두 사라졌다. REQ-008 목록이 plan.md 다듬기 규칙 표의 규칙을 빠짐없이 담고(spec.md:L121, plan.md:L159-L165), 프롬프트 문장 표가 날짜 형식을 옮겼으며(plan.md:L149, L153), 결정 D6·D7이 REQ 문장에 들어갔다(spec.md:L107, L121, L135, L153). 남은 것은 REQ 두 곳의 가벼운 문구 문제다. REQ-005의 "만"이 REQ-006과 글자 그대로는 부딪히는 경우가 있고(D13), REQ-008의 결정 D7 구절은 뜻을 원문과 코드로 대조하라는 말로도 읽힌다(D14). 둘 다 plan.md를 함께 읽으면 해석이 하나로 정해진다. |
| Completeness | 1.0 | 1.0 | HISTORY L19-L24(0.1.1 줄 추가), 목적 L28, 배경 L47, 요구사항 L81, 인수 기준 acceptance.md:L14, 제외 범위 L173-L231(`### Out of Scope —` 13개, 모두 `-` 항목 있음), frontmatter 12칸 L2-L13. HOW는 plan.md에 있다. |
| Testability | 0.85 | 0.75와 1.0 사이 | 1회차에 걸렸던 인수 기준이 모두 실행 가능해졌다. AC-013은 모드별 When(acceptance.md:L161-L163), AC-011은 전제와 확인 순서(L129-L139), AC-010은 요청과 시간 초과 흉내 방법(L119-L121), AC-005는 날짜 형식 문장 확인(L65)을 갖췄다. 약한 표현(적절, 충분 등)은 검색되지 않았다. 다만 AC-011은 용어사전의 처음 상태가 정해지지 않아, 마지막 확인이 엉뚱한 이유로 통과할 수 있다(D15). |
| Traceability | 0.90 | 0.75와 1.0 사이 | REQ 16개 모두 인수 기준이 있고, 인수 기준 머리에 적힌 REQ가 추적표(acceptance.md:L248-L267)와 16개 모두 일치한다. 인수 기준이 확인하던 결정 D6·D7·D8도 이제 REQ 문장에 근거가 있다. 남은 것은 REQ-015에 새로 넣은 "콜론 뒤가 비면 빈 값" 동작을 자동 테스트로 확인하는 인수 기준이 없다는 점(D16), AC-006의 결정 D7 줄이 REQ-008을 수단(프롬프트 지시)으로만 확인한다는 점(D14)이다. |

조화평균: 4 / (1/0.80 + 1/1.0 + 1/0.85 + 1/0.90) = 0.882

## Defects Found

### 막는 결함 (blocking)

없음. 1회차의 막는 결함 D1~D5는 모두 해결됐고(아래 Regression Check), 이번 편집이 새로 만든 막는 결함도 없다.

### 선택 결함 (optional)

D13. REQ-005-ONLY-VS-REQ-006 — spec.md:L107 (관련: L111, plan.md:L80-L84, spec-compact.md:L18)
- 내용: 고친 REQ-005는 모듈 낱말이 없는 요청에서 "현재 초안에 항목이 있는 모듈만" 고르라고 하고, REQ-006은 시험이 골라지면 문제도 고르라고 한다. 시험은 있고 문제는 없는 초안(예: "문제 다 지워 줘"로 문제 목록이 비고 시험만 남은 경우)에 낱말 없는 요청이 오면, 글자 그대로는 두 요구사항을 함께 만족할 수 없다. plan.md §A.2 3번은 의존 단계(5단계)를 초안 단계(2단계) 뒤에 두어 문제를 더하는 쪽으로 정했고, 이 경우를 확인하는 인수 기준은 없다. 1회차 보고서가 제안한 문장을 그대로 옮기면서 생긴 문구다.
- Severity: minor — Class: optional
- Required fix: REQ-005의 "현재 초안에 항목이 있는 모듈만 골라야 하며" 뒤에 "(시험이 골라지면 REQ-ASSIST-006에 따라 문제도 함께 고른다)"를 넣는다. spec-compact.md L18도 같은 문장으로 고친다.

D14. REQ-008-D7-MECHANISM — spec.md:L121 (관련: plan.md:L127, L155, acceptance.md:L78, L99, L246)
- 내용: "용어의 뜻은 원문에 적힌 것만 쓰고"가 "When 모델 응답이 도착하면, 생성기는 …"의 의무로 적혀 있어, 생성기가 응답의 뜻을 원문과 코드로 대조해야 한다는 말로도 읽힌다. 계획은 대조하지 않는다. 원문 밖 뜻을 막는 수단은 용어 조각의 지시(plan.md:L155)이고, 코드는 빈 뜻을 거절하지 않을 뿐이다(plan.md:L127). 인수 기준도 지시가 있는지(AC-006, acceptance.md:L78)와 빈 뜻이 실패 없이 들어가는지(AC-008a, L99)만 보고, 실제 모델이 지키는지는 보류 검증 V-4(L246)로 미뤘다. 요구사항만 보고 원문 대조 코드를 넣으면, 모델이 원문의 뜻을 조금만 고쳐 써도 뜻이 지워진다.
- Severity: minor — Class: optional
- Required fix: plan.md §A.2 4번의 결정 D7 "반영 위치"(L127) 다음에 "생성기는 뜻이 원문에 있는지 코드로 대조하지 않는다. 원문 밖 뜻을 막는 수단은 용어 조각의 지시이고, 실제 모델이 지키는지는 보류 검증 V-4에서 본다."를 더한다. REQ 문장은 그대로 둬도 된다.

D15. AC-011-GLOSSARY-STATE — acceptance.md:L129 (관련: L139, plan.md:L116)
- 내용: Given이 용어사전의 처음 상태를 정하지 않는다. 용어사전에 "광합성"이 이미 있으면 A는 새로 들어가지 않고 건너뛰는데, 이때 결과 문구의 "이미 있던 용어 1건은 그대로 두었어요"(plan.md:L116 형식)에도 "용어 1건"이라는 글자가 들어 있어 마지막 확인(L139)이 그대로 통과한다. 의도한 동작(새로 넣기)이 일어나지 않아도 인수 기준이 통과할 수 있다.
- Severity: minor — Class: optional
- Required fix: Given에 "용어사전에 '광합성'과 '엽록체'가 없다"를 더한다. 또는 마지막 확인을 "결과 문구에 '· 용어 1건'이 들어가고 '이미 있던 용어'는 들어가지 않는다"로 바꾼다.

D16. REQ-015-EMPTY-DEFINITION-UNTESTED — spec.md:L153 (관련: acceptance.md:L129, L140, L180-L183)
- 내용: REQ-015에 새로 넣은 "콜론 뒤가 비면 뜻을 빈 값으로 두며"를 자동 테스트로 확인하는 인수 기준이 없다. AC-011은 규칙 모드와 가짜 모델 두 경로를 모두 허용하고(L129), 생성 부분의 확인 방법은 로컬 화면 확인뿐이다(L140). 규칙 모드를 Vitest로 확인하는 AC-015b의 원문 네 줄(L181)에는 콜론 뒤가 빈 줄이 없다. 단위 테스트로 쉽게 고정할 수 있는 파서 동작이 손 확인에만 기대고 있다.
- Severity: minor — Class: optional
- Required fix: AC-015b 원문에 `ATP:` 같은 줄을 하나 더하고, Then을 "용어 3개(광합성, 엽록체, ATP)가 만들어지고 ATP의 뜻은 빈 값이다"로 바꾼다. 또는 AC-011 Given에서 "(또는 같은 두 용어를 돌려주는 가짜 모델로)"를 빼고, 규칙 모드 생성 결과를 Vitest로 확인한다고 확인 방법에 적는다.

D17. TERMS-DEFAULT-VS-AC-010B — plan.md:L33 (관련: L25-L31, L138, acceptance.md:L120, runtime/node/assistant.ts:61)
- 내용: plan.md:L33은 "두 zod 스키마 모두 `terms`의 기본값을 `[]`로 둔다"고 한다. 바로 앞 문단의 엄격·느슨 두 스키마로 읽히고, 엄격 쪽은 표(L29)에서 모델 응답 검증에 쓰인다. 설치된 zod 3.25.76에서 기본값이 있는 칸은 빠져도 통과하고, `.pick()`으로 일부 칸만 골라도 기본값이 따라간다(확인 결과: `terms`가 빠진 입력이 `{"terms":[]}`로 성공). 응답 검증 틀이 이 기본값을 물려받으면 `terms`가 빠진 응답이 용어 0개로 성공한다. 1회차 D6을 고치면서 AC-010b의 첫 경우가 "요청 '용어 정리'에 `terms` 칸이 없는 응답 → 실패"로 분명해졌고(acceptance.md:L120), 그래서 계획 문장과 어긋남이 드러났다. 계획은 응답을 "선택된 모듈의 `resultSchema`로" 검증한다고도 적지만(L138), 그 틀에서 기본값을 빼야 한다는 말은 없다. 지금 코드도 응답을 `proposalSchema` 기반 `readProposal`로 검증하므로(runtime/node/assistant.ts:61) 그대로 옮기면 기본값이 따라 들어간다. AC-010b가 이 구현을 잡아내므로 틀린 채 넘어가지는 않는다.
- Severity: minor — Class: optional
- Required fix: plan.md §A.2 5번 6단계(L138)에 "응답 검증 틀은 선택된 모듈의 `resultSchema`만으로 만들고 기본값을 두지 않는다. `terms` 칸이 빠진 응답은 실패다(AC-ASSIST-010b)."를 더하고, L33의 기본값이 초안 읽기와 저장 요청 파싱용임을 밝힌다.

D18. AC-014-TOOLTIP-CONDITIONAL (범위 밖 관찰, 기존 문장) — acceptance.md:L169-L171 (관련: spec.md:L147)
- 내용: Then의 "문제 본문에 그 용어가 있으면 툴팁으로 이어진다"가 조건문이라, 그 용어가 든 문제가 없으면 REQ-014의 "용어 툴팁" 부분은 확인 없이 통과한다. 이번 편집과 관계없는 기존 문장이며 점수에 넣지 않았다.
- Severity: minor — Class: optional
- Required fix: Given에 "본문에 그 용어가 든 문제가 1개 있다"를 더하고, Then을 "그 문제 본문의 용어에 툴팁이 붙는다"로 바꾼다.

## Regression Check

### 1회차 막는 결함

- D1 REQ-008-REFINE-GAP — [RESOLVED]: spec.md:L121의 다듬기 규칙 목록에 "이전 강의가 있었으면 그 선택 여부 유지"와 "같은 용어의 이전 선택 여부 복원"이 들어가, plan.md 다듬기 규칙 표(L159-L165)의 규칙을 빠짐없이 담는다. AC-008a는 Given에 선택 해제된 "광합성"을 두고(acceptance.md:L97), Then에서 "광합성"의 선택 해제 복원과 새 용어 "ATP"·"엽록체"의 선택 상태를 확인한다(L99). 강의 규칙의 전제였던 §J A5는 결정 D8로 확정됐고(spec.md:L66, plan.md:L490), AC-008c(L104-L107)는 이제 REQ-008 문장에 근거를 둔다. 코드 확인: 지금은 문제만 이전 선택 여부를 복원하고, 강의의 선택 여부는 모델 응답과 기본값 true가 정한다(runtime/node/assistant.ts:61-65, app/assistant-model.ts:9). plan.md:L164의 "지금은 모델 응답이 정한다"와 맞다.
- D2 EXAM-DATE-FORMAT-DROPPED — [RESOLVED]: plan.md:L149가 "틀이 담던 날짜 형식은 시험 조각으로 옮긴다"고 적고, L153이 새 문장 "Write the exam date as YYYY-MM-DD."를 시험 조각에 둔다. AC-005 Then(acceptance.md:L65)이 그 문장을 확인하며, 새 인수 기준 번호는 만들지 않았다. 코드 확인: 지금 시스템 프롬프트(runtime/node/assistant.ts:43)의 문장 열두 개가 모두 새 자리를 갖는다(plan.md:L148-L154). 틀이 전하던 나머지 정보는 칸 이름과 `selected`뿐인데, 칸 이름은 JSON Schema 조각이 전하고 `selected`는 코드가 맡는다(plan.md:L72). 더 빠진 정보는 없다.
- D3 D6-D7-OUTSIDE-REQ — [RESOLVED]: 결정 D6은 REQ-005(spec.md:L107)에, 결정 D7은 REQ-008(L121, 응답의 빈 뜻), REQ-011(L135, "뜻 확인 필요" 셈), REQ-015(L153, 규칙 모드의 빈 뜻)에 들어갔다. REQ 번호와 개수(16개)는 그대로다. 1회차가 짚은 네 곳도 모두 근거 REQ를 얻었다. AC-003 마지막 줄은 REQ-005(머리에 REQ-005 추가, acceptance.md:L37), AC-006 여섯째 줄은 REQ-008(머리에 추가, L68), AC-008a의 "엽록체"는 REQ-008, AC-011의 "뜻 확인 필요"는 REQ-011에 닿는다. 새로 넣은 문장의 해석 문제는 D13·D14로 따로 적었다.
- D4 AC-013-RULE-MODE-SETUP — [RESOLVED]: When이 AI 모드와 규칙 모드로 나뉘었다(acceptance.md:L161-L163). 규칙 모드는 빈 초안 세 개에서 "문제와 답 나누기", "강의 메모 정리", "용어 정리"를 보내고, 시험 초안을 만들지 않는다는 점을 spec.md §5와 맞춰 적었다. 코드 확인: "강의 메모 정리"는 규칙 모드의 강의 전용 분기로, "문제와 답 나누기"는 문제 분기로 간다(app/assistant-model.ts:62-66). 저장소의 표는 다섯 표와 `assistant_drafts` 여섯 개뿐이고(db/schema.ts:3·20·31·45·58·70), 인증 경로는 DB에 쓰지 않는다(runtime/node/auth.ts:14-17). "바뀐 표는 `assistant_drafts`뿐"을 그대로 확인할 수 있다.
- D5 AC-011-PRECONDITION — [RESOLVED]: Given이 빈 초안, 원문 두 줄(`광합성: …`, `엽록체:`), 생성 결과(뜻 있는 A와 뜻 빈 B)를 정하고(acceptance.md:L129), When이 생성 → B 해제 → A만 일괄 저장의 순서를 적으며(L130), Then이 그 순서대로 확인한다(L131-L139). 코드 확인: 폴링이 끝나면 초안에 문제나 강의가 있을 때만 초안 탭으로 바꾸고(app/study-assistant.tsx:139), "답 확인 필요"는 선택된 항목만 세며 0개이면 숨긴다(L256-L257, L345-L348). 이 방식을 용어까지 넓히는 계획(plan.md:L108-L109)대로라면 Then의 각 줄이 성립한다. 용어사전의 처음 상태가 빠진 점은 D15로 남겼다.

### 1회차 선택 결함

- D6 AC-010B-SELECTION — [RESOLVED]: 010a·010c는 요청 "용어 정리", 010b는 `terms`가 빠진 경우 "용어 정리", 빈칸 답 개수가 틀린 경우 "문제와 답 나누기"로 정했다(acceptance.md:L119-L121). 빈칸 2개에 답 1개는 `validAnswers`에서 실패한다(app/note.ts:25-28). 이 수정으로 드러난 계획 문장과의 어긋남은 D17로 남겼다.
- D7 AC-010C-TIMEOUT — [RESOLVED]: "가짜 `fetch`가 `name`이 `TimeoutError`인 오류로 거절"로 흉내 방법을 정했다(acceptance.md:L121). `fetch`를 주입받는 생성기 설계(plan.md:L181)와 오류 이름 기록(plan.md:L167)에 맞는다.
- D8 EDGE-CASES-UNTRACED — 의도적으로 고치지 않았다. 판정 영향 없음.
- D9 REQ-IMPLEMENTATION-DETAIL — 의도적으로 고치지 않았다. 판정 영향 없음.
- D10 BUDGET-AT-CEILING — 의도적으로 고치지 않았다. 이 결함이 요구한 조건(D1·D3 수정은 기존 번호 안에서)은 지켜졌다. 요구사항 16개, 인수 기준 16개 그대로다.
- D11 M1-TEST-SEAM — [RESOLVED]: plan.md:L379가 시험 연결 방법을 적었고 코드와 맞는다. `generate()`는 내보내지 않는 함수이고(runtime/node/assistant.ts:32), 모듈을 읽는 순간 `assistantHandlers({ …, generate, … })`가 불리므로(L71-L74) `runtime/assistant-service`를 대역으로 바꾸면 `generate`를 붙잡을 수 있다. 대역이 필요한 가져오기는 `next/server`, `../../db/postgres`, `./auth`(L1, L3, L7)이고, 나머지(`zod`, `app/assistant-model`, `runtime/assistant-store`)는 zod와 서로만 가져오며 읽을 때 실행되는 호출이 없다. `config()`는 부를 때마다 환경 변수를 읽고(L25-L30), 모델 요청은 전역 `fetch`로 간다(L50). 대역 `assistantHandlers`가 객체를 돌려줘야 L71의 구조 분해가 깨지지 않는데, 이는 시험을 쓸 때 처리할 세부 사항이다.
- D12 PROGRESS-AUDIT-READY — 지시대로 PASS 뒤에 기록할 항목이다. 이번 판정이 PASS이므로 이제 기록할 수 있다(Recommendation 1번).

### 결정 D8 반영 확인

결정 D8(모델 응답 뒤에도 사용자가 끈 강의 선택 상태 유지)은 아래 모든 곳에 같은 내용으로 들어가 있다. spec.md §2(L66)와 HISTORY(L24), REQ-008(L121), plan.md 다듬기 규칙 표(L164), §A.3 결정 표(L199), §B.3 2번(L281), R13(L441), §J 머리말과 A5(L482, L490), acceptance.md 공통 전제(L12), AC-008c(L104-L107), 완료 정의 3번(L235), spec-compact.md(L5, L51), progress.md §G(L39). 서로 어긋나는 곳은 없다. progress.md §E.1의 결정 목록(L10-L17)만 결정 D7에서 끝나는데, 계획 단계의 첫 기록이고 §G가 결정 D8을 적고 있어 결함으로 보지 않았다.

### 점수 추이와 정체

- 점수: 0.79(1회차) → 0.88(2회차). 떨어지지 않았으므로 STOP 신호는 없다.
- 정체: 두 회차에 걸쳐 그대로 남은 막는 결함은 없다.

## Recommendation

PASS 근거

- MP-1: REQ 16개가 spec.md:L87-L155에 차례대로 있다.
- MP-2: 요구사항 계층의 REQ 16개가 모두 GEARS 형식 가운데 하나를 따른다. 고친 다섯 개(L103, L107, L121, L135, L153)도 마찬가지다.
- MP-3: frontmatter 12칸이 모두 있고 형식이 맞다(L2-L13, `version: "0.1.1"`).
- MP-4: 해당 없음(언어 하나를 쓰는 앱).
- MP-5: 참조 SPEC은 자기 자신뿐이다.
- MP-6: `syscall`이 없다.
- MP-7: plan.md에 `[NEEDS CLARIFICATION` 표시가 없고 research.md는 없다.
- 1회차 막는 결함 D1~D5가 모두 해결됐고, 종합 점수 0.88이 Tier M 기준 0.80을 넘는다.

오케스트레이터가 할 일

1. D12: progress.md §E.1에 `plan_status: audit-ready`와 `plan_complete_at`을 기록한다. 같은 절의 결정 목록(L10-L17)에 결정 D8을 한 줄 더하면 §G와 맞는다.
2. 선택 결함 D13~D18은 판단해 반영한다. 반영하지 않아도 판정은 바뀌지 않는다. 품이 적게 들면서 효과가 큰 것은 D17(run 단계 첫 구현에서 AC-010b가 깨지는 길을 막는 한 줄)과 D13(괄호 한 개)이다.
3. REQ 문장을 고치면(D13 등) spec-compact.md의 같은 줄도 고친다. 지금은 REQ 16개가 spec.md와 글자 하나까지 같다.

참고

- 이 PASS 뒤에 계획 문서를 고치면(선택 결함 반영, plan.md C-7의 `depends_on` 기록) 계획 산출물 해시가 바뀌어 `/moai run` 진입 때 Plan Audit Gate가 감사를 다시 돌린다. 예정된 동작이다.
- 1회차 "사용자 결정이 필요한 것" 1번(강의 선택 여부)은 결정 D8로 닫혔다.

## 확인한 코드 주장

| 주장 | 결과 | 근거 |
|---|---|---|
| 지금 프롬프트에서 날짜 형식을 전하는 것은 틀의 `"date":"YYYY-MM-DD"` 하나다(D2) | 맞음 | runtime/node/assistant.ts:43 |
| 지금 프롬프트의 문장 열두 개가 모두 새 자리를 갖는다(D2) | 맞음 | runtime/node/assistant.ts:43, plan.md:L148-L154 |
| 강의 선택 여부는 지금 모델 응답이 정하고 문제만 복원한다(D1, N5) | 맞음 | runtime/node/assistant.ts:61-65, app/assistant-model.ts:9 |
| `generate()`는 모듈 안 함수이고 모듈을 읽을 때 `assistantHandlers`에 넘겨진다(D11) | 맞음 | runtime/node/assistant.ts:32, 71-74 |
| 대역으로 바꿀 가져오기는 `next/server`, `db/postgres`, `./auth`다(D11) | 맞음 | runtime/node/assistant.ts:1, 3, 7. `./auth`는 `next/headers`를 가져온다(runtime/node/auth.ts:2) |
| 나머지 가져오기는 읽을 때 실행되는 호출이 없다(D11) | 맞음 | app/assistant-model.ts:1-3, app/note.ts:1, app/study-model.ts:1, runtime/assistant-store.ts:1 |
| `config()`는 부를 때마다 환경 변수를 읽는다(D11) | 맞음 | runtime/node/assistant.ts:25-30 |
| 모델 요청은 전역 `fetch`, 제한 시간은 `AbortSignal.timeout(150_000)`이다(D7, D11) | 맞음 | runtime/node/assistant.ts:50-51 |
| 규칙 모드: 내용 있는 초안은 그대로, "강의 메모 정리"는 강의만, 그 밖은 문제(D4) | 맞음 | app/assistant-model.ts:62-66 |
| Sites도 같은 `assistantHandlers`·`run()` 흐름을 쓰고 작업을 바로 실행한다 | 맞음 | runtime/sites/assistant.ts:15-19 |
| 표는 다섯 표와 `assistant_drafts`뿐이다(D4) | 맞음 | db/schema.ts:3·20·31·45·58·70, db/postgres/schema.ts 같은 줄 |
| 탭 자동 전환: 폴링 경로는 문제·강의가 있을 때만, 보내기 응답 경로는 작업이 끝났으면 바로(D5) | 맞음 | app/study-assistant.tsx:139, 179 |
| "답 확인 필요"는 선택된 항목만 세고 0개면 숨긴다(D5) | 맞음 | app/study-assistant.tsx:256-257, 345-348 |
| 저장 버튼 문구와 빈 초안 안내는 지금 문제·강의만 본다(D5) | 맞음 | app/study-assistant.tsx:312, 344 |
| 빈칸 2개·답 1개는 검증에서 실패한다(D6) | 맞음 | app/note.ts:5-7, 25-28 |
| 응답 검증은 지금 `proposalSchema` 기반 `readProposal`이다(D17) | 맞음 | runtime/node/assistant.ts:61, app/assistant-model.ts:45-49 |
| zod 3.25.76에서 기본값 있는 칸은 빠져도 통과하고 `.pick()` 뒤에도 기본값이 남는다(D17) | 맞음 | `node -e`로 확인: `terms`가 빠진 입력이 `{"terms":[]}`로 성공, 기본값 없는 nullable 칸은 실패 |
| `termKey`는 NFC 정규화와 소문자 변환이다("ATP"/"atp" 합치기의 전제) | 맞음 | app/glossary-model.ts:11-13 |
| 참조 코드 파일은 1회차 검토 뒤 바뀌지 않았다 | 맞음 | 모두 수정 시각 2026-11-30 14:16 |

## 확인하지 못한 것

- 실제 모델 동작: 새 날짜 형식 문장이 실패를 줄이는지, 모델이 원문에 없는 뜻을 지어내지 않는지는 확인하지 않았다(보류 검증 V-4).
- 타입 검사, lint, 빌드, 테스트: 실행하지 않았다. 읽기 전용 검토이고 같은 작업 트리를 다른 세션이 쓰고 있다. D17의 zod 동작만 파일을 만들지 않는 한 줄 실행으로 확인했다.
- 편집 전 문장: 커밋이 없어 git diff로 바뀐 부분을 볼 수 없었다. 1회차 보고서의 인용과 지금 파일을 대조해 판단했다.
- 외부 문서 주장(LiteLLM, OpenAI strict 규칙, Cloudflare D1): 이번 편집과 관계없어 다시 확인하지 않았다.
