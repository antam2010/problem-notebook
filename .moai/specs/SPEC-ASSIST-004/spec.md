---
id: SPEC-ASSIST-004
title: "관리자 화면에서 계정별 AI 모델 지정 — ADMIN_EMAILS로 관리자를 정하고, 웹에서 허용 모델과 기본 모델을 바꾸기"
version: "0.1.1"
status: in-progress
created: 2026-12-10
updated: 2026-12-10
author: antam2010
priority: P2
phase: "v0.5.0 target"
module: "runtime/node/admin-models.ts, runtime/node/auth.ts, runtime/node/session.ts, runtime/assistant-models.ts, app/admin-models.tsx, app/notebook.tsx, deploy/k3s/deployment.yaml"
lifecycle: spec-anchored
tags: "assistant, per-account-model, admin, authorization, litellm, k3s-secret"
tier: M
related_specs: [SPEC-ASSIST-003, SPEC-DEPLOY-001]
---

# SPEC-ASSIST-004 관리자 화면에서 계정별 AI 모델 지정

## HISTORY

| 버전 | 날짜 | 작성 | 내용 |
|---|---|---|---|
| 0.1.0 | 2026-12-10 | antam2010 (manager-spec 작성) | 최초 작성. 사용자 결정(관리자만 웹 화면에서 지정, 관리자는 서버 설정으로 한 번 지정)을 D28로 기록하고, 계획 단계 기본값 D29~D35를 정함 |
| 0.1.1 | 2026-12-10 | antam2010 (manager-spec 작성) | 사용자 결정 2건과 계획 감사의 작은 지적 반영. D33(고른 모델 유지)을 사용자 결정으로 확정. D32·D34를 줄여 저장은 이름 규칙만 보고 LiteLLM 목록에 없는 이름은 경고만 하게 함(REQ-ASSIST-004-009·010 수정). REQ-ASSIST-004-006에 허용 목록은 규칙에 맞는 이름만, AI 모드가 아니면 지금 쓰일 모델 없음을 적음. REQ-ASSIST-004-007을 인수 기준 AC-ASSIST-004-012(화면 확인)로 묶음. 사용자가 이 변경으로 구현을 승인함 |

## §1 개요

### 목적

지금은 계정별 AI 모델을 서버 안에서 `scripts/set-user-models.mjs`로만 정할 수 있다(SPEC-ASSIST-003 D15). 이 SPEC은 관리자가 웹 화면에서 계정마다 쓸 수 있는 모델과 기본 모델을 보고, 바꾸고, 기본 모델로 되돌리게 한다. 관리자는 서버 설정 `ADMIN_EMAILS` 하나로 한 번 정하며, 그 밖의 서버 작업은 늘리지 않는다.

### 용어 풀이

SPEC-ASSIST-003 §1의 용어(미니서버, 기본 모델, 관리자 설정, 허용 모델 목록, 고른 모델, 지금 쓰일 모델, AI 모드)를 그대로 쓴다. 더하는 용어는 아래와 같다.

- **관리자**: 서버 환경 변수 `ADMIN_EMAILS`에 이메일이 적힌 계정으로 로그인한 사람이다.
- **관리 화면**: 관리자에게만 보이는 노트 안의 메뉴 "계정 AI 모델"이다.
- **관리자 API**: 관리 화면이 부르는 서버 처리기 셋(계정 목록 읽기, 허용 모델 저장, 기본 모델로 되돌리기)이다.
- **모델 후보**: 서버가 LiteLLM 모델 목록(`/v1/models`)에서 읽은 이름이다. 화면은 이 이름을 체크 목록으로 보인다.

### 배경

2026-12-10에 `c0cbd4f`(origin/main)의 코드를 읽어 확인한 내용이다.

- 관리자 역할이 없다. 로그인 계정 표는 이메일·비밀번호만 담는다(`db/postgres/schema.ts:94-101`). 계정은 `scripts/create-user.mjs`로만 만들고, 가입 화면은 없다(`README.md:15`).
- 세션은 쿠키의 토큰을 DB에서 찾아 계정 id와 이메일을 돌려준다(`runtime/node/auth.ts:21-28`). 세션 확인(`GET /api/session`)은 이메일만 돌려준다(`runtime/node/session.ts:24-27`).
- 쓰기 요청의 CSRF는 두 겹으로 막는다. 다른 사이트 Origin이면 403이고(`runtime/node/protection.ts:9-18`), 본문은 `Content-Type: application/json`일 때만 읽는다(`runtime/http.ts:5-13`). 세션 쿠키는 `SameSite=Lax`다(`runtime/node/cookie.ts:5-7`).
- 허용 모델은 `assistant_models` 표(`db/postgres/schema.ts:114-118`)에 있고, 이름 규칙과 지금 쓰일 모델을 정하는 규칙은 `runtime/assistant-models.ts`에 있다. 이 파일은 관리자 스크립트가 타입 지우기로 바로 가져온다(`runtime/assistant-models.ts:2`).
- 운영 Pod는 Secret `problem-notebook`의 키를 환경 변수로 읽고, AI 설정 키는 `optional: true`다(`deploy/k3s/deployment.yaml:61-89`).

