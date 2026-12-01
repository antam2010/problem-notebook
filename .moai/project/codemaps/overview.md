# 코드맵: 아키텍처 개요

> 상태: **현황 분석 기준** (2026-11-30). 현재 코드에서 확인한 사실을 적었고, 목표 구성은 "목표"로 표시해 구분했다. 줄 수는 같은 날 `wc -l`로, 참조 수는 TypeScript 구문 분석으로 만든 import 그래프로 센 값이다(세는 방법은 §4). `interview.md`에 없는 제안은 "권장안 (출처: 2026-11-30 분석 보고, 확정 시점: …)"으로 표시했다. 2026-12-01(로드맵 1)에 테스트 층(§1)과 MX 태그 현황(§4)을 더했다.
>
> 함께 보는 문서: `modules.md`(모듈 목록), `dependencies.md`(패키지·모듈 의존 관계), `entry-points.md`(진입점), `data-flow.md`(데이터 흐름), `../structure.md`, `../tech.md`.

## 1. 한눈에 보기

문제노트는 Next.js 16 앱 하나로 화면과 API를 함께 제공한다. 같은 소스를 Node.js(PostgreSQL)와 ChatGPT Sites(Cloudflare Workers + D1) 두 런타임으로 빌드한다.

```mermaid
flowchart TB
  UI["화면: app/*.tsx, features/problems"] -->|"apiRequest: fetch /api"| API["진입: proxy.ts, app/api/*/route.ts"]
  UI --> MODEL["입력 모델: app/note.ts, app/*-model.ts"]
  API -->|"@notebook-runtime/name"| SEL["runtime/selected"]
  SEL --> NODE["runtime/node"]
  SEL -.->|"Sites 빌드"| SITES["runtime/sites"]
  NODE --> SHARED["공통 서버 모듈: runtime/*.ts"]
  SITES --> SHARED
  SHARED --> MODEL
  NODE --> PGDB[("db/postgres: PostgreSQL")]
  SITES --> D1DB[("db/index.ts: Cloudflare D1")]
  NODE -.-> LLM["LiteLLM Proxy"]
```

| 층 | 위치 | 줄 수 | 역할 |
|---|---|---|---|
| 화면 | `app/*.tsx`, `features/problems/` | `app/` TS·TSX 합계 2,474(라우트 포함), CSS 663, `features/` 280 | 클라이언트 구성 요소. 서버 모듈을 직접 가져오지 않는다 |
| 입력 모델 | `app/note.ts`, `app/*-model.ts` | `app/` 합계에 포함 | zod 스키마, 제한값, 순수 함수 |
| 진입 | `proxy.ts`, `app/api/*/route.ts` | 8, 38 | 인증 보호와 라우트 |
| 런타임 처리기 | `runtime/node/`, `runtime/sites/`, `runtime/selected/` | 444, 378, 6 | 인증 확인, 요청 검증, DB 작업 |
| 공통 서버 모듈 | `runtime/*.ts` | 267 | 응답 형식, 검증 스키마, 도우미 서비스·저장소 |
| 데이터 | `db/postgres/`, `db/` | 199 | Drizzle 연결과 스키마 |
| 테스트 | `vitest.config.ts`, `test/`, `*.test.ts` 6개 | 39, 91, 809 | 동작 고정 테스트와 공통 준비 코드. 운영 코드는 이 파일들을 가져오지 않는다. 2026-12-01에 생겼고, 다른 층의 줄 수(2026-11-30)에는 들어 있지 않다 |
| Sites 지원 | `worker/`, `lib/`, `scripts/`의 Sites 전용 파일 | 30, 304, 2,039 | Worker 진입점, 커넥터, 설치·빌드 스크립트. `lib/` 304줄에는 UI 키트용 `lib/utils.ts` 6줄이 들어 있다. `scripts/` 2,039줄은 전체 2,073줄에서 Node용 `migrate-postgres.mjs` 13줄과 라이선스 파일 `sites-vite-plugin.LICENSE` 21줄을 뺀 값이다 |
| UI 키트(미사용) | `components/ui/` 61개 | 7,334 | shadcn 구성 요소. 화면에서 쓰지 않는다 |

## 2. 핵심 패턴

### 2.1 별칭으로 고르는 런타임

라우트와 미들웨어는 `@notebook-runtime/<name>`만 가져온다. 별칭은 `runtime/selected/`를 가리키고(`tsconfig.json:26`), 그 파일은 Node 빌드에서 `runtime/node/<name>`을 다시 내보낸다. Sites 빌드에서는 Vite 플러그인이 파일 내용을 `runtime/sites/<name>`으로 바꾼다(`vite.config.ts:41-53`). 파일 이름이 영문 소문자일 때만 바뀐다(`vite.config.ts:49`).

