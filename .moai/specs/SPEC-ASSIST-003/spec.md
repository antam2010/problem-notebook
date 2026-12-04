---
id: SPEC-ASSIST-003
title: "계정별 AI 모델 권한 — 관리자 스크립트로 허용 모델 지정, AI 지시문 화면에서 고르기, 생성마다 서버 재확인"
version: "0.1.3"
status: in-progress
created: 2026-12-04
updated: 2026-12-05
author: antam2010
priority: P2
phase: "v0.4.0 target"
module: "db/postgres/schema.ts, runtime/assistant-models.ts, runtime/node/prompts.ts, runtime/node/assistant.ts, scripts/set-user-models.mjs, app/prompt-settings.tsx"
lifecycle: spec-anchored
tags: "assistant, per-account-model, model-allowlist, admin-script, litellm, postgres-migration"
tier: M
related_specs: [SPEC-ASSIST-001, SPEC-ASSIST-002]
---

# SPEC-ASSIST-003 계정별 AI 모델 권한

## HISTORY

| 버전 | 날짜 | 작성 | 내용 |
|---|---|---|---|
| 0.1.0 | 2026-12-04 | antam2010 (manager-spec 작성) | 최초 작성. 사용자 결정 D13~D19 반영. 계획 단계에서 정한 기본값 여덟 가지를 D20~D27로 기록했고, 사용자가 2026-12-04 계획 승인(Decision Point 1: Proceed)과 Tier M 선택으로 받아들임 |
| 0.1.1 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 감사 반복 1(FAIL, 0.78) 지적 반영. 결함 번호는 감사 보고서 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-1.md`의 번호로, 이 SPEC의 결정 번호(D13~D27)와 다르다. 결함 1: REQ-ASSIST-003-005·010·011의 뒤 문장을 요구사항 문장 안으로 옮김. 결함 2: REQ-ASSIST-003-008에 폭 860px 이하 목록 보기 조건. 결함 5: REQ-ASSIST-003-004의 보기 출력을 스크립트 환경의 `LITELLM_MODEL` 유무로 나눔. 결함 6: REQ-ASSIST-003-012와 §2의 사진 모델 문장에 AI 모드 조건. 결함 8·10: REQ-ASSIST-003-007에 모델을 정할 수 없는 계정의 빈 목록과 `null`, 로그인하지 않은 읽기의 401. 결함 9: REQ-ASSIST-003-003에 고른 모델을 지운 사실의 출력. 인수 기준과 계획의 수정(결함 3·4·7·11~15)은 acceptance.md, plan.md, progress.md §E.1에 있다. 결함 14는 보고서의 제안 대신 헤드리스 브라우저 확인으로 바꿨다 |
| 0.1.2 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 감사 반복 2(PASS, 0.90)가 새로 찾은 결함 N1~N5 반영. 번호는 감사 보고서 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-2.md`의 번호다. N1: REQ-ASSIST-003-008에 "AI 모델"에서 다른 모델을 고르면 곧바로 저장을 요청하고, 고르기 바로 아래 줄에 성공하면 저장 안내를, 실패하면 오류 안내를 보이며 선택을 저장되어 있던 모델로 되돌리는 동작을 넣음. N2: REQ-ASSIST-003-004에서 스크립트 환경에 `LITELLM_MODEL`이 없을 때 이름 대신 출력하는 문구를 `알 수 없어요` 하나로 정함. N4: REQ-ASSIST-003-010과 용어 "허용 모델 목록"에 저장된 목록에서 이름 규칙에 맞지 않는 항목만 버린다는 규칙을 적음. 인수 기준과 계획의 수정(N1은 AC-ASSIST-003-001, N2·N5는 AC-ASSIST-003-002, N3은 AC-ASSIST-003-005, N4는 AC-ASSIST-003-014)은 acceptance.md, plan.md, progress.md §E.1에 있다 |
| 0.1.3 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 감사 반복 3(PASS, 0.95)이 새로 찾은 결함 N6~N10 반영. 번호는 감사 보고서 `.moai/reports/plan-audit/SPEC-ASSIST-003-review-3.md`의 번호다. N9: REQ-ASSIST-003-008에서 저장에 실패했을 때 선택을 되돌릴 대상을 "저장되어 있던 모델"에서 "고르기 전의 모델(지금 쓰일 모델)"로 바꿔, 고른 모델이 없는 계정에서도 되돌릴 대상이 정해지게 함. 고른 모델 저장이 400일 때의 응답 문구는 REQ-ASSIST-003-009의 문장을 그대로 두고 plan.md와 AC-ASSIST-003-001에만 적음. 인수 기준과 계획의 수정(N6·N8은 AC-ASSIST-003-001, N7은 인수 기준 공통 전제의 "아래" 판단 규칙, N8·N10은 plan.md §A.2 4번)은 acceptance.md, plan.md, progress.md §E.1에 있다 |