## §2 결정과 전제

번호는 SPEC-ASSIST-003의 D13~D27에 이어 붙였다. 근거와 버린 대안은 plan.md §A.2에 있다.

| ID | 결정 |
|---|---|
| D28 | (사용자 결정, 다시 논의하지 않음) 관리자만 웹 화면에서 계정마다 쓸 수 있는 모델을 지정한다. 관리자 개념은 새로 두며, 서버 설정으로 한 번 지정한다 |
| D29 | 관리자 지정은 환경 변수 `ADMIN_EMAILS` 하나로 한다. 쉼표로 여럿을 적고, 앞뒤 공백과 대소문자는 무시한다. 없거나 비면 아무도 관리자가 아니다. 역할 칼럼이나 표는 더하지 않는다 |
| D30 | 관리자인지는 요청마다 세션 쿠키로 찾은 DB의 계정 이메일로 정한다. 요청 본문·머리글·쿼리에 담긴 계정이나 역할 값은 쓰지 않는다 |
| D31 | 관리 화면은 노트 안의 새 메뉴 "계정 AI 모델"이다. 메뉴를 보일지는 세션 확인 응답의 관리자 여부로 정한다. 메뉴를 숨기는 것은 편의이고, 권한은 서버가 지킨다 |
| D32 | (사용자 결정, 2026-12-10) 모델 후보는 서버가 LiteLLM 모델 목록에서 읽어 화면에 보인다. 저장은 이름 규칙만 보고, LiteLLM 목록에 없는 이름이 있어도 저장한 뒤 경고를 돌려준다(관리자 스크립트의 `modelWarnings`와 같은 동작) |
| D33 | (사용자 결정, 2026-12-10) 관리자 저장은 스크립트의 지정 명령과 같은 규칙을 따른다. 목록을 통째로 바꾸고, 첫 항목이 기본 모델이며, 사용자가 고른 모델은 새 목록에 있으면 그대로 두고 없으면 지운다(SPEC-ASSIST-003 D21) |
| D34 | LiteLLM 모델 목록을 읽지 못하면 계정 목록과 설정은 그대로 보이고, 화면의 체크 목록에는 그 계정에 이미 있는 이름만 나온다. 저장과 되돌리기는 막지 않는다 |
| D35 | 계정 만들기·지우기·비밀번호, 관리자 지정은 화면에 두지 않는다. 계정은 지금처럼 `scripts/create-user.mjs`로만 만든다 |

### SPEC-ASSIST-003에서 그대로 지키는 것

- 지금 쓰일 모델을 정하는 규칙(REQ-ASSIST-003-010), 생성마다 서버가 다시 확인하는 것(D17), 사용자가 "AI 모델"에서 고르는 화면과 API(REQ-ASSIST-003-007~009)는 바꾸지 않는다.
- 관리자 스크립트(D15, D23)는 그대로 쓸 수 있다. 웹과 스크립트는 같은 표와 같은 규칙을 쓴다.
- LiteLLM 키는 하나이고 브라우저로 보내지 않는다(D13, C-18).

## §3 요구사항

요구사항은 네 묶음, 열두 개다(REQ-ASSIST-004-001~012). 각 요구사항은 GEARS 형식이며, 확인 방법은 acceptance.md에 있다.

### 묶음 1 — 관리자 지정

### REQ-ASSIST-004-001 — 관리자 판정 [Ubiquitous]

미니서버는 세션 쿠키로 찾은 DB의 계정 이메일이 환경 변수 `ADMIN_EMAILS`(쉼표 구분, 앞뒤 공백과 대소문자 무시)에 있을 때만 그 계정을 관리자로 다뤄야 하며, 이 판정에 요청 본문·머리글·쿼리의 값을 써서는 안 된다(shall).

### REQ-ASSIST-004-002 — 설정이 없으면 관리자 없음 [State-driven]

