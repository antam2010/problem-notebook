# SPEC-ASSIST-003 수정 2회차 부분 감사 (sync-auditor)

> 저장: 2026-12-05 오케스트레이터가 sync-auditor 반환문의 핵심을 옮겨 적었다. 긴 절대 경로는 작업 트리 기준 상대 경로로 줄였다.

대상: `a2c2b12..9c51bfa`(수정 `5c6ffc0`, SHA 기록 `9c51bfa`)

Verdict: FAIL
Overall Score: 0.84

FAIL 근거: 이번 델타가 만든 F14가 REQ-ASSIST-003-008을 어긴다. 위임받은 보안 필수 기준(Critical/High)에는 걸리지 않는다(Low). strict 프로필로도 FAIL.

## 지적 해결

| 지적 | 판정 | 확인 |
|---|---|---|
| F11 | 해결 | 2차원 2종·하한 지정·빈 배열에서 GET 200 빈 목록, 저장 200, `up:false`, LiteLLM 호출 0, 스크립트 보기 종료 0. 2차원은 운영 이미지에서도 |
| F12 | 해결(같은 계정·같은 탭) | 무작위 24회(고르기 115, 이탈·복귀 54, 지시문 저장 16, 502·400 섞음)에서 화면과 서버 일치, 저장 겹침 0 |
| F13 | 해결 | 운영 이미지 실서버에서 관리자 목록 변경 뒤 지시문 저장 시 갱신. 모델 저장이 남아 있으면 반영하지 않음 |

## 새 지적

### F14 [minor, 보안 Low] [blocking] 재현됨 — 계정 전환

- 위치: `app/prompt-settings.tsx:82`, `:170`, `:176`
- 원인: `load()`가 모듈 저장 사슬을 기다려 그 `models`를 적용(99~102행), 실패한 저장이 앞선 저장의 `models`를 이어받음(176행), 사슬이 로그아웃 뒤에도 이어짐(170행). 로그아웃(`app/notebook.tsx` signOut)과 로그인(`app/login/page.tsx`)이 클라이언트 이동이라 같은 문서가 유지된다.
- 재현(운영 이미지 + 실브라우저, 실제 로그아웃 버튼·로그인 양식, A의 저장은 A 행 잠금으로 붙잡음):

| 장면 | `9c51bfa`(2회차) | `a2c2b12`(1회차) |
|---|---|---|
| S1 A가 한 번 고름 | B 화면에 A의 전체 목록·선택·"저장했어요" | B 화면 그대로 |
| S1b B에는 설정 없음 | 고르기 없던 B 화면에 A의 목록 | 그대로 |
| S2 A가 두 번 고름 | B가 고르지 않았는데 B 행에 `selected=shared` | 같음 |
| S3 B의 저장이 네트워크 실패 | B 화면에 A의 목록 | 노출 없음 |
| S4 A의 대기 선택이 B 세션에서 실패 | B 화면에 A의 목록 | 노출 없음 |

- 1회차부터: 대기 선택이 B 세션으로 저장(S2). 1회차 재감사에서 놓침. `26a83d8`에는 대기열이 없어 두 현상 모두 없음(코드 확인).
- 2회차가 만듦: 목록 노출(S1·S1b·S3·S4), 대기 선택 표시, 앞 계정의 결과 안내.
- 전제: 한 탭을 두 계정이 이어 씀 + A의 저장 응답이 로그아웃, B 로그인, AI 지시문 열기까지 수 초 이상 오지 않음. 노출은 모델 이름과 선택뿐. 서버 권한 검사는 정상이고 쓰기는 B에게 허용된 이름만.
- 다른 탭에서 계정을 바꿔도 대기 선택은 새 계정 쿠키로 나감(코드 확인, 재현 안 함).

수정 선택지:

