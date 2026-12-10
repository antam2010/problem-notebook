# SPEC Review Report: SPEC-ASSIST-003
Iteration: 1/3
Verdict: FAIL
Overall Score: 0.78

Reasoning context ignored per M1 Context Isolation. The request carried no author reasoning; only the SPEC artifacts were read.

- **Audit target**: worktree `/home/antam2010/workSpace/_myproject/problem-notebook/.claude/worktrees/assistant-models`, branch `worktree-assistant-models`, HEAD `3778d1a`. Code citations were checked against this tree.
- **Tier**: M (`spec.md:14`).
- **Inputs read**: `spec.md` (242 lines), `plan.md` (429), `acceptance.md` (240), plus `spec-compact.md` (93) and `progress.md` (33) for cross-checks.
- **Tier M PASS threshold**: 0.80.
- **Cross-model backends**: not called. `.moai/config/` has no `audit_model` key (`grep -rn audit_model .moai/config/` printed nothing), so this is a Claude-only audit.
- **Verdict basis**: MP-2 fails, and seven blocking defects (D1–D7) remain. The aggregate score (0.78) is also below the threshold, but the score is not what decides the verdict.
- **Numbering**: D1–D17 below are this report's defect numbers. SPEC decision IDs are written as "decision D13", "decision D17" and so on.

## Must-Pass Results

- [PASS] **MP-1 REQ number consistency.** spec.md has 15 requirement headings, `REQ-ASSIST-003-001` to `-015`, at spec.md:119, 123, 129, 133, 137, 141, 147, 151, 155, 161, 165, 169, 175, 179 and 183. They are sequential and three-digit padded, with no gap or duplicate (`grep -c '^### REQ-ASSIST-003-'` → 15). The count is within the Tier M ceiling of 16.
- [FAIL] **MP-2 EARS/GEARS format compliance.** Judged on the requirement layer only (spec.md §3, 15 REQ entries). The acceptance criteria in acceptance.md are written as Given-When-Then, which is the correct verification-layer format, so they were not graded here. Every REQ body has a GEARS opener and exactly one "(shall)" or "(shall not)" marker. Two requirements, however, add a second sentence with no modal that carries an obligation the ACs test. That is formal and informal text mixed within one requirement.
  - **spec.md:139 (REQ-005)**: "…DB를 바꿔서는 안 된다(shall not). 이때 스크립트는 이유를 한국어로 출력하고 종료 코드 1로 끝난다." Exit code 1 and the Korean message are checked by AC-006 (acceptance.md:81) and AC-008 (acceptance.md:113), but they sit outside the shall clause.
  - **spec.md:167 (REQ-011)**: "…(shall not). 이때 작업은 지금의 실패 안내로 끝난다." AC-014 checks this. The shall in REQ-015 (spec.md:185) covers only LiteLLM rejections, not this failure, where no call is made.
  - **spec.md:163 (REQ-010), borderline**: the resolution rule "고른 모델이 허용 모델 목록에 있으면 그 모델, 없으면 목록의 첫 항목, 관리자 설정이 없으면 기본 모델이다." follows the shall clause. It repeats the term definition at spec.md:40, but the shall clause does not refer to it.
  - **Evidence**: an awk pass over spec.md:113-186 printed the text after the last "(shall…)" marker on each REQ body. It returned `tail=[.]` for 12 bodies and trailing text only on lines 139, 163 and 167.
  - **Lint**: `moai spec lint .moai/specs/SPEC-ASSIST-003/spec.md` exits 0 with "No findings — all SPEC documents are valid". The lint checks that each requirement has a modality keyword; it does not look for trailing sentences.
- [PASS] **MP-3 YAML frontmatter validity.** spec.md:2-13 carry all 12 canonical fields with correct types:
  - `id: SPEC-ASSIST-003`, a quoted `title`, `version: "0.1.0"`, `status: draft`
  - `created: 2026-12-04`, `updated: 2026-12-04`, `author`, `priority: P2`
  - `phase: "v0.4.0 target"`, a release target that matches the sibling SPECs (`v0.1.0` / `v0.2.0` / `v0.3.0 target`)
  - `module`, `lifecycle: spec-anchored`, and comma-separated `tags`

  The optional field `tier: M` is at :14, and no rejected alias appears. `related_specs` (:15) is not a canonical field, but the lint accepts it (see D16).