## §1 개요

### 목적

관리자가 계정마다 쓸 수 있는 AI 모델을 정하고, 사용자는 AI 지시문 화면에서 그 안의 모델을 고른다. 서버는 도우미 작업을 실행할 때마다 DB에 저장된 설정으로 모델을 다시 정하고, 브라우저가 보낸 모델 이름은 믿지 않는다. 관리자 설정이 없는 계정은 지금처럼 기본 모델을 쓴다.

### 용어 풀이

- **미니서버**: 이 앱을 Node 런타임과 PostgreSQL로 운영하는 서버다(`.moai/project/product.md:45`). ChatGPT Sites 미리보기(`product.md:38`)와 구별할 때 쓴다.
- **기본 모델**: 서버 환경 변수 `LITELLM_MODEL`의 값이다. 운영 값은 `auto`다.
- **공용 사진 모델**: 서버 환경 변수 `LITELLM_VISION_MODEL`의 값이다. 모든 계정이 함께 쓴다.
- **관리자 설정**: 한 계정의 허용 모델 목록과 고른 모델을 담은 DB 행이다. 행이 없는 계정을 "설정이 없는 계정"이라 부른다.
- **허용 모델 목록**: 관리자가 계정마다 정한 텍스트 모델 이름 목록이다. 순서가 있고, 첫 항목이 기본 선택이다. DB에서 읽을 때는 저장된 목록에서 이름 규칙(REQ-ASSIST-003-005)에 맞지 않는 항목만 버린 나머지를 이 목록으로 본다(REQ-ASSIST-003-010).
- **고른 모델**: 사용자가 AI 지시문 화면의 "AI 모델"에서 고른 이름이다. 허용 모델 목록 안에서만 고를 수 있다.
- **지금 쓰일 모델**: 다음 작업의 텍스트 모델로 서버가 정하는 이름이다. 고른 모델이 허용 모델 목록에 있으면 그 모델, 없으면 목록의 첫 항목, 관리자 설정이 없으면 기본 모델이다.
- **관리자 스크립트**: `scripts/set-user-models.mjs`. 관리자가 서버(컨테이너) 안에서 실행해 계정의 허용 모델 목록을 정하고, 보고, 지우는 명령이다.
- **상태 확인**: 도우미 창이 AI 연결 상태를 묻는 요청이다. 응답은 `ai`(AI 모드인지)와 `up`(모델이 응답하는지) 두 값이다.
- **AI 모드**: `LITELLM_BASE_URL`과 `LITELLM_MODEL`이 모두 있는 환경이다(SPEC-ASSIST-001 REQ-ASSIST-007).
- **기본 정리 모드**: 모델 없이 코드 규칙으로 초안을 만드는 모드다. SPEC-ASSIST-001의 규칙 모드이며, 화면에는 "기본 정리 모드"로 보인다.

### 배경