### 2.2 owner 범위

모든 표의 기본 키가 `(owner, …)`이고 외래 키도 `owner`를 포함한다(`db/postgres/schema.ts:16`, `:51-53`). 처리기는 `getNotebookUser()`(Node) 또는 `getChatGPTUser()`(Sites)로 얻은 `userId`를 모든 쿼리의 `owner` 조건에 넣는다. Node는 현재 `userId`가 항상 `"owner"`다(`runtime/node/auth.ts:16`).

### 2.3 revision과 409

수정·삭제는 `WHERE owner = ? AND id = ? AND revision = ?`로 실행하고 `revision + 1`을 저장한다. 맞는 행이 없으면 409다(`runtime/node/notes.ts:97-101`, `runtime/http.ts:16`). 도우미 초안 저장도 같은 규칙이다(`runtime/assistant-store.ts:49-58`).

### 2.4 클라이언트 UUID와 멱등 생성

ID는 브라우저가 `crypto.randomUUID()`로 만든다(`app/notebook.tsx:323`). 서버는 `ON CONFLICT DO NOTHING`으로 넣고, 이미 같은 내용이 있으면 그 행을 돌려준다(`runtime/node/notes.ts:65-66`, `:74-87`). 네트워크 오류 뒤 다시 보내도 같은 문제가 두 번 생기지 않는다.

### 2.5 `after()`와 lease로 도는 AI 작업(현재)

`send` 요청은 초안 JSON 안에 작업을 `queued`로 기록하고 바로 응답한다(`runtime/assistant-service.ts:107-116`). 실제 생성은 `after()`가 응답 뒤 같은 웹 프로세스에서 실행한다(`runtime/node/assistant.ts:72`). 실행할 때 4분 lease를 잡아 중복 실행을 막고(`runtime/assistant-service.ts:25-27`), 화면은 lease가 지난 작업을 `resume`으로 다시 부른다(`app/study-assistant.tsx:132-134`). 목표 구성에서는 PostgreSQL 작업 표와 별도 워커로 바뀐다(`../tech.md` §3.7).

### 2.6 의존성을 주입받는 도우미 서비스

`assistantHandlers()`는 사용자 확인, 저장소, 생성기, 실행 예약, 모드 함수를 주입받아 GET·POST 처리기를 만든다(`runtime/assistant-service.ts:7-13`, `:22`). Node와 Sites는 같은 처리기에 서로 다른 구현을 넣는다(`runtime/node/assistant.ts:71-74`, `runtime/sites/assistant.ts:15-20`). 작업 큐로 바꿀 때 `schedule` 자리를 바꾸는 데서 시작하는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계)이다.

### 2.7 화면과 서버가 같이 쓰는 검증

`app/note.ts`, `app/study-model.ts`, `app/lecture-model.ts`, `app/glossary-model.ts`, `app/assistant-model.ts`의 zod 스키마를 화면이 입력 확인에 쓰고, 서버의 `runtime/*-validation.ts`가 확장해 요청을 검증한다(`runtime/notes-validation.ts:1-9`). 제한값을 바꾸면 양쪽이 함께 바뀐다.

## 3. 시스템 경계

| 경계 | 현재 | 근거 |
|---|---|---|
| 브라우저 → 앱(Node) | `proxy.ts`가 HTTP Basic을 확인한다. 통과하면 모든 요청이 사용자 `"owner"`다 | `proxy.ts:4-8`, `runtime/node/auth.ts:4-17` |
| 브라우저 → 앱(Sites) | ChatGPT 플랫폼이 붙인 `oai-authenticated-user-*` 헤더를 믿는다. `protect()`는 통과만 시킨다 | `app/chatgpt-auth.ts:21-40`, `runtime/sites/protection.ts:3-5` |
| 앱 → PostgreSQL | `postgres` 드라이버, 연결 최대 5개 | `db/postgres/index.ts:7-13` |
| 앱 → D1 | Worker 바인딩 `env.DB` | `db/index.ts:5-13` |
| 앱 → LiteLLM | `fetch`로 `/v1/chat/completions` 호출, 150초 제한 | `runtime/node/assistant.ts:49-54` |
| Worker → 커넥터 | 요청마다 커넥터 바인딩을 연결한다. 화면에서는 쓰지 않는다 | `worker/index.ts:6-27` |

화면에서 쓰지 않는 영역은 `components/ui/`, `hooks/use-mobile.ts`, `lib/utils.ts`, `components/connector-error.tsx`, `examples/d1/`이다(`modules.md` §6).