- [N/A] **MP-4 Section 22 language neutrality.** The project uses one language (TypeScript on Node 24 / Next 16), and the SPEC names no set of per-language tools.
- [PASS] **MP-5 D7 cross-SPEC reconciliation.** The Group 7 verb was executed on spec.md, plan.md and acceptance.md. Referenced SPECs and their status:

  | SPEC | References | Status |
  |---|---|---|
  | SPEC-ASSIST-001 | 17 | `draft` |
  | SPEC-ASSIST-002 | 7 | `draft` |
  | SPEC-INFRA-001 | 3 | `completed` |
  | itself | 6 | — |

  All referenced SPECs exist, and none is retired, superseded or archived. No BLOCKING and no SHOULD finding.
- [PASS] **MP-6 D8 cross-platform discipline.** `syscall` occurs 0 times in spec.md, plan.md and acceptance.md, so Group 8 passes automatically.
- [PASS] **MP-7 clarification gate.** `grep -rn 'NEEDS CLARIFICATION' .moai/specs/SPEC-ASSIST-003/` returned no match (exit 1). plan.md exists, and research.md is not part of the Tier M set. progress.md:20 records "미결 질문: 없다".

## Category Scores (0.0-1.0, rubric-anchored)

| Dimension | Score | Rubric Band | Evidence |
|---|---|---|---|
| Clarity | 0.70 | 0.75 band, lower edge | Three requirements conflict with another artifact or another requirement. A reasonable engineer would resolve each one the same way, but the text leaves all three open: REQ-008 spec.md:153 vs AC-001 acceptance.md:28 and plan.md:94 (D2); REQ-004 spec.md:135 vs acceptance.md:199 and plan.md:69 (D5); REQ-012 spec.md:171 vs REQ-013 spec.md:177 (D6). REQ-010's rule also sits outside its shall clause (spec.md:163). The other requirements are precise, for example spec.md:157 (400 and 401, scoped to the logged-in account) and spec.md:181 (a 30 s check per model name, and `up: false` without a check). |
| Completeness | 1.00 | 1.0 | spec.md: frontmatter complete (:2-14); HISTORY :20-24; purpose, terms and background (§1 :26-56); decisions, preserved items and preconditions (§2 :58-111); 15 REQs (§3 :113-185); constraints C-12 to C-18 (§4 :187-197); eight `### Out of Scope — …` H3 headings, each with bullets (§5 :199-235); follow-ups (§6 :237-242). acceptance.md: 15 ACs, edge cases :188-199, quality gates :201-211, definition of done :213-218, trace table :220-240. |
| Testability | 0.70 | 0.75 band, lower edge | All 15 ACs are Given-When-Then, and most use exact values, such as the exact failure message at acceptance.md:164 and exact `model` values in AC-001, 003, 005, 010 and 013. Three ACs leave the message content to the tester's judgment: acceptance.md:113 ("이유가 담긴 한국어 안내", eight cases), :81 ("가입된 계정이 없다는 한국어 안내") and :73 ("고른 모델을 지웠다고 출력"). The UI checks are manual (acceptance.md:12, :28, :63). |
| Traceability | 0.80 | between 0.75 and 1.0 | Every REQ maps to at least one AC, and every AC cites existing REQs (rows acceptance.md:224-238). Four requirements contain a clause that no AC exercises: REQ-010 retry (spec.md:163, D3), REQ-003 normalization (spec.md:131, D4), REQ-012 with an unresolvable list (spec.md:171, D7), and REQ-008 in the list view at ≤860px (spec.md:153, D2). The definition of done binds only the 15 ACs (acceptance.md:215), so the edge-case bullets at :190, :194 and :197 do not close these gaps. |

Aggregate: the harmonic mean is 0.783 and the arithmetic mean is 0.80, against a Tier M threshold of 0.80.

## Defects Found (structured defect-list)

Classification follows M6. **Blocking** covers correctness, internal consistency, or a criterion the SPEC itself states. **Optional** findings are left to the orchestrator.

