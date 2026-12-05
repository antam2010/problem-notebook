# SPEC-ASSIST-003 수정 3회차 재감사 (sync-auditor)

> 저장: 2026-12-05 오케스트레이터가 sync-auditor 반환문의 핵심을 옮겨 적었다. 긴 절대 경로는 작업 트리 기준 상대 경로로 줄였다.

대상: HEAD `d04c556`, 델타 `9c51bfa..d04c556`(소스 변경은 `app/login/page.tsx` 하나)

Verdict: FAIL
Overall Score: 0.86

앞 계정 화면의 노출은 닫혔지만, 앞 계정이 고른 모델이 새 계정에 저장되는 문제가 남았다. 2회차에서 감사가 권한 "로그인 뒤 새로 읽기가 노출과 쓰기를 닫는다"는 판단은 틀렸다(컨테이너 포트 직접 접속에서만 확인했었다).

## AC-ASSIST-003-016

| Then | 직접 접속(조율자 31/31) | 전달 프록시 경유(감사) |
|---|---|---|
| A 전용 이름 없음, S1b 고르기 없음 | 충족 | 충족 |
| B의 선택 값 `b-model` | 충족 | S2·S4 실패 |
| 안내 줄 | 충족 | 충족 |
| B의 DB 행 그대로 | 충족 | S2·S4 실패 |

프록시 경유 `checks=31 failed=4`. 인수 기준의 Given은 직접 접속을 요구하지 않는다. 문서상 운영 경로 `Cloudflare → 호스트 nginx → k3s Traefik → Pod`(`.moai/project/tech.md:154`)는 확인하지 못했다.

## 새 지적

### F17 [minor, 보안 Low] [blocking] 재현됨
- 위치: `app/prompt-settings.tsx:170-176`, `app/login/page.tsx:29-31`
- 새로 읽기를 해도 앞 문서의 대기 선택 전송은 멈추지 않는다.
  - (a) 로그인 뒤 새 첫 화면 응답이 늦는 동안 A의 저장이 끝나면 앞 문서가 대기 선택을 B의 세션으로 보낸다(`PATCH {model:"shared"}` → 200). localhost에서 그 틈은 5~14ms.
  - (b) 지연이 없어도, 새 문서가 앞 문서를 대신하는 순간 Chrome이 A의 남은 저장을 실패 처리하고 앞 문서가 곧바로 대기 선택을 보낸다.

| 접속 경로(각 6회) | 앞 문서의 전송 시도 | B 행 바뀜 |
|---|---|---|
| 컨테이너 포트 직접 | 6/6 | 0/6 |
| 전달 프록시(취소를 앱에 넘기지 않음) | 6/6 | 6/6 |
| nginx 1.27 `proxy_pass` + `Host` | 6/6 (PATCH 499) | 0/6 |

- 전제: 같은 탭, A의 첫 저장이 로그아웃과 B 로그인 동안 수 초 응답 없음, A가 그 사이 두 번째로 고름. 노출 없음, B에게 허용된 이름만 저장, 서버 권한 검사 정상.
- 수정안(§A.4 안): `app/prompt-settings.tsx`의 `if (latestPick !== pick) return waited;` 아래에 `if (window.location.pathname === "/login") return waited;`. L 유지, `@MX:NOTE` 수정, AC-016 확인에 프록시 경유 실행 추가.
- 시제품: 프록시 경유 31/31, 지연 없는 전환 4회 모두 앞 문서가 대기 선택을 보내지 않음, B 행 그대로.
- 대안: 로그아웃도 `window.location.replace("/login")`(`app/notebook.tsx:41`, §A.4 밖). 31/31, 대기 선택은 쿠키 삭제 뒤에 나가 B 행 그대로(4회).

### F18 [optional]
감사 스크립트 `audit-fix2-account-switch.mjs:147`의 `B's row changed`가 잠금 해제 전후만 비교해 로그인 순간의 저장을 놓친다. `fix3-ac016-then.mjs`는 처음 값과 비교해 잡는다. AC-016 확인 방법 문구도 함께 맞출 것.

### F19 [optional]
`app/login/page.test.ts:5-6` — 로그인 화면이 라우터를 쓴다는 주석과 `next/navigation` 대역이 남음(§A.4 밖).

### F20 [optional]
`spec.md:70` D15 "로그인 변경은 두지 않는다"가 §5("로그인 방식 변경")보다 넓게 읽힘. 실질 모순은 아님(manager-spec).

### F21 [optional]
`.tsx`는 커버리지 `include` 밖이라 `router.replace`로 되돌려도 커밋된 시험은 실패하지 않음. 시험을 더하거나 브라우저 확인에 의존함을 PR 설명에 적을 것.

## 회귀·기타

- 로그인 성공(새 문서, 방문 기록 증가 없음)·실패(안내·버튼 복귀) 회귀 없음. 서버 HTML 시험 통과. Sites는 성공 분기에 닿지 않음.
- 미룬 지적 F4·F6·F8·F9·F10·F15·F16의 심각도 인정. F15는 F17의 전제("두 번째 고르기")를 만들기 쉽게 하지만 심각도는 올리지 않음.

## 점수

Functionality 84(FAIL) · Security 86(위임 기준 PASS) · Craft 85 · Consistency 92. 가중 조화 평균 0.86. strict 프로필로도 FAIL.

권장: F17 한 줄 적용 → `audit-fix3-account-switch-front.mjs` `proxy`로 31/31 확인과 기존 게이트 재실행 → F17에 한정한 재감사. 고치지 않고 받아들이면 plan.md §G R16, AC-016, progress.md의 "PASS"를 실제 범위에 맞게 고쳐야 함.

## 확인하지 못한 것

운영 경로에서 취소된 요청이 앱에 닿는지, Firefox·Safari·실제 휴대폰·화면 있는 Chrome·뒤로 앞으로 캐시, 실제 네트워크 정체(행 잠금·프록시 보류로 대신), 시제품의 lint·typecheck·시험·설정 화면 확인(72개), OWASP 스킬·codex·GLM 교차 감사.

## 증거

`.moai/state/verify/SPEC-ASSIST-003/`: `audit-fix3-account-switch-front.mjs`, `audit-fix3-account-switch-head-proxy.txt`, `audit-fix3-ac016-head-proxy.txt`, `audit-fix3-window.mjs`, `audit-fix3-window-head.txt`, `audit-fix3-teardown.mjs`, `audit-fix3-teardown-head.txt`, `audit-fix3-teardown-head-nginx.txt`, `audit-fix3-ac016-proto-p-proxy.txt`, `audit-fix3-teardown-proto-p.txt`, `audit-fix3-ac016-proto-n-proxy.txt`, `audit-fix3-teardown-proto-n.txt`

## 오케스트레이터 확인

- HEAD `d04c556`, 작업 트리 깨끗. `pn-`·audit 컨테이너와 이미지 0.
- `audit-fix3-ac016-head-proxy.txt`(failed=4), `teardown-head`(6/6 바뀜), `teardown-head-nginx`(0/6, 499), `teardown-proto-p`(0/4), `ac016-proto-p-proxy`(failed=0)를 직접 열어 확인.
- 증거 폴더에 `sk-` 키·개인 키 패턴 0건. scratchpad에 `.env` 사본 없음.