**While** `ADMIN_EMAILS`가 없거나, 비었거나, 공백과 쉼표뿐인 동안, 서버는 어떤 계정도 관리자로 다뤄서는 안 된다(shall).

### 묶음 2 — 권한 검사와 진입점

### REQ-ASSIST-004-003 — 관리자 API마다 서버가 확인 [Event-driven]

**When** 관리자 API에 요청이 오면, 서버는 처리하기 전에 매번 관리자인지 확인해, 로그인하지 않은 요청은 401로, 관리자가 아닌 계정의 요청은 403으로 거절해야 하며, 거절할 때는 DB를 바꾸거나 다른 계정 정보를 읽거나 LiteLLM을 부르지 않아야 한다(shall).

### REQ-ASSIST-004-004 — 다른 사이트 요청과 JSON이 아닌 쓰기 거절 [Unwanted]

서버는 다른 사이트 Origin에서 온 관리자 API 쓰기 요청과 `Content-Type: application/json`이 아닌 관리자 API 쓰기 요청으로 DB를 바꿔서는 안 되며(shall not), 앞의 것은 403, 뒤의 것은 400으로 거절해야 한다(shall).

### REQ-ASSIST-004-005 — 관리자에게만 보이는 메뉴 [Event-driven]

**When** 로그인한 계정이 세션을 확인하면, 서버는 관리자 여부(`admin`)를 함께 돌려줘야 하며, 화면은 그 값이 참일 때만 "계정 AI 모델" 메뉴를 보이고 거짓이거나 확인에 실패하면 메뉴를 보이지 않아야 한다(shall).

### 묶음 3 — 관리 화면과 관리자 API

### REQ-ASSIST-004-006 — 계정 목록과 모델 후보 읽기 [Event-driven]

**When** 관리자가 계정 목록을 읽으면, 서버는 모든 계정의 이메일, 관리자 설정 유무, 허용 모델 목록(이름 규칙에 맞는 항목만 남긴 것, 첫 항목이 기본 모델), 사용자가 고른 모델, 지금 쓰일 모델(REQ-ASSIST-003-010의 규칙이되, AI 모드가 아니면 모든 계정에 `null`)과 함께 LiteLLM 모델 목록에서 읽은 모델 후보를 돌려줘야 하며, 응답에 LiteLLM 키·주소와 비밀번호 해시를 담지 않아야 한다(shall).

### REQ-ASSIST-004-007 — 관리 화면 [Event-driven]

**When** 관리자가 "계정 AI 모델"을 열면, 화면은 계정마다 이메일과 지금 쓰일 모델을 보이고, 그 계정에 이미 있는 이름과 모델 후보를 합친 목록에서 쓸 모델을 체크하고 그중 하나를 기본 모델로 정해 저장하게 하며, 관리자 설정이 있는 계정은 확인을 거쳐 기본 모델로 되돌리게 하고, 저장이나 되돌리기의 결과를 그 계정 바로 아래에 안내해야 한다(shall).

### REQ-ASSIST-004-008 — LiteLLM 모델 목록을 읽지 못할 때 [Event-driven]

**When** 서버가 LiteLLM 모델 목록을 읽지 못하면(`LITELLM_BASE_URL` 없음, 연결 실패, 10초 시간 초과, 오류 응답, 형식이 다른 응답), 서버는 계정 목록과 설정은 그대로 돌려주면서 모델 후보가 없다는 사실을 알려야 하고, 화면은 그 사실을 안내하며 체크 목록에 그 계정에 이미 있는 이름만 보여야 한다(shall).

### REQ-ASSIST-004-009 — 허용 모델 저장 [Event-driven]

**When** 관리자가 한 계정의 허용 모델과 기본 모델을 저장하면, 서버는 그 계정의 허용 모델 목록을 기본 모델을 첫 항목으로 한 받은 순서대로 통째로 바꾸고, 사용자가 고른 모델이 새 목록에 없으면 지우며, 바뀐 계정 정보와 함께 관리자 스크립트와 같은 LiteLLM 대조 경고(목록에 없는 이름마다 하나, 목록을 읽지 못하면 확인하지 못했다는 하나, `LITELLM_BASE_URL`이 없으면 없음)를 돌려줘야 하고, 경고 때문에 저장을 막지 않아야 한다(shall).

### REQ-ASSIST-004-010 — 잘못된 저장 거절 [Unwanted]