D1. **MP2-TRAILING-NORMATIVE-SENTENCE**
- **Location**: spec.md:L139 (REQ-005) and spec.md:L167 (REQ-011); borderline at spec.md:L163 (REQ-010).
- **Problem**: a second sentence with no modal follows the shall clause and carries an obligation that the ACs test (see MP-2 above).
- **Severity**: critical. **Class**: blocking.
- **Required fix**: fold each trailing sentence into the shall clause, then mirror the edits in spec-compact.md:18, :29 and :30.
  - REQ-005: "… DB를 바꿔서는 안 되며(shall not), 이때 이유를 한국어로 출력하고 종료 코드 1로 끝나야 한다(shall)."
  - REQ-011: "… 결과를 기본 정리 모드 결과로 바꿔서는 안 되며(shall not), 이때 작업을 지금의 실패 안내로 끝내야 한다(shall)."
  - REQ-010: "**When** 도우미 작업이 실행되거나 다시 시도될 때마다, 서버는 그 시점의 DB 값으로 텍스트 모델을 정하되, 고른 모델이 허용 모델 목록에 있으면 그 모델을, 없으면 목록의 첫 항목을, 관리자 설정이 없으면 기본 모델을 써야 한다(shall)."

D2. **REQ-AC-CONTRADICTION-PICKER-860**
- **Location**: spec.md:L153 (REQ-008) vs acceptance.md:L28 (AC-001) and plan.md:L94.
- **Problem**:
  - REQ-008 requires the "AI 모델" picker to be shown whenever two or more models are selectable, with no width exception.
  - AC-001 requires "폭 860px 이하의 상세 보기에서는 보이지 않는다". plan.md:94 designs exactly that: it adds the picker to the hide list for the detail view at ≤860px (`app/globals.css:422`, confirmed).
  - An implementation that follows the plan and passes AC-001 therefore violates REQ-008 as written.
  - No AC checks that the picker IS visible in the list view at ≤860px, so hiding it at every width ≤860px would also pass.
- **Severity**: major. **Class**: blocking.
- **Required fix**:
  - Add the exception to REQ-008: "…지금 쓰일 모델을 선택된 상태로 표시해야 하며(폭 860px 이하에서는 목록 보기에서만 보여 준다), …".
  - Add a Then bullet to AC-001: "폭 860px 이하의 목록 보기에서는 'AI 모델' 고르기가 보인다".
  - Mirror both edits in spec-compact.md:24 and :43.
  - Alternative: keep REQ-008 unchanged, remove the hide from plan.md:94, and drop the clause from AC-001.

D3. **RETRY-PATH-UNTESTED**
- **Location**: spec.md:L163 (REQ-010, "다시 시도될 때마다").
- **Problem**:
  - No AC exercises the retry path, where `action: "resume"` re-runs `run()` (runtime/assistant-service.ts:72-83).
  - The second step of AC-003 ("`LITELLM_MODEL`을 `auto2`로 바꿔 다시 정리하기") submits a new job; it does not retry a failed one.
  - The intended behavior appears only in plan.md:102 and in the edge bullet at acceptance.md:194. The definition of done (acceptance.md:215) binds neither.
  - The retry path is where a model resolved before an admin narrowed the list could still be sent, which REQ-011 forbids (spec.md:167).
- **Severity**: major. **Class**: blocking.
- **Required fix**: extend AC-013 (acceptance.md:158-167) rather than adding a new AC, so the count stays within 16.
  - Add to the When: after the failed `strong` job, the admin runs `node scripts/set-user-models.mjs <A> auto`, and A retries the failed job (`action: "resume"`).
  - Add to the Then: the retry sends exactly one LiteLLM request, with `model`=`auto`, and `strong` appears in no request made after the list change.
  - Add AC-013 to the REQ-010 row of the trace table (acceptance.md:233), and mirror the change in spec-compact.md:55.

D4. **NORMALIZATION-UNTESTED**
- **Location**: spec.md:L131 (REQ-003).
- **Problem**:
  - The clause "(이름마다 앞뒤 공백을 지우고, 빈 항목은 버리며, 같은 이름은 처음 것만 남긴다)" has no AC.
  - It appears only as the edge bullet at acceptance.md:190, which the definition of done does not bind.
  - AC-001 uses clean input (`auto,strong`). AC-008 covers `","`, which is empty after normalization and must fail, but no AC covers a successful trim or de-duplication.
