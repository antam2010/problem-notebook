# SPEC-ASSIST-003 사후 감사 보고 (sync-auditor)

> 저장: 2026-12-05 오케스트레이터가 sync-auditor의 반환문을 옮겨 적었다. 이 에이전트의 지침이 보고서 `.md` 작성을 금지한다. 긴 절대 경로의 앞부분(작업 트리 루트)은 줄였다.

SPEC: SPEC-ASSIST-003 (Tier M, harness thorough)
대상: HEAD `26a83d8`, 기준 `3778d1a`

Verdict: PASS
Overall Score: 0.93

인수 기준 15개가 모두 통과했고, 보안 결함과 판정을 막는(blocking) 지적은 없다. 지적 10건은 모두 선택(optional)이다.

## 판정 기준의 충돌

위임문은 평가 프로필로 strict를 지목하면서, 가중치(40/25/20/15)와 커버리지 기준(새 코드 85%)은 default 프로필 값을 지시했다. 판정에는 위임문의 수치를 적용했다.

| strict 기준 | 결과 |
|---|---|
| 네 차원 모두 0.80 이상 | 충족 |
| 보안 결함 0건 | 충족(아래 "보안 관찰" 2건은 결함으로 세지 않음. 결함으로 세면 strict에서는 FAIL) |
| 커버리지 90% 이상 | 새 TS 코드는 충족(구문 98.8%). 저장소 전체(lines 83.77%)에 적용하면 미달. 기준선도 82.66% |
| 뮤테이션 80% 이상 | 전용 도구가 없어 손으로 고른 표본 36개 확인, 36개 모두 잡힘 |
| 모든 경계 상황을 시험으로 확인 | 일부는 감사 확인으로만 봄(F5) |

## 차원별 점수

| 차원 | 점수 | 판정 | 근거 |
|---|---|---|---|
| Functionality (40%) | 93 | PASS | `Tests 610 passed (610)`, 화면 `checks=35 failed=0`, AC 15/15 |
| Security (25%) | 96 | PASS | `found 0 vulnerabilities`, `set "selected" = $1 where ("assistant_models"."owner" = $2 and $3 = any("assistant_models"."allowed"))` |
| Craft (20%) | 92 | PASS | 새 줄 커버리지 statements 85/86 (98.8%), branches 63/63, functions 21/22. 표본 뮤테이션 36/36 |
| Consistency (15%) | 92 | PASS | lint `8 problems (0 errors, 8 warnings)`(모두 바뀌지 않은 파일), typecheck 0 |

## 인수 기준 15개

D = `runtime/node/assistant-models.db.test.ts`. 단언을 읽고 PostgreSQL 18에서 전체 시험을 다시 돌렸다.

| AC | 판정 | 확인한 근거 |
|---|---|---|
| 001 | PASS | D:126, D:352, 화면 [AC-001] 전부, 운영 이미지 실브라우저 |
| 002 | PASS | D:375 |
| 003 | PASS | D:146 |
| 004 | PASS | D:161, 화면 [AC-004] 1280px·390px |
| 005 | PASS | D:408, D:234 |
| 006 | PASS | D:434 |
| 007 | PASS | D:171, 감사 확인 P4(`aut`, `AUTO`, 배열, 객체는 400) |
| 008 | PASS | D:457의 8개 경우 |
| 009 | PASS | `runtime/assistant-models.test.ts`, D:496, P8(느린 응답·큰 401·끝나지 않는 본문) |
| 010 | PASS | D:247 |
| 011 | PASS | D:267의 두 경우 |
| 012 | PASS | 상태 시험 4건, a는 `3778d1a` 원본 + 설정 읽기 대역 사본으로도 통과 |
| 013 | PASS | D:284, D:543, Q3 |
| 014 | PASS | D:294와 사진 모델 없는 실패 시험 |
| 015 | PASS | Sites diff 없음, 두 빌드·`docker build` 0, 이미지 안 사용법과 종료 1 |

화면 확인 스크립트 `m3-browser-check.mjs`는 acceptance.md와 맞고, 다시 돌려 35/35.

## 지적 목록 (모두 optional)