서버는 목록의 항목마다 따로 앞뒤 공백을 지우고 빈 항목과 중복을 버린 결과가 비었거나, 20개를 넘거나, 이름 규칙(REQ-ASSIST-003-005)을 어긴 항목이 있거나(쉼표가 든 항목 포함), 대상 계정이 없으면 DB를 바꿔서는 안 되며(shall not), 대상 계정이 없으면 404로, 나머지는 이유를 담은 400으로 거절해야 한다(shall).

### REQ-ASSIST-004-011 — 기본 모델로 되돌리기 [Event-driven]

**When** 관리자가 한 계정을 기본 모델로 되돌리면, 서버는 그 계정의 관리자 설정을 지워 그 계정이 기본 모델(`LITELLM_MODEL`)을 쓰게 해야 하며, 설정이 없던 계정이어도 바뀐 것 없이 성공으로 답해야 한다(shall).

### 묶음 4 — 경계

### REQ-ASSIST-004-012 — 런타임·스크립트·DB 경계 [Ubiquitous]

관리 기능은 Node 런타임에만 두어야 하며(Sites 런타임의 관리자 API는 404이고 메뉴가 없다), `scripts/set-user-models.mjs`는 지금과 같이 동작해야 하고, 웹 저장과 스크립트 지정은 DB 스키마를 바꾸지 않은 채 같은 `assistant_models` 행 모양을 남겨야 한다(shall).

## §4 제약

| ID | 제약 | 근거 |
|---|---|---|
| C-19 | Node 런타임에만 둔다. `runtime/sites/`의 기존 파일, `db/schema.ts`, `db/postgres/schema.ts`, `drizzle/`, `drizzle-postgres/`는 바꾸지 않는다. Sites에는 404를 돌려주는 처리기 파일만 더하고, `npm run build`와 `npm run build:node`는 통과해야 한다 | D19, REQ-ASSIST-004-012 |
| C-20 | 새 의존성을 더하지 않는다. `package.json`과 `package-lock.json`의 의존성은 그대로다 | 사용자 요청 |
| C-21 | `scripts/set-user-models.mjs`와 `runtime/node/set-user-models.test.ts`는 바꾸지 않는다. `runtime/assistant-models.ts`에 더하는 코드는 C-14(다른 모듈을 가져오지 않고 지울 수 있는 타입 문법만 씀)를 지킨다 | D15, C-14 |
| C-22 | LiteLLM 키와 주소, 비밀번호 해시는 어떤 응답에도 담지 않는다. LiteLLM 오류 문구도 그대로 넘기지 않는다 | C-18 |
| C-23 | `ADMIN_EMAILS`는 기존 Secret `problem-notebook`의 선택 키(`optional: true`)로 읽는다. 새 Secret이나 ConfigMap을 만들지 않고, `deploy/ci/check-manifests.sh`를 통과해야 한다 | SPEC-DEPLOY-001 |
| C-24 | 시험은 기존 vitest 설정만 쓰고 화면 부품 시험 도구를 더하지 않는다. 커버리지 하한(C-16)을 낮추지 않는다 | 사용자 요청, C-16 |

## §5 제외 범위 (Out of Scope)

아래 항목은 이 SPEC의 범위 밖(out of scope)이다.

### Out of Scope — 관리자 지정과 계정 관리

- 화면에서 관리자를 지정하거나 해제하기, 역할 표나 칼럼 두기(D29)
- 화면에서 계정 만들기·지우기·비밀번호 바꾸기, 가입 화면(D35)

### Out of Scope — 감사 기록과 편의 기능

- 관리자가 바꾼 내용의 이력·감사 기록
- 계정 검색, 페이지 나누기, 여러 계정 한꺼번에 바꾸기
- 두 관리자가 같은 계정을 동시에 고칠 때의 충돌 알림(나중 저장이 남는다)

### Out of Scope — 모델 사용 규칙

- 지금 쓰일 모델을 정하는 규칙, 생성·상태 확인, 사용자의 "AI 모델" 고르기 변경(SPEC-ASSIST-003 범위)
- 계정별 LiteLLM 키, 사용량 제한과 비용 집계

### Out of Scope — ChatGPT Sites

- Sites 런타임의 관리 화면과 관리자 API 동작(404만 돌려준다)

## §6 후속 반영

- sync 단계에서 고칠 문서: `README.md`의 계정별 AI 모델 절과 관리자 초기 설정 절(관리자 지정 한 번 하는 법), `CHANGELOG.md`의 `[Unreleased]`, `.env.example`.
- 선택: `.moai/project/product.md`에 관리 화면이 생겼다는 기록.