- **Severity**: minor. **Class**: blocking.
- **Required fix**:
  - Change When 1 of AC-005 (acceptance.md:70) to `node scripts/set-user-models.mjs <A> " auto , auto ,"`.
  - Add a Then line: "DB의 허용 모델 목록은 `auto` 하나다". This covers trimming, dropping empty items and keeping the first duplicate, and the existing expectations still hold (the selection is cleared and `model`=`auto`).
  - Mirror the edit in spec-compact.md:47.

D5. **VIEW-OUTPUT-CONTRADICTION**
- **Location**: spec.md:L135 (REQ-004) vs acceptance.md:L199 and plan.md:L69.
- **Problem**:
  - For an account with no admin settings, REQ-004 says to print "기본 모델을 쓴다는 사실과 그 이름", with no condition.
  - acceptance.md:199 and plan.md:69 instead say that when the script environment has no `LITELLM_MODEL`, the script prints that the name cannot be known and exits 0.
- **Severity**: minor. **Class**: blocking (internal consistency).
- **Required fix**:
  - Replace the parenthetical in REQ-004 with "(설정이 없으면 기본 모델을 쓴다는 사실과, 스크립트 환경에 `LITELLM_MODEL`이 있으면 그 이름을, 없으면 이 환경에서는 이름을 알 수 없다는 사실을 출력한다)".
  - Mirror the change in spec-compact.md:17.
  - Optional: neither REQ-004 nor AC-002 says what `--reset` does for an account that has no row (exit code and output). State it if a specific behavior is intended.

D6. **VISION-VS-AI-OFF-CONFLICT**
- **Location**: spec.md:L171 (REQ-012) vs spec.md:L177 (REQ-013).
- **Problem**:
  - REQ-012's only condition is "`LITELLM_VISION_MODEL`이 설정된 환경", and the term "공용 사진 모델" (spec.md:36) is not limited to AI mode.
  - REQ-013 requires every account to be handled in 기본 정리 모드 "while `LITELLM_BASE_URL`이나 `LITELLM_MODEL`이 비어 있는 동안".
  - Take an environment with `LITELLM_BASE_URL` and `LITELLM_VISION_MODEL` set and `LITELLM_MODEL` empty. A photo job is then required both to call LiteLLM (REQ-012) and not to (REQ-013).
  - The current code resolves this in favour of REQ-013:
    - `runtime/node/assistant.ts:42` sets `vision: !!(url && model && vision)`.
    - `runtime/assistant-generate.ts:60` sends `if (!url || !model)` to rule mode.
  - AC-011 never sets a vision model, so no AC tests the conflict.
- **Severity**: minor. **Class**: blocking (internal consistency).
- **Required fix**: change REQ-012's condition to "**Where** AI 모드(`LITELLM_BASE_URL`과 `LITELLM_MODEL`이 모두 있음)이고 `LITELLM_VISION_MODEL`이 설정된 환경에서 **When** …", and mirror it in spec-compact.md:31.

D7. **VISION-WITH-UNRESOLVABLE-LIST-UNTESTED**
- **Location**: spec.md:L171 (REQ-012, "계정의 관리자 설정과 관계없이"), plan.md:L105, plan.md:L368 (R9).
- **Problem**:
  - The only AC for REQ-012 (AC-010, acceptance.md:129-135) uses an account with a valid selection.
  - plan.md:105 names the trap itself: in a photo job for an account whose list cannot be resolved, an empty `model` sends the job to rule mode at `runtime/assistant-generate.ts:60`.
  - R9's mitigation cites AC-014, but AC-014 covers only jobs without a photo, and the edge bullet at acceptance.md:197 is not binding.
  - An implementation that passes an empty model would silently turn a photo job into a rule-mode result and violate REQ-012, while every AC still passes.
