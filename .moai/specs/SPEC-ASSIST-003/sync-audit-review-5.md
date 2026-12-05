# SPEC-ASSIST-003 수정 4회차 재감사 (sync-auditor, F17 한정)

> 저장: 2026-12-05 오케스트레이터가 sync-auditor 반환문의 핵심을 옮겨 적었다. 긴 절대 경로는 작업 트리 기준 상대 경로로 줄였다.

대상: HEAD `4e00e92`, 델타 `d04c556..4e00e92`(코드 변경은 `app/prompt-settings.tsx` 한 줄, 그 밖은 주석과 `progress.md`)

Verdict: PASS
Overall Score: 0.91

sync로 넘겨도 된다. 위임 기준(Critical/High만 보안 FAIL)의 판정이다. SPEC의 strict 프로필(보안 지적이 하나라도 있으면 FAIL)을 적용하면 FAIL이다.

## F17

해결. AC-ASSIST-003-016 프록시 경유·직접 접속 31/31(조율자), 지연 없는 전환 B 행 6/6 그대로, 앞 문서의 대기 선택 전송 없음.

## 남은 경로 (둘 다 optional, 보안 Low)

| 경로 (전체 빌드 Chrome 159 headless) | `d04c556` | `4e00e92` |
|---|---|---|
| B가 정상 로그인한 뒤 [뒤로](뒤로·앞으로 캐시) | 안 돌림 | 앞 문서 복원 없음, 노출·저장 없음 |
| 첫 화면 로딩 중 [뒤로], A의 저장이 `/login`에서 이미 끝남 | 노출 없음 | B에게 A의 목록이 보임 (F22, 이번 델타가 만듦) |
| 첫 화면 로딩 중 [뒤로], A의 저장이 아직 미완 | B 행 바뀜 | B 행 바뀜 (F23, 이전부터) |

- F22 위치 `app/prompt-settings.tsx:173`. 수정안 A: `{ pick.done = true; return undefined; }`. F23은 남음.
- F23 위치 `app/prompt-settings.tsx:170-176`. `@MX:REASON`의 "저장되지 않는다"는 이 경로에서는 맞지 않음. 수정안 B: `prompt-settings.tsx`에서 `latestPick`·`modelSaves`를 처음 값으로 되돌리는 함수를 내보내고 `app/login/page.tsx` 성공 분기에서 `window.location.replace` 앞에 부름(두 파일 모두 §A.4 안). 시제품 B: [뒤로] 두 장면 노출·저장 없음(F22도 닫힘), 프록시 경유 AC-016 31/31.
- 공통 전제: F17 전제 + B가 첫 화면이 열리기 전에 [뒤로]. F22는 되살아난 화면에서 AI 지시문까지 열어야 하며 DB는 바뀌지 않음. F23은 B에게 허용된 이름만 저장. 새로고침하면 끝남.
- 비차단 판단 근거: 인수 기준 16개의 장면은 모두 통과, 로딩 중에 일부러 [뒤로]를 누르는 조작이 더 필요, 어떤 인수 기준도 방문 기록 이동을 다루지 않음. 적용하지 않으면 F22·F23을 PR 설명에 적기를 권함.

## 정상 사용 영향

버려지는 정상 선택 없음(고르기는 `/`에서만). 예외(코드 확인): 로그아웃 요청이 네트워크에서 실패해도 `/login`으로 가므로 세션이 살아 있어도 대기 선택은 버려지고, [뒤로]로 돌아오면 앞선 "저장했어요" 줄이 보일 수 있음.

## 점수

Functionality 92 · Security 90(Low 2건) · Craft 88(수정 줄은 저장소 시험 밖, F21) · Consistency 93. 가중 조화 평균 0.91.

## 확인하지 못한 것

Firefox, Safari, Android Chrome, 화면 있는 Chrome(뒤로·앞으로 캐시 결과는 headless Chrome 159 한정), [중지] 뒤 [뒤로], 실제 네트워크 정체(행 잠금·중계 보류로 대신), 시제품 A는 [뒤로] 두 장면만, 두 시제품의 lint·typecheck·시험, 운영 경로, OWASP 스킬·codex·GLM 교차 감사.

## 증거

`.moai/state/verify/SPEC-ASSIST-003/`: `audit-fix4-back.mjs`, `audit-fix4-back-{head,r3,proto,proto-b}.txt`, `audit-fix4-account-switch-proto-b-proxy.txt`, `audit-fix4-ac016-proto-b-proxy.txt`

## 오케스트레이터 확인

- HEAD `4e00e92`, 작업 트리 깨끗. `pn-`·audit 컨테이너와 이미지 0.
- `audit-fix4-back-head.txt`(BW-done 노출 YES, BW-pend B 행 변경 YES), `audit-fix4-back-proto-b.txt`(둘 다 no/no), `audit-fix4-ac016-proto-b-proxy.txt`(failed=0)를 직접 열어 확인.
- 새로 더한 `@MX:WARN`·`@MX:ANCHOR`에는 모두 `@MX:REASON`이 있음(diff grep).
