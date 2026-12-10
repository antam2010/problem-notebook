# SPEC-ASSIST-003 수정 1회차 재감사 (sync-auditor)

> 저장: 2026-12-05 오케스트레이터가 sync-auditor 반환문의 핵심을 옮겨 적었다. 긴 절대 경로는 작업 트리 기준 상대 경로로 줄였다.

대상: HEAD `a2c2b12`(수정 `611d7be` + 기록 커밋), 1차 감사 `26a83d8`, 기준 `3778d1a`

Verdict: PASS
Overall Score: 0.94

## 지적별 해결 판정

| 지적 | 판정 | 확인 |
|---|---|---|
| F1 | 해결 | `fix1-browser-check.mjs` 재실행 54/54, 감사 확인 V1~V3, 운영 이미지 실브라우저. 단 F12 |
| F2 | 해결(1차원 목록) | 새 DB 시험 3건, 운영 이미지에서 `{NULL}`은 정할 수 없음·`{NULL,auto}`는 `auto`. 단 F11 |
| F3 | 해결 | F3 검사 6건, 실서버 브라우저에서 거절 뒤 목록 갱신. 해석은 REQ-008 괄호 설명과 맞음 |
| F5 | 해결 | 새 시험 5건, 변형 모두 잡힘, 모델 DB 시험 8회 44/44 |
| F7 | 해결 | 설명의 다섯 곳 = grep 호출 5곳 |

회귀: 인수 기준 15개 PASS(618/618, 화면 54/54, AC-015 재확인). REQ-008 예외 F12·F13, REQ-009 유지, REQ-010은 1차원에서 유지(다차원은 F11). `m3-browser-check.mjs`는 35건 중 1건 실패(F1이 의도적으로 바꾼 동작).

## 새 지적 (모두 optional)

- **F11 [minor]** `runtime/node/prompts.ts:28`, `scripts/set-user-models.mjs:43` — 손으로 쓴 SQL이 `allowed`에 2차원 배열을 넣으면 `array_remove`가 `removing elements from multidimensional arrays is not supported` 오류. `26a83d8`은 "정할 수 없음"으로 200이었으나 지금은 `GET /api/prompts`가 실패해 AI 지시문 화면을 불러오지 못하고, 지시문 저장은 저장 뒤 오류, 상태 확인·스크립트 보기도 실패(생성은 LiteLLM 호출 없이 실패, 지정 명령으로 복구). 수정안: 두 읽기를 `case when coalesce(array_ndims(allowed), 1) = 1 then array_remove(allowed, null) end`로, 시험 추가. PG18에서 2차원→SQL NULL(빈 목록), `{auto,NULL}`→`{auto}`, `{}`→`{}` 확인.
- **F12 [minor, 재현·발생 가능성 낮음]** `app/prompt-settings.tsx:56`, `:138` — 모델 저장이 응답하지 않는 동안 다시 고르고, 다른 화면에 갔다 돌아와 또 고르면, 새 화면의 저장 뒤 이전 화면의 대기 선택이 뒤늦게 전송되어 `screen=strong server=other`. `26a83d8`은 `server=strong`. 앞선 저장이 실패로 끝나도 대기 선택은 전송(코드 확인). 보안 영향 없음. 그 조건에서 REQ-008 "지금 쓰일 모델 표시"를 어겨 이번에 고치기를 권함. 수정안: 선택 순번·전송 중 표시를 모듈 범위로 공유하거나, 더 새 선택이 있으면 이전 화면의 대기 선택을 버림.
- **F13 [optional]** `app/prompt-settings.tsx:106` — 지시문 저장 응답의 `models`를 버려, 화면이 열린 동안 관리자가 목록을 줄여도 옛 목록이 남음(`26a83d8`은 고르기를 숨김). 수정안: 지시문 요청을 보낸 뒤 모델 저장이 시작되지 않았을 때만 응답의 `models` 반영.

## 관찰(지적 아님)

V4: 대기 선택이 다시 읽은 목록에 없으면 그 요청이 끝날 때까지 첫 항목이 선택된 것처럼 보임. V6: 첫 저장이 응답하지 않으면 대기 선택이 보내지지 않은 채 선택된 것처럼 보이고 안내 없음. 변형 하나(중간 결과 표시)는 화면 확인이 못 잡음(V8로 동작은 확인).

## 점수

Functionality 93 · Security 96(결함 0) · Craft 93(새 TS 구문 98.8%·분기 100%, 수정분 변형 17/18) · Consistency 93. 조화 평균 0.937. TRUST 5 모두 PASS.

## 증거(`a2c2b12`)

lint 0(경고 8) · typecheck 0 · test:db 618/618(81.49/76.15/87.09/83.77) · fix1 화면 54/54 · m3 화면 35 중 1 실패(의도) · build:node·build·docker build 0 · 이미지 사용법 종료 1 · Sites·의존성 diff 없음 · 운영 이미지 HTTP·실브라우저 failed=0 · 변형 17/18.
증거: `.moai/state/verify/SPEC-ASSIST-003/audit-fix1-*` (F11: `audit-fix1-probes.txt`, `audit-fix1-fixsql.txt`; F12·F13: `audit-fix1-ui-probe.txt`, `audit-fix1-ui-probe-old.txt`).

## 확인하지 못한 것

배포 LiteLLM, GitHub CI, k3s exec, 실제 휴대폰·Safari·Firefox·화면 읽기, 두 탭 동시, F12의 연결 실패 경우(코드 확인만), Node 22.13~22.17, LSP, OWASP 스킬 없음, codex·GLM 교차 감사 미실행, 변형은 표본. 판정 기준은 1차와 같음(strict 90%를 저장소 전체에 적용하면 FAIL).

## 정리

소스·시험·SPEC 미수정, 커밋·푸시 없음, `.env` 미열람, HEAD `a2c2b12` 깨끗. 컨테이너·네트워크·이미지 삭제. 훅에 막혀 남긴 임시 폴더: scratchpad의 `v8cov`, `shots`, `m3-browser`, `fix1-browser`, `fix1-v8cov`, `old-ui`.