- **Severity**: minor. **Class**: blocking.
- **Required fix**:
  - In AC-014 (acceptance.md:168-177), add `LITELLM_VISION_MODEL=eye` to the Given.
  - Add the case "D가 사진이 있는 정리하기를 보내면 LiteLLM 요청은 1회, `model`=`eye`이고 작업은 성공한다".
  - Add AC-014 to the REQ-012 row of the trace table (acceptance.md:235), and mirror the change in spec-compact.md:56.

D8. **SETTINGS-RESPONSE-UNSPECIFIED**
- **Location**: spec.md:L149 (REQ-007), acceptance.md:L141 (AC-011), acceptance.md:L168-177 (AC-014).
- **Problem**:
  - plan.md:83 decides that GET returns `choices: []` and `selected: null` both when AI is off and when the model cannot be resolved.
  - REQ-007 states only the empty list, and only for AI-off.
  - No AC reads the settings for a row that cannot be resolved. A 500 there would pass every AC, and it would also break the prompt editor for that account.
- **Severity**: minor. **Class**: optional.
- **Required fix**:
  - Add to REQ-007: "모델을 정할 수 없는 계정에도 빈 목록을 돌려주고, 이 두 경우 지금 쓰일 모델은 없음(`null`)으로 돌려주며".
  - Add to the Then of AC-011: "지금 쓰일 모델은 `null`이다".
  - Add to AC-014: "A와 D가 설정을 읽으면 200이고, 고를 수 있는 모델은 빈 목록, 지금 쓰일 모델은 `null`이다". This can share the AC-014 edit made for D7.

D9. **AC-ASSERTS-UNREQUIRED-OUTPUT**
- **Location**: acceptance.md:L73 (AC-005, Then 1) vs spec.md:L131.
- **Problem**: AC-005 checks "스크립트가 고른 모델을 지웠다고 출력", but REQ-003 only requires printing "저장한 목록과 지금 쓰일 모델".
- **Severity**: minor. **Class**: optional.
- **Required fix**: add "고른 모델을 지웠으면 그 사실도 출력하고" to REQ-003, or remove that clause from AC-005.

D10. **AC-CHECKS-UNSTATED-401**
- **Location**: acceptance.md:L91 and :L97 (AC-007, step 4) vs spec.md:L149.
- **Problem**: AC-007 expects a 401 for an unauthenticated GET. REQ-009 states a 401 for the save only, and REQ-007 does not mention 401. The GET behavior already exists (`runtime/node/prompts.ts:24-28`).
- **Severity**: minor. **Class**: optional.
- **Required fix**: add "로그인하지 않은 요청은 401로 거절하고" to REQ-007, or label the GET check in AC-007 as a regression check of existing behavior.

D11. **TRACE-ROW-REQ001**
- **Location**: acceptance.md:L224.
- **Problem**:
  - REQ-001 also says "이 보관은 Node 런타임에만 두어야 한다". AC-015 is the check that verifies this (Sites and the D1 schema unchanged, acceptance.md:178-186).
  - The trace table maps REQ-001 only to AC-001, and AC-015's heading cites REQ-003, C-12 and C-14.
- **Severity**: minor. **Class**: optional.
- **Required fix**: add AC-015 to the REQ-001 row, and add REQ-001 to AC-015's heading.

D12. **MESSAGE-ASSERTIONS-NEED-JUDGMENT**
- **Location**: acceptance.md:L113, :L81, :L73.
- **Problem**: three ACs leave the message text to the tester's judgment:
  - "이유가 담긴 한국어 안내", in eight cases (AC-008)
  - "가입된 계정이 없다는 한국어 안내" (AC-006)
  - "고른 모델을 지웠다고 출력" (AC-005)
- **Severity**: minor. **Class**: optional.
- **Required fix**: name an expected substring for each case, or state a mechanical rule such as "exit code 1, and the output contains Hangul and the offending argument".

D13. **SECRET-FREE-OUTPUT-UNTESTED**
- **Location**: plan.md:L76 and plan.md:L272.
- **Problem**: the plan forbids printing the LiteLLM key or `DATABASE_URL` in the script output, but no AC checks it.
- **Severity**: minor. **Class**: optional.
- **Required fix**: add to the Then of AC-009 f: "출력에 `LITELLM_API_KEY` 값과 `DATABASE_URL` 값이 없다". For that case, set the key in the child environment.