계획 단계에서 `3778d1a`(origin/main)의 코드를 읽어 확인한 내용이다.

- 텍스트 모델은 서버 환경 변수 하나(`LITELLM_MODEL`)로 정해져 모든 계정이 같은 모델을 쓴다(`runtime/node/assistant.ts:25-30`, `:41`). 계정마다 다른 모델을 줄 방법이 없다.
- 상태 확인도 그 모델 하나만 30초에 한 번 실제로 불러 본다(`runtime/node/assistant.ts:32-37`).
- LiteLLM 키는 서버의 `LITELLM_API_KEY` 하나이고 브라우저로 보내지 않는다(`.env.example:18-23`).
- 관리자 역할이나 관리 화면은 없다. 계정은 관리자가 서버 안에서 `scripts/create-user.mjs`를 실행해 만든다(`scripts/create-user.mjs:1-4`, `README.md:180-184`).
- 계정마다 바꾼 AI 지시문을 저장하는 화면과 API가 이미 있다(`app/prompt-settings.tsx`, `runtime/node/prompts.ts`). 이 저장 표와 API는 Node 런타임에만 있다(`db/postgres/schema.ts:83`, `runtime/sites/prompts.ts:3-6`).

사용자는 계정마다 쓸 수 있는 모델을 관리자가 정하고, 사용자가 그 안에서 고르며, 서버가 생성할 때마다 다시 확인하기를 바란다(§2 D13~D19).

## §2 결정과 전제

계획 요청에 담긴 사용자 결정(D13~D19)과, 계획 단계에서 정한 뒤 사용자가 2026-12-04 계획 승인으로 받아들인 기본값(D20~D27)이다. 번호는 SPEC-ASSIST-002의 D9~D12에 이어 붙였다. 근거와 버린 대안은 plan.md §A.2에, 계획에 미치는 영향은 plan.md §A.3에 있다.

| ID | 결정 |
|---|---|
| D13 | LiteLLM 키는 지금의 `LITELLM_API_KEY` 하나만 쓴다. 계정마다 키를 두지 않는다 |
| D14 | 관리자 설정이 없는 계정은 기본 모델(`LITELLM_MODEL`, 운영 값 `auto`)을 쓴다 |
| D15 | 관리자는 서버 안에서 `scripts/set-user-models.mjs`를 실행해 계정의 허용 모델을 정한다. `scripts/create-user.mjs`와 같은 방식이며, kubectl이나 compose로 컨테이너 안에서 실행한다. 관리자 역할, 관리 화면, 로그인 변경은 두지 않는다 |
| D16 | 사용자는 AI 지시문 화면의 "AI 모델"에서 모델을 고른다. 고를 수 있는 모델이 2개 이상일 때만 보인다 |
| D17 | 서버는 생성할 때마다 DB 값으로 모델을 다시 확인한다. 브라우저가 보낸 모델 이름은 믿지 않는다 |
| D18 | 사진 모델(`LITELLM_VISION_MODEL`)은 지금처럼 모든 계정이 함께 쓴다 |
| D19 | Node 런타임에만 둔다. `runtime/sites/*`와 D1 스키마(`db/schema.ts`)는 바꾸지 않는다 |

### 계획 단계에서 정한 기본값 (D20~D27)

계획 단계에서 정한 기본값이며, 2026-12-04 계획 승인(Decision Point 1: Proceed)으로 확정되었다.

