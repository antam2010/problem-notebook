# 코드맵: 의존 관계

> 상태: **현황 분석 기준** (2026-11-30). 패키지 버전은 `package-lock.json` 기준이고, 내부 의존은 import 검색으로 확인했다. 버전과 쓰임새의 상세 표는 `../tech.md` §1에 있다. 테스트 도구와 테스트 쪽 의존은 2026-12-01(로드맵 1)에 더했다.
>
> 함께 보는 문서: `overview.md`, `modules.md`, `entry-points.md`, `data-flow.md`.

## 1. 외부 패키지 묶음

### 실행에 쓰는 패키지

| 패키지 | 버전 | 쓰는 곳 |
|---|---|---|
| `next` | 16.3.4 | `next/server`(`proxy.ts`, `runtime/node/protection.ts`, `runtime/node/assistant.ts`의 `after`, `runtime/sites/protection.ts`), `next/headers`(`runtime/node/auth.ts`, `app/chatgpt-auth.ts`), `next/navigation`(`app/chatgpt-auth.ts`) |
| `react`, `react-dom` | 19.2.6 | 화면 전체 |
| `drizzle-orm` | 0.45.2 | `db/`, `runtime/node/*`, `runtime/sites/*`, `scripts/migrate-postgres.mjs` |
| `postgres` | 3.4.7 | `db/postgres/index.ts`, `scripts/migrate-postgres.mjs` |
| `zod` | 3.25.76 | `app/note.ts`, `app/*-model.ts`, `runtime/*-validation.ts`, `runtime/node/assistant.ts` |
| `lucide-react` | 1.31.0 | 화면 파일 11개 |

`postgres`와 `drizzle-orm`은 운영 이미지에 따로 한 번 더 복사한다(`Dockerfile:17-18`). 마이그레이션 스크립트가 standalone 번들 밖에서 돌기 때문이다.

Node.js 기본 모듈은 `node:crypto`(`runtime/node/auth.ts:1`)와 `node:async_hooks`(`lib/connector-context.ts:1`) 두 개를 쓴다.

### Sites 빌드에만 쓰는 패키지

`vinext`, `vite`, `@cloudflare/vite-plugin`, `@vitejs/plugin-react`, `@vitejs/plugin-rsc`, `react-server-dom-webpack`, `wrangler`, `@cloudflare/workers-types`, `json-rpc-2.0`, `raw-body`. 모두 devDependencies다. 런타임 모듈 `cloudflare:workers`는 `db/index.ts:1`과 `runtime/sites/assistant.ts:1`이 가져온다.

### 개발 도구

`typescript`, `eslint`, `eslint-config-next`, `drizzle-kit`, `tailwindcss`, `@tailwindcss/postcss`, `@types/node`, `@types/react`, `@types/react-dom`, 그리고 테스트 도구 `vitest`·`@vitest/coverage-v8`(둘 다 5.1.2로 정확히 고정, 2026-12-01 추가).

### 설치되어 있으나 화면에서 쓰지 않는 패키지

UI 키트(`components/ui/`)만 쓰는 패키지 14개: `radix-ui`, `@base-ui/react`, `@shadcn/react`, `class-variance-authority`, `cmdk`, `embla-carousel-react`, `input-otp`, `next-themes`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `recharts`, `sonner`, `vaul`. 어디서도 가져오지 않는 패키지 3개: `date-fns`, `@hookform/resolvers`, `tw-animate-css`. `clsx`와 `tailwind-merge`는 `lib/utils.ts`만 쓰고, `lib/utils.ts`는 UI 키트만 쓴다. ChatGPT Sites에서 쓸 수 있어 지우지 않고 둔다. 2026-11-30 SPEC-INFRA-001 계획 단계에서 확정했다(`../tech.md` §1).

## 2. 내부 모듈 의존 그래프

### Node 빌드

```mermaid
flowchart LR
  LAY["app/layout.tsx"] --> SA["app/study-assistant.tsx"]
  LAY --> GL["app/glossary.tsx"]
  NB["app/notebook.tsx"] --> FP["features/problems/*"]
  NB --> SP["app/study-panels.tsx"]
  NB --> GL
  NB --> SA
  SP --> ER["app/exam-review.tsx"]
  LE["app/lecture-editor.tsx"] --> LD["app/lecture-drawing.tsx"]
  NB --> AC["app/api-client.ts"]
  SP --> AC
  LE --> AC
  SA --> AC
  GL --> AC
  NB --> MOD["app/note.ts, app/*-model.ts"]
  AC -.->|"HTTP /api/*"| RT["app/api/*/route.ts"]
  RT --> SEL["runtime/selected/*"]
  PX["proxy.ts"] --> SEL
  SEL --> RN["runtime/node/*"]
  RN --> SH["runtime/http.ts, runtime/*-validation.ts"]
  RN --> AS["runtime/assistant-service.ts, runtime/assistant-store.ts"]
  RN --> DBP["db/postgres/index.ts, db/postgres/schema.ts"]
  SH --> MOD
  AS --> MOD
  RN --> MOD
```