- **F1 [minor]** `app/prompt-settings.tsx:120` — 지시문 저장 중에 모델을 바꾸면 요청도 안내도 없이 선택이 되돌아간다. 지시문 카드의 "저장했어요…"만 보여 모델도 저장됐다고 오해할 수 있다(`PATCH bodies={"moduleId":"exam","prompt":"새 지시"} during=auto settled=auto`). 반대로 모델 저장 중에는 지시문 카드 4개가 잠깐 잠긴다. REQ-ASSIST-003-008의 "곧바로 저장을 요청"에서 요청 한 번 동안 벗어난다. 수정안: 모델 저장 진행 상태를 지시문 저장과 분리하고, 진행 중에 고른 마지막 값은 앞선 저장 뒤에 보낸다.
- **F2 [minor]** `runtime/node/prompts.ts:25`, `scripts/set-user-models.mjs:42` — 손으로 쓴 SQL로 `allowed`에 SQL NULL 원소가 들어가면 드라이버가 문자열 `"NULL"`로 읽어 모델이 된다(`api={"choices":["NULL","auto"],"selected":"NULL"}`). 스크립트와 앱은 NULL을 넣지 못한다. 수정안: 두 읽기에서 `array_remove(allowed, null)` 또는 CHECK 제약, DB 시험 추가.
- **F3 [minor]** `app/prompt-settings.tsx:128` — 관리자가 목록을 줄인 뒤 열린 화면에서 빠진 모델을 고르면 거절·되돌리기는 되지만 빠진 모델이 새로고침 전까지 목록에 남는다. 수정안: 400을 받으면 설정을 다시 읽는다.
- **F4 [optional]** `app/prompt-settings.tsx:129` — 모델 저장 중 연결이 끊기면 영어 `Failed to fetch`가 보인다(기존 지시문 저장도 같음). 수정안: 서버 응답이 아닌 오류는 "저장하지 못했어요."
- **F5 [optional]** D — 저장·목록 축소 겹침, 설정 없는 계정의 `--reset`, `LITELLM_MODEL` 없는 `--reset`, 계정 삭제 시 설정 삭제는 저장소 시험이 고정하지 않는다(감사 확인 P2·P3·P6·P9는 정상). 수정안: `.moai/state/verify/SPEC-ASSIST-003/audit-probes.test.ts`의 해당 사례를 저장소 시험으로 옮긴다.
- **F6 [optional]** `runtime/node/prompts.ts:35`, `runtime/node/assistant.ts:27` — AI 모드 판단이 두 곳에 복제. 수정안: 공통 설정 모듈.
- **F7 [optional]** `runtime/assistant-models.ts:30` — `@MX:ANCHOR` 설명이 호출 지점 수를 틀리게 적었다(5곳, 지정 명령 `set-user-models.mjs:64`도 부름).
- **F8 [optional]** `scripts/set-user-models.mjs:36` — 가입되지 않은 이메일이어도 LiteLLM을 먼저 조회해 경고 뒤 "가입된 계정이 없어요"가 나올 수 있다(DB 변화 없음).
- **F9 [optional, 신뢰도 낮음]** `scripts/set-user-models.mjs:80` — 인코딩하지 않은 `@`와 `,`가 든 비밀번호의 잘못된 `DATABASE_URL`에서 60초 안에 끝나지 않음(비밀값 미출력, postgres.js 다중 호스트 해석 추정).
- **F10 [optional]** `runtime/node/assistant.ts:42` — 텍스트 모델을 정할 수 없는 계정은 사진 모델이 있어도 `up: false`라 화면이 사진 요청까지 막는다. DB를 직접 고쳐야 생기는 상태.

## 보안 검토

결함 없음.

| 항목 | 결과 |
|---|---|
| 계정별 권한 | 세션 계정만, 본문 `owner` 무시, 로그인 없음·위조 쿠키 401 |
| SQL 매개변수화 | 갱신 문장 하나, `$1`~`$3` |
| 키·LiteLLM 주소 | API 본문, 스크립트 출력, 앱 로그에 없음 |
| 클라이언트가 보낸 모델 | 생성·상태 확인·재시도 모두 무시 |
| 저장과 목록 변경 겹침 | 행 잠금을 겹쳐도 400, 목록 밖 값 남지 않음 |
| 설정을 못 읽을 때 | 작업 실패, LiteLLM 호출 0회 |
| 스크립트 입력 | DB 연결 전 검사, DB 오류에서 비밀번호 미출력 |
| CSRF | 다른 Origin의 PATCH 403 |
| 의존성 | 변화 없음, `npm audit --omit=dev` 0건 |