| ID | 기본값 |
|---|---|
| D20 | 저장 모양: Node 전용 새 표 `assistant_models` 하나를 둔다. 계정(`users.id`를 참조하고, 계정이 지워지면 함께 지움)마다 허용 모델 목록(`text[]`, 순서 있음)과 고른 모델(빈 값 허용)을 담는다. 행이 없으면 설정이 없는 계정이다. 목록을 jsonb가 아니라 `text[]`로 두는 것은 원시 SQL로 넣은 jsonb 배열이 jsonb 문자열로 저장될 수 있다는 기록(`runtime/node/assistant.db.test.ts:9-10`) 때문이다 |
| D21 | 지금 쓰일 모델은 한 규칙으로 정한다. 고른 모델이 목록에 있으면 그 모델, 없으면 목록의 첫 항목, 관리자 설정이 없으면 기본 모델이다. 생성, 상태 확인, 설정 읽기, 스크립트의 보기 명령이 모두 이 규칙을 쓴다. 스크립트는 고른 모델이 새 목록에 없으면 지우고, 사용자의 저장은 그 이름이 목록에 있을 때만 바꾼다 |
| D22 | 관리자 설정이 있으면 그 목록이 전부다. 목록에 기본 모델이 꼭 들어갈 필요는 없다. 빈 목록은 받지 않고, 설정을 지우려면 `--reset`을 쓴다. AI를 켜고 끄는 것은 지금처럼 환경 변수만 정하며, 관리자 설정이 AI를 켜지 않는다 |
| D23 | 스크립트 명령은 지정(`<이메일> <모델,모델,…>`), 보기(`<이메일>`), 초기화(`<이메일> --reset`) 셋이다. 이메일은 소문자로 바꿔 찾고, 가입된 계정이어야 한다. 모델 이름은 영문·숫자로 시작하고 영문·숫자와 `.` `_` `-` `:` `/` `@`만 쓰며 128자 이하이고, 대소문자를 구분하며, 계정당 20개까지다. `LITELLM_BASE_URL`이 있으면 LiteLLM 모델 목록과 대조해 경고만 한다 |
| D24 | 기존 AI 지시문 API(`/api/prompts`)를 넓힌다. 설정 읽기 응답에 고를 수 있는 모델과 지금 쓰일 모델을 더하고, 저장 요청에 모델 고르기를 더한다. 새 API 경로는 만들지 않는다 |
| D25 | LiteLLM이 거절하거나 실패하면 지금의 일반 실패 안내로 끝낸다. 다른 모델로 다시 부르지 않는다 |
| D26 | 상태 확인은 그 계정이 다음 작업에 쓸 모델로 한다. 실제 확인은 모델 이름마다 30초에 한 번이다. 응답 모양은 그대로다 |
| D27 | 도우미 창에는 모델 이름을 보이지 않는다. 칩은 지금처럼 모드만 보인다 |

### SPEC-ASSIST-001·002에서 그대로 지키는 것

- SPEC-ASSIST-001 D1: 자동 등록은 하지 않고 "초안 → 사용자 확인·선택 → 저장" 흐름을 지킨다. 모델이 바뀌어도 같다.
- SPEC-ASSIST-001 D4: 작업 하나에 모델 호출은 한 번이다.
- SPEC-ASSIST-001 REQ-ASSIST-010: 모델 요청이 실패하면 초안을 작업 전 그대로 두고 실패 안내와 다시 시도 버튼을 보인다.
- 사진이 있는 작업은 AI 모드에서 사진 모델이 설정되어 있으면 사진 모델로 보낸다(`runtime/assistant-generate.ts:89`, `runtime/node/assistant.ts:42`).
- SPEC-ASSIST-002 D9~D11(AI가 채운 값 표시, "정리하기" 버튼 하나, "다시 요청" 메뉴)과 C-10(계정마다 바꿔 둔 지시문을 고치거나 지우지 않음)은 바꾸지 않는다. 도우미 창 화면도 이 SPEC에서 고치지 않는다(D27).

### 기존 SPEC과의 관계

이 SPEC은 기존 SPEC 문서를 고치지 않고, 바뀌는 내용을 아래 표에 적는다.