## 4. 많이 참조되는 모듈

다른 파일 세 개 이상이 가져오는 모듈이다. 바꾸면 영향이 넓으므로 `@MX:ANCHOR` 후보로 본다. 운영 코드에는 `@MX` 태그가 없다. 2026-12-01 기준 태그는 테스트 지원 파일 다섯 곳에만 있다(`test/setup.ts` WARN, `test/db.ts` ANCHOR, `test/global-setup.ts`·`vitest.config.ts`·`runtime/node/assistant.db.test.ts` NOTE).

**세는 방법(2026-11-30)**

- **범위**: `app`, `features`, `runtime`, `db`, `lib`, `worker`, `hooks` 아래의 `.ts`·`.tsx`·`.mts` 파일과 `proxy.ts`, 모두 64개다. `.d.ts` 파일(`lib/connector-preview.d.ts`) 1개도 들어간다. `components/`(UI 키트)와 `scripts/`는 범위 밖이라 그 파일이 가져오는 것은 세지 않았다. 그래서 UI 키트만 쓰는 `lib/utils.ts`와 `hooks/use-mobile.ts`는 표에 없다. 테스트 파일(`*.test.ts`)은 세지 않는다. 아래 표는 테스트 파일이 생기기 전(2026-11-30)에 센 값이다.
- **도구**: TypeScript 컴파일러 API로 각 파일을 구문 분석해 import 그래프를 만들었다. 상대 경로와 별칭(`@/*`, `@notebook-runtime/*` → `runtime/selected/*`)은 실제 파일로 풀었고, `.mjs`로 적은 경로는 `.mts` 파일로 맞췄다. 스크립트와 결과는 `.moai/state/verify/bf7c1846/fanin.mjs`, `fanin.out`이다.
- **세는 대상**: `import`, `import type`, `export … from`, 동적 `import()`, 타입 위치의 `import("…")`를 모두 센다. 그래서 타입만 가져오는 파일과 `.d.ts` 파일도 들어간다. 한 파일이 같은 모듈을 여러 번 가져와도 1로 센다.
- **괄호 안 수**: 타입 전용 import만 하는 파일을 뺀 값이다. 두 값이 같으면 적지 않았다.

| 모듈 | 가져오는 파일 수 | 무엇을 가져가는가 |
|---|---|---|
| `app/study-model.ts` | 13 (값 9) | `idSchema`, `revisionSchema`, 시험·강의 필드, 타입 |
| `app/note.ts` | 11 | `fieldsSchema`, `blankCount`, `validAnswers`, `parseProblemPaste`, `titleOf` |
| `runtime/http.ts` | 7 | `respond`, `readBody`, `unauthorized`, `conflict` |
| `app/glossary.tsx` | 6 | `LinkedTerms`, `GlossaryProvider` |
| `app/api-client.ts` | 5 | `apiRequest`, `RequestError` |
| `app/assistant-model.ts` | 5 | 초안 스키마, `previewProposal`, `problemKey` |
| `app/lecture-model.ts` | 5 | `blocksSchema`, `documentBytes`, `decodeBlocks` |
| `db/postgres/index.ts` | 5 | `getDb`, `getConnection`, `hasPgCode` |
| `runtime/node/auth.ts` | 5 | `getNotebookUser`, `validCredentials` |
| `app/chatgpt-auth.ts` | 4 | `getChatGPTUser` |
| `app/glossary-model.ts` | 4 | `termFields`, `termKey` |
| `db/index.ts` | 4 | `getDb`(Sites의 D1 연결). `runtime/sites/`의 `glossary`·`health`·`notes`·`study` |
| `db/schema.ts` | 4 | D1 표 정의. `db/index.ts`(`* as schema`)와 `runtime/sites/`의 `glossary`·`notes`·`study` |
| `lib/connector-contract.mts` | 4 (값 1) | `createConnectors`(`lib/connectors.ts`), `ConnectorBinding` 타입(`lib/connector-context.ts`, `lib/connector-preview.d.ts`, `worker/index.ts`) |
| `db/postgres/schema.ts` | 3 | PostgreSQL 표 정의 |
| `runtime/assistant-store.ts` | 3 (값 2) | `assistantStore`, `Statement` 타입 |

같은 그래프에서 순환 의존은 0건이다. 화면 파일이 `runtime/`이나 `db/`를 직접 가져오는 경우도 없다. `app/` 아래에서 `runtime/`을 가져오는 파일은 API 라우트(`app/api/*/route.ts`)뿐이다.