D14. **UI-RULE-MANUAL-ONLY**
- **Location**: acceptance.md:L12, :L28, :L63.
- **Problem**: whether the picker is visible (show it when there are two or more models) is checked only by hand.
- **Severity**: minor. **Class**: optional.
- **Required fix**: put the rule in a pure function in an `app/*-model.ts` file, which the coverage include already matches (`vitest.config.ts:25`), and unit-test it. Keep the manual check for layout only.

D15. **PICKER-MESSAGE-SLOT-UNDEFINED**
- **Location**: plan.md:L93 vs app/prompt-settings.tsx:L43 and :L172.
- **Problem**: the plan reuses "저장했어요. 다음 AI 요청부터 써요." for the picker. The screen's `result` state is `{ id: ModuleId; … }`, and it is rendered only inside each module section (`result?.id === id`). A message that belongs to no module therefore has no place to appear.
- **Severity**: minor. **Class**: optional.
- **Required fix**: in plan.md §A.2 item 4, name where the picker's message is shown, for example a status line under the picker.

D16. **NON-CANONICAL-FIELD**
- **Location**: spec.md:L15.
- **Problem**: `related_specs` is neither a canonical nor an optional schema field, although the lint accepts it (exit 0).
- **Severity**: info. **Class**: optional.
- **Required fix**: none is required. Do not convert the field to `depends_on`: SPEC-ASSIST-001 and SPEC-ASSIST-002 are `status: draft`, so the dependency pre-flight would block `/moai run` until both are `completed`. If the field is dropped, a prose cross-reference in §2 is enough.

D17. **REFERENCED-SPECS-DRAFT**
- **Location**: .moai/specs/SPEC-ASSIST-001/spec.md and .moai/specs/SPEC-ASSIST-002/spec.md (`status: draft`).
- **Problem**: the features these two SPECs describe are present at HEAD (for example `runtime/node/prompts.ts` and `runtime/assistant-service.ts`), but their status is still `draft`. That lifecycle drift belongs to those SPECs. It is not a D7 BLOCKING finding, because `draft` is not retired, superseded or archived.
- **Severity**: info. **Class**: optional.
- **Required fix**: none in this SPEC. Handle it in the sync phase of those SPECs.

## Regression Check

N/A: this is iteration 1.

## Testing-Level Assessment (moai-ref-testing-pyramid)

| Level | ACs | Fit |
|---|---|---|
| Unit: pure function, fake `fetch`, or a stub | AC-009 a-e; AC-012 (status handler with a settings stub or the test DB) | Correct. The comparison function takes `fetch` as an argument (plan.md:75). |
| Script execution on PG18 (`spawnSync`) | AC-002 steps 1-3, AC-006, AC-008, AC-009 f | Correct. The exit code and the output are the contract. |
| DB integration on PG18 with a fake LiteLLM | AC-001, AC-002 step 4, AC-003, 004, 005, 007, 010, 011, 013, 014 | Correct. The risk sits at the DB/API boundary: a conditional UPDATE limited to the account's own row, and a DB lookup on every job. |
| Container smoke test | AC-015 | Correct. The runtime image copies only listed files (`Dockerfile:15-20`), so the "no module-not-found error" check catches a missing COPY for the new script or `runtime/assistant-models.ts`. The `drizzle` pathspec does not match `drizzle-postgres/` (`git ls-files -- drizzle` lists 0 postgres paths), so the new migration does not trip the unchanged-files check. |
| Manual UI | Part of AC-001, AC-004 | Acceptable for layout. The visibility rule could be a unit test instead (D14). |

The tests lean toward the integration level, which suits a feature whose correctness lives in SQL conditions and per-job lookups. The resolver and the name rule are planned as a pure module with its own unit tests (`runtime/assistant-models.test.ts`, spec-compact.md:68). The defects are missing cases (D3, D4, D7), not tests placed at the wrong level.

## Mechanical Checks Run (this audit, HEAD 3778d1a)