| 기존 항목 | 이 SPEC에서 | 관련 항목 |
|---|---|---|
| SPEC-ASSIST-001 AC-ASSIST-006의 "본문의 `model`은 `LITELLM_MODEL` 값" | 관리자 설정이 있는 계정에서는 지금 쓰일 모델로 바꾼다. 설정이 없는 계정에서는 그대로다 | D14, D21, REQ-ASSIST-003-002·010 |
| SPEC-ASSIST-001 REQ-ASSIST-007과 AC-ASSIST-007의 사진 모델 규칙 | 그대로다 | D18, REQ-ASSIST-003-012 |
| SPEC-ASSIST-001 REQ-ASSIST-010 (실패하면 이전 초안 유지) | 그대로 적용한다. 텍스트 모델을 정할 수 없는 작업도 같은 실패로 끝낸다 | D25, REQ-ASSIST-003-011·015 |
| SPEC-ASSIST-001 REQ-ASSIST-015 (규칙 모드) | 그대로다. 관리자 설정이 기본 정리 모드를 AI 모드로 바꾸지 않는다 | D22, REQ-ASSIST-003-013 |
| 도우미의 상태 확인(`runtime/assistant-service.ts:48-51`, `runtime/node/assistant.ts:32-37`) | 확인하는 모델만 계정이 쓸 모델로 바꾼다. 응답 모양과 30초 간격은 그대로다 | D26, REQ-ASSIST-003-014 |
| SPEC-ASSIST-002 C-10 (계정별 지시문 보존) | 그대로다. 지시문 저장 동작과 응답의 `prompts` 칸을 바꾸지 않는다 | C-17 |

### 앞선 조건

- 로그인 계정 표(`db/postgres/schema.ts:92-101`)와 계정별 AI 지시문 API(`runtime/node/prompts.ts`)가 있어야 한다. `3778d1a`에는 둘 다 있다.
- 계획 문서에 적은 코드 위치는 2026-12-04에 `3778d1a`에서 읽은 값이다. run 단계에 들어가기 전에 다시 확인한다(plan.md §C).

## §3 요구사항

요구사항은 다섯 묶음, 열다섯 개다(REQ-ASSIST-003-001~015). 번호는 `REQ-ASSIST-003-NNN` 꼴로 이 SPEC 번호를 넣어 매겼다. SPEC-ASSIST-001·002가 이어 쓴 `REQ-ASSIST-001`~`REQ-ASSIST-031`과 섞이지 않게 하려는 것이며, SPEC-ASSIST-001의 `REQ-ASSIST-003`과는 다른 항목이다. 각 요구사항은 GEARS 형식이며, 확인 방법은 acceptance.md에 있다.

### 묶음 1 — 계정별 허용 모델과 기본 모델

### REQ-ASSIST-003-001 — 계정별 허용 모델 보관 [Ubiquitous]

미니서버는 계정마다 관리자가 정한 허용 모델 목록(순서가 있고, 첫 항목이 기본 선택이다)과 그 계정의 고른 모델 하나를 PostgreSQL에 보관해야 하며, 이 보관은 Node 런타임에만 두어야 한다(shall).

### REQ-ASSIST-003-002 — 설정이 없는 계정은 기본 모델 [State-driven]

**While** 계정에 관리자 설정이 없는 동안, 서버는 그 계정의 허용 모델을 기본 모델(`LITELLM_MODEL`) 하나로 다뤄야 하며, `LITELLM_MODEL`이 바뀌면 다음 작업부터 바뀐 값을 써야 한다(shall).

### 묶음 2 — 관리자 스크립트

### REQ-ASSIST-003-003 — 허용 모델 지정 [Event-driven]

**When** 관리자가 서버 안에서 `node scripts/set-user-models.mjs <이메일> <모델,모델,…>`을 실행하면, 스크립트는 그 이메일로 가입된 계정의 허용 모델 목록을 입력 순서대로 통째로 바꾸고(이름마다 앞뒤 공백을 지우고, 빈 항목은 버리며, 같은 이름은 처음 것만 남긴다), 고른 모델이 새 목록에 없으면 고른 모델을 지우며, 저장한 목록과 지금 쓰일 모델을 출력하고, 고른 모델을 지웠으면 그 사실도 출력하며, 종료 코드 0으로 끝나야 한다(shall).