| 선택지 | 파일 | §A.4 | 닫는 것 | 남는 것 | 확인 |
|---|---|---|---|---|---|
| L(감사 권장) 로그인 성공 뒤 `window.location.replace("/")` | `app/login/page.tsx` 약 3줄 | 밖 | 노출·쓰기(같은 탭) | 다른 탭 | 운영 이미지 5장면 모두 통과 |
| N 로그아웃 때 `window.location.replace("/login")` | `app/notebook.tsx` 약 3줄 | 밖 | L과 같음, 남은 요청을 로그아웃 때 버림 | 다른 탭 | 실행 안 함 |
| I 다른 저장의 `models`를 쓰지 않고 다시 읽기 | `app/prompt-settings.tsx` 2줄 | 안 | 목록 노출 | S2 쓰기, A의 대기 선택 표시·"저장했어요" 줄, 읽기 요청 추가 | 운영 이미지 확인 |
| S 선택에 계정 표시, 보내기·반영 전에 `GET /api/session` 대조 | `app/prompt-settings.tsx` 약 15~20줄 | 안 | 노출·쓰기·다른 탭의 대기 선택 | 요청·코드·시험 증가, 대조와 전송 사이 짧은 틈 | 실행 안 함 |

PATCH 본문에 계정 칸을 더하면 AC-ASSIST-003-001에 어긋나고, 화면을 벗어날 때 대기열을 비우면 F12가 되살아난다.

### F15 [optional]
- `app/prompt-settings.tsx:170` — 응답 없는 저장 하나가 같은 탭의 이후 모델 저장을 막고, 고른 값이 안내 없이 선택된 것처럼 보인다(1회차는 새 선택을 바로 저장). 수정안: 저장 대기 안내. 제한 시간은 늦게 처리된 요청이 순서를 뒤집을 수 있어 함께 판단.

### F16 [optional]
- `runtime/node/prompts.ts:57` — 2차원(및 하한 지정) 목록의 원소로 `PATCH {model}`을 보내면 200과 빈 목록이 응답되고 `selected`에 저장. 생성은 LiteLLM 호출 없이 실패, 화면에는 고르기가 없어 API 직접 호출로만 가능. 목록을 다시 지정할 때 그 이름이 있으면 선택이 되살아남. 수정안: 갱신 조건에 `coalesce(array_ndims(allowed), 1) = 1`(2차원만 막음, 하한 지정 배열은 읽기와 같은 판정 필요). `26a83d8` 이후 바뀌지 않은 동작.

관찰: 지시문 저장 응답으로 선택이 바뀌어도 목록이 2개 이상이면 앞선 "저장했어요" 줄이 남음(코드 확인).

## 점수

Functionality 82(FAIL: F14가 REQ-008 위반) · Security 80(위임 기준 PASS, Low 1) · Craft 88(새 TS 구문 98.9%, 계정 전환 장면은 시험에 없음) · Consistency 93. 가중 조화 평균 0.84.

## 확인하지 못한 것

조율자 전체 게이트 재실행 안 함, 선택지 N·S와 다른 탭 전환 미실행, `26a83d8` 계정 전환은 코드로만, 지연은 DB 행 잠금(실제 네트워크 정체 아님), 실제 휴대폰·Safari·Firefox·화면 읽기·배포 LiteLLM·GitHub CI·k3s 미확인, OWASP 스킬·codex·GLM 교차 감사 미실행.

## 정리

소스·시험·SPEC 미수정, 커밋·푸시 없음, `.env` 미열람. 감사 이미지 4개·컨테이너·네트워크 삭제. scratchpad의 임시 폴더는 남음(앞 회차에 삭제 명령이 훅에 막혔음).

## 증거

`.moai/state/verify/SPEC-ASSIST-003/`: `audit-fix2-f11-probes.txt`, `audit-fix2-ui-probe.txt`, `audit-fix2-ui-probe-r1.txt`, `audit-fix2-e2e-image.txt`, `audit-fix2-e2e-browser.txt`, `audit-fix2-newcode-coverage.txt`, `audit-fix2-account-switch.mjs`, `audit-fix2-account-switch-{head,round1,proto-login,proto-reread}.txt`, `audit-fix2-q4-probes.txt`

## 오케스트레이터 확인

- HEAD `9c51bfa`, 작업 트리 깨끗. `pn-`·audit 컨테이너와 `pn-` 이미지 0.
- `account-switch-head/round1/proto-login/proto-reread` 결과를 직접 열어 위 표와 일치함을 확인.
- Security Guardian 경고(path-traversal, hardcoded-secret)는 추적 밖 감사 시험 파일의 상대 경로 import와 일회용 시험 비밀번호다. verify 폴더에서 `sk-` 키·개인 키 패턴 0건.
- `app/login/page.tsx`와 `app/notebook.tsx`는 plan.md §A.4에 없다. Sites 판은 `runtime/sites/account.ts`의 ChatGPT 로그인 링크를 쓴다.