| Check | Command | Observed |
|---|---|---|
| SPEC lint | `moai spec lint .moai/specs/SPEC-ASSIST-003/spec.md` | exit 0, "No findings — all SPEC documents are valid" |
| Text after the shall marker | awk over spec.md:113-186, split on `\(shall( not)?\)` | Lines 121, 125, 131, 135, 143, 149, 153, 157, 171, 177, 181, 185 → `tail=[.]`. Lines 139, 163, 167 → a trailing sentence. |
| REQ / AC / Out of Scope counts | `grep -c` for `^### REQ-ASSIST-003-`, `^### AC-ASSIST-003-`, `^### Out of Scope — ` | 15 / 15 / 8 |
| D7 references | `grep -Eo 'SPEC-([A-Z][A-Z0-9]+-)+[0-9]+' spec.md plan.md acceptance.md \| sort \| uniq -c`, plus `grep '^status:'` on each referenced SPEC | ASSIST-001 draft, ASSIST-002 draft, INFRA-001 completed |
| D8 | `grep -c syscall` on the three artifacts | 0 / 0 / 0 |
| MP-7 | `grep -rn 'NEEDS CLARIFICATION' .moai/specs/SPEC-ASSIST-003/` | no output, exit 1 |
| Backend selection | `grep -rn audit_model .moai/config/` | no output, so the audit is Claude-only |
| Plan citation spot-check | `sed -n` on runtime/assistant-service.ts:1-90 | `:45 const user = await deps.user();`, `:46 if (!user) return unauthorized();`, status branch at `:48-51`. This confirms plan.md:117. |
| spec_audit MCP | `mcp__moai__spec_audit(filter_spec=SPEC-ASSIST-003)` | `total_specs: 0`, because the SPEC directory is untracked. Not used as evidence. |

## Gaps (not verified)

- No code or tests were run; this is a plan-phase audit.
- The unverified items listed in plan.md §B.3 (U1-U5) remain open, as the plan intends.
- spec-compact.md was compared with the originals only for REQ-004, 005, 008, 010, 011 and 012 and for AC-001, 005 and 008. Those lines match the originals, so the defects above repeat there. Lines outside that set were not diffed.
- The shape of LiteLLM's `/v1/models` response and Node 24 type stripping inside the runtime image were not exercised. AC-009 and AC-015 cover both in the run phase.

## Residual Risk

- The aggregate score (0.783) sits close to the threshold. Clarity and Traceability are expected to rise once D1-D7 are fixed, but that has not been observed yet.
- The edits for D2, D3, D4 and D7 change AC text. The iteration-2 regression check has to confirm that the expectations already in AC-001, AC-005, AC-013 and AC-014 still hold after the additions.

## Recommendation

FAIL. All of the fixes below are text edits inside `.moai/specs/SPEC-ASSIST-003/`. manager-spec should apply them in this order:

1. **D1**: rewrite REQ-005 (spec.md:139), REQ-011 (:167) and REQ-010 (:163) so that every obligation sits inside a shall clause, using the text given in D1.
2. **D2**: add the ≤860px exception to REQ-008 (spec.md:153), and add the list-view Then bullet to AC-001 (acceptance.md:28).
3. **D3**: extend AC-013 so the admin narrows the list and A then retries the failed job; expect `model`=`auto` on the retry.
4. **D4**: change When 1 of AC-005 to `" auto , auto ,"` and expect the single-entry list `auto`.
5. **D5**: amend the parenthetical in REQ-004 (spec.md:135) to match acceptance.md:199.
6. **D6**: add the AI-mode condition to REQ-012 (spec.md:171).
7. **D7**: add a photo case with `LITELLM_VISION_MODEL=eye` to AC-014. Adding D8's settings-read check in the same edit costs one more line.
8. Mirror every REQ and AC text change in spec-compact.md (lines 17, 18, 24, 29, 30, 31, 43, 47, 55, 56).
   - Update the trace rows for REQ-010 (acceptance.md:233) and REQ-012 (:235), and REQ-001 (:224) if D11 is taken.
   - The fixes above keep the AC count at 15, under the Tier M ceiling of 16.
9. Record the revision in HISTORY (spec.md:20-24).

D8-D17 are optional and left to the orchestrator. The iteration-2 re-audit is scoped to D1-D7, plus a regression check on the edited lines.