### REQ-ASSIST-003-004 — 설정 보기와 기본 모델로 되돌리기 [Event-driven]

**When** 관리자가 이메일만 주어 스크립트를 실행하면, 스크립트는 그 계정의 허용 모델 목록·고른 모델·지금 쓰일 모델을 출력하고 아무것도 바꾸지 않아야 하며(설정이 없으면 기본 모델을 쓴다는 사실과, 스크립트 환경에 `LITELLM_MODEL`이 있으면 그 이름을, 없으면 이름 대신 `알 수 없어요`를 출력한다), 이메일과 `--reset`을 주어 실행하면 그 계정의 관리자 설정을 지워 기본 모델로 되돌려야 한다(shall).

### REQ-ASSIST-003-005 — 잘못된 입력 거절 [Unwanted]

스크립트는 인자가 사용법에 맞지 않거나(인자가 없거나, `--reset`과 모델 목록을 함께 주는 경우 등), 이메일 형식이 틀렸거나, 그 이메일로 가입된 계정이 없거나, 정리한 목록이 비었거나, 규칙(영문·숫자로 시작, 영문·숫자와 `.` `_` `-` `:` `/` `@`만 사용, 128자 이하)을 어긴 이름이 있거나, 이름이 20개를 넘으면 DB를 바꿔서는 안 되며(shall not), 이때 이유를 한국어로 출력하고 종료 코드 1로 끝나야 한다(shall).

### REQ-ASSIST-003-006 — LiteLLM 모델 목록과 대조 [Where]

**Where** `LITELLM_BASE_URL`이 설정된 환경이면, 스크립트는 허용 모델 목록을 저장하기 전에 앱과 같은 LiteLLM 키로 LiteLLM의 모델 목록을 한 번 조회해 목록에 없는 이름마다 경고하고, 조회에 실패하면 확인하지 못했다고 경고해야 하며, 두 경고 모두 저장을 막지 않아야 한다(shall).

### 묶음 3 — AI 지시문 화면에서 고르기

### REQ-ASSIST-003-007 — 고를 수 있는 모델 알려 주기 [Event-driven]

**When** AI 지시문 설정을 읽는 요청이 오면, 서버는 로그인한 계정의 지시문과 함께 그 계정이 고를 수 있는 모델 목록과 지금 쓰일 모델을 돌려주되, AI가 꺼진 환경(REQ-ASSIST-003-013)과 모델을 정할 수 없는 계정에는 빈 목록과 지금 쓰일 모델 없음(`null`)을 돌려주고, 로그인하지 않은 요청은 401로 거절하며, 응답에 LiteLLM 키나 주소를 담지 않아야 한다(shall).

### REQ-ASSIST-003-008 — "AI 모델" 고르기 표시와 저장 안내 [State-driven]

**While** 고를 수 있는 모델이 2개 이상인 동안, AI 지시문 화면은 "AI 모델" 고르기를 보여 주고 지금 쓰일 모델을 선택된 상태로 표시해야 하며(폭 860px 이하에서는 목록 보기에서만 보여 준다), 사용자가 다른 모델을 고르면 곧바로 서버에 저장을 요청해, 성공하면 고르기 바로 아래 줄에 저장했다는 안내를 보이고 실패하면 그 줄에 오류 안내를 보이면서 선택을 고르기 전의 모델(지금 쓰일 모델)로 되돌려야 하며, 1개 이하일 때는 고르기를 보여 주지 않아야 한다(shall).

### REQ-ASSIST-003-009 — 고른 모델 저장 [Event-driven]