보안 관찰(결함 아님): DB 오류 문구에 호스트·포트·사용자·DB 이름이 나올 수 있다(컨테이너 관리자 터미널, 비밀번호 없음). 상태 확인 캐시가 모델 이름별이라 한 계정이 30초에 허용 모델 수(최대 20)만큼 확인을 일으킬 수 있다(D26 설계).

`create-user.mjs`·`migrate-postgres.mjs`의 `DATABASE_URL` 출력은 위임문대로 판정에서 뺐다.

## TRUST 5

Tested PASS(610/610, 새 TS 구문 98.8%·분기 100%·함수 95.5%, 관리자 스크립트 줄 97.3%, 화면 35/35) · Readable PASS(F7) · Unified PASS(F6) · Secured PASS · Trackable PASS.

## 정적 검토

목적 정합(D13~D27, plan.md §G 금지 방식 없음) · 동작 보존(설정 없는 계정은 전과 같음, 지시문 저장·되돌리기 그대로, Sites·D1·의존성·PRESERVE 불변) · 부작용(새 표를 읽으므로 마이그레이션 필수, k3s initContainer와 이미지 CMD가 적용) · 죽은 코드 없음 · 끝단 흐름(운영 이미지+PostgreSQL+가짜 LiteLLM HTTP 27/27, 실브라우저 8/8) · MX 태그 plan.md §I 10개 모두.

## 증거 (26a83d8 대상)

`npm run test:db -- --coverage --reporter=verbose` 0 (19 files, 610 passed; 81.49/76.15/87.09/83.77) · lint 0(경고 8) · typecheck 0 · build:node·build 0 · drizzle-kit generate(임시 사본) `No schema changes` · 감사 이미지 사용법 출력 exit 1.

증거 파일(`.moai/state/verify/SPEC-ASSIST-003/`): `audit-testdb-coverage.txt`, `audit-m3-browser-check.txt`, `audit-newcode-coverage.txt`, `audit-script-coverage.txt`, `audit-mutation.txt`, `audit-probes*.txt`, `audit-e2e-image.txt`, `audit-e2e-browser.txt`, `audit-ui-probe.txt`, `audit-image-usage.txt`.

감사 확인 첫 묶음 11건 중 10건 통과, P7 시간 초과(F9 주소) 후 재실행 통과. 둘째 5/5, 셋째 F2 관찰 1건.

## 확인하지 못한 것

배포 LiteLLM의 `/v1/models`·오류 응답(U1), GitHub CI(푸시 전, 새 CI 단계 YAML 본문 미실행), k3s `kubectl exec`, 실제 휴대폰·Safari·Firefox·화면 읽기, Node 22.13~22.17 타입 지우기, LSP, `moai-ref-owasp-checklist` 스킬 없음(직접 점검), codex·GLM 교차 감사 미실행, 기준 커밋 커버리지 재측정, 뮤테이션은 표본, 문서는 sync 범위.

## 남은 위험

마이그레이션 없이 새 코드가 뜨면 AI 생성과 상태 확인이 실패한다. LiteLLM 대조는 경고만 하므로 오타가 저장될 수 있다(D23).

## 권고

1. 지금 상태로 sync 진행 가능. 2. 여유가 있으면 F1, F2, F5 순(F3, F6, F7은 작은 수정). 3. 푸시 뒤 CI 녹색, 배포 때 U1 확인. 4. strict 커버리지 90%의 적용 범위를 정해 둘 것.

## 정리 상태

소스·시험·SPEC 미수정, 커밋·푸시 없음, `.env` 미열람. 마지막 확인에서 HEAD `26a83d8`, `git status` 깨끗. 감사에서 만든 컨테이너·네트워크·이미지 삭제. 임시 폴더 삭제는 위험 명령 차단 훅에 막혀 우회하지 않음(`scratchpad/v8cov`, `scratchpad/shots`, `scratchpad/m3-browser`).