### Sites 빌드에서 달라지는 부분

```mermaid
flowchart LR
  SEL["runtime/selected/*: 플러그인이 내용 교체"] --> RS["runtime/sites/*"]
  RS --> CA["app/chatgpt-auth.ts"]
  RS --> SH["runtime/http.ts, runtime/*-validation.ts"]
  RS --> AS["runtime/assistant-service.ts, runtime/assistant-store.ts"]
  RS --> DBD["db/index.ts, db/schema.ts"]
  DBD --> CFW["cloudflare:workers env.DB"]
  WK["worker/index.ts"] --> LC["lib/connector-context.ts"]
  WK --> VH["vinext/server/fetch-handler"]
```

### 테스트(2026-12-01 추가)

테스트 파일(`*.test.ts`)과 공통 준비 코드(`test/`)는 운영 모듈을 가져오기만 하고, 운영 코드에서 테스트 쪽을 가져오는 곳은 없다(import 검색 0건). DB 테스트 3개는 `test/db.ts`를 거쳐 `db/postgres/index.ts`의 연결을 쓰고, 파일마다 맨 위에서 `runtime/node/auth`를 mock해 owner를 나눈다. `vitest.config.ts`는 Sites 빌드 설정(`vite.config.ts`)을 불러오지 않으므로, 테스트는 별칭 `@notebook-runtime/*`가 가리키는 Node 런타임을 그대로 쓴다.

## 3. 의존 규칙

현재 코드에서 다음 규칙이 지켜지고 있다(2026-11-30 import 그래프 결과, 세는 방법은 `overview.md` §4). 이 규칙을 이후 변경에서도 지키는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 1 기반 정리 SPEC 계획 단계)이다.

| 규칙 | 확인 결과 |
|---|---|
| 화면 파일은 `runtime/`·`db/`를 직접 가져오지 않는다 | 위반 0건 |
| `runtime/`은 `app/`에서 입력 모델(`note`, `study-model`, `lecture-model`, `glossary-model`, `assistant-model`)과 `chatgpt-auth`만 가져온다 | 화면 구성 요소를 가져오는 곳 0건 |
| `runtime/node/`와 `runtime/sites/`는 서로를 가져오지 않는다 | 0건, 0건 |
| 라우트와 `proxy.ts`는 `@notebook-runtime/*`만 가져온다 | `app/api/*/route.ts` 5개, `proxy.ts:2` |
| 순환 의존이 없다 | 64개 파일에서 0건 |

새 런타임 모듈은 `runtime/node/<name>.ts`, `runtime/sites/<name>.ts`, `runtime/selected/<name>.ts` 세 파일을 함께 만든다. 이름은 영문 소문자만 쓴다(`vite.config.ts:49`).

## 4. 외부 시스템 의존

| 시스템 | 연결 방식 | 설정 | 실패 시 동작 |
|---|---|---|---|
| PostgreSQL | `postgres` 드라이버 + Drizzle, 연결 최대 5개 | `DATABASE_URL` | `/api/healthz` 503, 처리기는 예외를 다시 던져 500(`app/api/healthz/route.ts:9-10`, `runtime/node/notes.ts:71`) |
| LiteLLM Proxy | `fetch` POST `/v1/chat/completions`, 150초 제한 | `LITELLM_BASE_URL`, `LITELLM_MODEL`, `LITELLM_API_KEY`, `LITELLM_VISION_MODEL` | 작업을 `failed`로 기록하고 안내 문구를 남긴다(`runtime/assistant-service.ts:33-37`). 설정이 없으면 규칙 모드(`runtime/node/assistant.ts:35`) |
| Cloudflare D1 | Worker 바인딩 `env.DB` | `.openai/hosting.json`의 `d1: "DB"` | 바인딩이 없으면 오류(`db/index.ts:6-10`) |
| ChatGPT 인증 | 요청 헤더 `oai-authenticated-user-*` | Sites 플랫폼 | 헤더가 없으면 401(`app/chatgpt-auth.ts:25`, `runtime/http.ts:15`) |
| 목표: SMTP | 정하지 않음(OI-03) | 로드맵 3에서 정함 | — |
| 목표: 작업 큐 | PostgreSQL 작업 표 | 로드맵 4에서 정함 | 재시도 횟수와 lease로 복구 |