**When** 사용자가 "AI 모델"에서 모델을 고르면, 서버는 그 이름이 로그인한 계정의 허용 모델 목록에 있을 때만 고른 모델로 저장하고, 목록에 없거나 그 계정에 관리자 설정이 없으면 아무것도 바꾸거나 만들지 않은 채 400으로, 로그인하지 않은 요청은 401로 거절하며, 요청 본문에 다른 계정이 적혀 있어도 로그인한 계정만 다뤄야 한다(shall).

### 묶음 4 — 작업마다 서버가 다시 확인

### REQ-ASSIST-003-010 — 작업마다 모델 정하기 [Event-driven]

**When** 도우미 작업이 실행되거나 다시 시도될 때마다, 서버는 그 시점의 DB 값으로 텍스트 모델을 정하되, 저장된 목록에서 이름 규칙(REQ-ASSIST-003-005)에 맞지 않는 항목만 버린 나머지를 허용 모델 목록으로 보고(남는 이름이 없으면 모델을 정할 수 없는 경우로 REQ-ASSIST-003-011을 따른다), 고른 모델이 그 목록에 있으면 그 모델을, 없으면 목록의 첫 항목을, 관리자 설정이 없으면 기본 모델을 써야 한다(shall).

### REQ-ASSIST-003-011 — 허용되지 않은 모델 막기 [Unwanted]

서버는 브라우저가 보낸 모델 이름을 LiteLLM 요청에 쓰거나 허용 모델 목록 밖의 텍스트 모델(관리자 설정이 없으면 기본 모델 밖의 모델)로 LiteLLM을 불러서는 안 되고, 텍스트 모델을 써야 하는 작업에서 허용 모델 목록이 비었거나 읽을 수 없을 때 모델을 부르거나 결과를 기본 정리 모드 결과로 바꿔서는 안 되며(shall not), 이때 작업을 지금의 실패 안내로 끝내야 한다(shall).

### REQ-ASSIST-003-012 — 공용 사진 모델 유지 [Where + Event-driven]

**Where** AI 모드(`LITELLM_BASE_URL`과 `LITELLM_MODEL`이 모두 있음)이고 `LITELLM_VISION_MODEL`이 설정된 환경에서 **When** 사진이 있는 작업이 실행되면, 서버는 계정의 관리자 설정과 관계없이 공용 사진 모델로 LiteLLM을 불러야 한다(shall).

### 묶음 5 — AI가 꺼진 환경, 상태 확인, 실패

### REQ-ASSIST-003-013 — AI가 꺼진 환경 [State-driven]

**While** `LITELLM_BASE_URL`이나 `LITELLM_MODEL`이 비어 있는 동안, 서버는 모든 계정을 관리자 설정과 관계없이 기본 정리 모드로 처리해야 하며, 관리자 설정 때문에 AI 모드가 켜지게 해서는 안 된다(shall).

### REQ-ASSIST-003-014 — 계정이 쓸 모델로 상태 확인 [Event-driven]

**When** 도우미가 AI 연결 상태를 물으면, 서버는 로그인한 계정이 다음 작업에 쓸 텍스트 모델(REQ-ASSIST-003-010)이 응답하는지 확인해 지금과 같은 모양(`ai`, `up`)으로 돌려주되, 같은 모델 이름의 실제 확인은 30초에 한 번을 넘지 않게 하고, 모델을 정할 수 없는 계정에는 확인 없이 `up: false`를 돌려줘야 한다(shall).

### REQ-ASSIST-003-015 — LiteLLM이 거절할 때 [Event-driven]

**When** LiteLLM이 정해진 모델의 요청을 거절하거나 요청이 실패하면, 서버는 다른 모델로 다시 부르지 않고(작업 하나에 호출 한 번) 지금의 실패 안내로 작업을 끝내야 한다(shall).

## §4 제약

| ID | 제약 | 근거 |
|---|---|---|
| C-12 | Node 런타임에만 둔다. `runtime/sites/*`, `db/schema.ts`, `drizzle/`은 바꾸지 않고, Sites 빌드(`npm run build`)는 통과해야 한다. 서버 기능과 스키마를 두 런타임에 함께 반영하라는 규칙(`tech.md:359`)의 예외이며, Node 전용 표를 둔 선례가 있다(`db/postgres/schema.ts:83`, `:92-93`) | D19 |
| C-13 | DB 변경은 새 표 하나를 더하는 마이그레이션 하나뿐이다. 마이그레이션은 손으로 쓰지 않고 `npm run db:generate:postgres`로 만든다 | D20, `package.json:23` |
| C-14 | 관리자 스크립트와 스크립트가 가져오는 TS 모듈은 운영 이미지에 들어가야 한다. 그 모듈은 지울 수 있는 타입 문법만 쓰고 다른 모듈을 가져오지 않는다 | D15, `Dockerfile:17-18`, `lib/password.ts:1-2` |
| C-15 | 작업 하나에 모델 호출은 한 번이다. 실패한 작업을 다른 모델로 다시 부르지 않는다 | SPEC-ASSIST-001 D4, D25, `runtime/assistant-generate.ts:85` |
| C-16 | 커버리지 하한(lines 59, functions 59, branches 41, statements 55)을 낮추지 않는다 | `vitest.config.ts:29-36` |
| C-17 | 지시문 저장 요청(`{moduleId, prompt}`)의 동작과 응답의 `prompts` 칸은 그대로 둔다 | SPEC-ASSIST-002 C-10, `runtime/node/prompts.ts:30-42` |
| C-18 | LiteLLM 키는 하나이며 브라우저로 보내지 않는다 | D13, `.env.example:18-23` |

## §5 제외 범위 (Out of Scope)

아래 항목은 이 SPEC의 범위 밖(out of scope)이다.

### Out of Scope — 관리자 역할과 관리 화면

- 관리자 역할, 관리 화면, 로그인 방식 변경(D15)
- 모든 계정의 설정을 한꺼번에 보여 주거나 바꾸는 스크립트 명령

### Out of Scope — 계정별 LiteLLM 키와 사진 모델

- 계정마다 다른 LiteLLM 키(D13)
- 계정마다 다른 사진 모델(D18)

### Out of Scope — ChatGPT Sites와 D1

- Sites 런타임과 D1 스키마 변경, Sites 화면의 "AI 모델" 고르기(D19)

### Out of Scope — 사용량 제한과 비용

- 계정이나 모델에 따른 사용량 제한과 비용 집계(`product.md:140`의 OI-01)

### Out of Scope — 실패 처리 넓히기

- 실패한 작업을 다른 모델로 다시 부르기, LiteLLM 4xx 응답에 맞춘 안내 문구, 실패한 모델 이름이나 상태 코드 기록(D25)

### Out of Scope — 도우미 창의 모델 표시

- 도우미 창의 칩이나 결과 화면에 모델 이름 보이기(D27)

### Out of Scope — 계정별 AI 끄기

- 관리자 설정으로 특정 계정만 기본 정리 모드로 두는 기능(D22)

### Out of Scope — 모델별 지시문

- 모델마다 다른 AI 지시문

## §6 후속 반영

- sync 단계에서 고칠 문서: `README.md`의 LiteLLM 절(`:130-143`)과 계정 만들기 절(`:180-184`)에 관리자 스크립트 사용법, `problem-notebook-spec.md` §6(`:85`)의 모델 설명과 버전 표(`:127` 뒤 v0.13 행), `CHANGELOG.md`의 `[Unreleased]`, `.env.example`의 LiteLLM 설명(`:18-23`).
- 선택: `.moai/project/product.md` OI-02(`:141`)에 계정별 모델 권한이 생겼다는 기록.
- 후속 후보: 도우미 창 칩에 모델 이름 보이기(D27).
- 배포된 LiteLLM의 모델 목록 응답 확인(plan.md §B.3 U1)은 run 단계 끝이나 배포 때 한다.
