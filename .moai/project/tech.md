# 문제노트 기술 문서

> 상태: **현황 분석 기준** (2026-11-30), **로드맵 1 반영** (2026-12-01). 2026-12-01에는 로드맵 1(SPEC-INFRA-001)로 바뀐 테스트·CI·lint·Docker·PostgreSQL 관련 사실과 그 근거 줄만 고쳤다. 이 문서의 서술은 출처에 따라 세 가지로 나뉜다.
>
> - **결정**: `.moai/project/interview.md`(이하 `interview.md`)에 기록된 사용자 결정이다. 결정 로그도 포함한다. `interview.md` 줄 번호를 붙였다.
> - **현재 코드**: 저장소에서 확인한 사실이다. 파일:줄을 붙였다.
> - **권장안**: 이 문서를 만들며 오케스트레이터가 코드와 참조 프로젝트 dongle의 방식을 분석해 제안한 것이다. 사용자가 정한 것이 아니므로 "권장안 (출처: 2026-11-30 분석 보고, 확정 시점: …)"으로 표시하고, 확정 시점에 적은 SPEC의 계획 단계에서 사용자 확인을 거쳐 확정한다.
>
> dongle과 server-mini2의 세부 방식처럼 직접 확인하지 못한 내용은 "(추정)"으로 표시했다. §3의 항목과 §9의 마이그레이션 정책에는 `NAV:DEC` 토큰과 상태(결정 또는 권장안)를 붙여, 이후 SPEC이 같은 항목을 가리킬 수 있게 했다. 미결 항목(`OI-nn`) 목록은 `product.md` §8에 있다.
>
> 함께 보는 문서: `product.md`(기능·로드맵·미결 항목), `structure.md`(저장소·라우트·데이터·배포 구조), `codemaps/`(모듈 의존 관계·데이터 흐름).

## 1. 기술 스택

버전은 `package.json`의 지정값과 `package-lock.json`이 실제로 고정한 버전이다(2026-11-30 확인. 테스트 도구와 `package.json` 줄 번호는 2026-12-01 확인).

### 실행에 쓰는 패키지

| 패키지 | `package.json` | 고정 버전 | 용도 |
|---|---|---|---|
| `next` | 16.3.4 (`package.json:37`) | 16.3.4 | 화면·API·미들웨어. standalone 출력(`next.config.ts:4`) |
| `react`, `react-dom` | 19.2.6 (`package.json:41`, `:43`) | 19.2.6 | 화면 |
| `drizzle-orm` | 0.45.2 (`package.json:33`) | 0.45.2 | PostgreSQL(`drizzle-orm/postgres-js`)과 D1(`drizzle-orm/d1`) 접근 |
| `postgres` | 3.4.7 (`package.json:39`) | 3.4.7 | PostgreSQL 드라이버. 연결 최대 5개, 연결 제한 시간 10초(`db/postgres/index.ts:11`) |
| `zod` | ^3.25.76 (`package.json:50`) | 3.25.76 | 입력 검증. 화면과 서버가 같은 스키마를 쓴다 |
| `lucide-react` | ^1.31.0 (`package.json:36`) | 1.31.0 | 아이콘(`app/`·`features/`의 11개 파일) |

### 개발 도구

| 패키지 | 버전 | 비고 |
|---|---|---|
| `typescript` | 5.9.3 (`package.json:70`) | `strict: true`(`tsconfig.json:11`) |
| `eslint`, `eslint-config-next` | 9.39.4, 16.3.4 (`package.json:63-64`) | Next.js core-web-vitals와 TypeScript 규칙(`eslint.config.mjs:2-7`). 경고 상한 9건(`package.json:13`의 `--max-warnings 9`) |
| `drizzle-kit` | 0.31.10 (`package.json:62`) | 마이그레이션 생성 |
| `tailwindcss`, `@tailwindcss/postcss` | 4.2.1 (`package.json:68`, `:55`) | UI 키트용. 앱 스타일인 `app/globals.css`는 Tailwind를 가져오지 않는다 |
| `@types/node` | 22.19.19 (`package.json:56`) | 실행 환경은 Node.js 24다. 타입 버전과 실행 버전이 다르다 |
| `vitest`, `@vitest/coverage-v8` | 5.1.2, 5.1.2 (`package.json:73`, `:61`, `^`·`~` 없이 정확히 고정) | 테스트 실행과 v8 커버리지. 설정은 Sites 빌드 설정을 불러오지 않는 독립 파일 `vitest.config.ts`이고 Node 환경에서 돈다(§8). 2026-12-01 추가 |

### Sites 전용 패키지(devDependencies)

`@cloudflare/vite-plugin` 1.37.1, `@cloudflare/workers-types` 4.20260515.1, `@vitejs/plugin-react` 6.0.2, `@vitejs/plugin-rsc` 0.5.26, `react-server-dom-webpack` 19.2.6, `vinext` 1.0.0-beta.5, `vite` 8.0.13, `wrangler` 4.92.0, `json-rpc-2.0` 1.7.1, `raw-body` 3.0.2(`package.json:53-74`). 뒤의 두 패키지는 Sites 커넥터 미리보기 스크립트만 쓴다(`scripts/connector-preview/`, `scripts/vite/connector-preview-plugin.mjs:5`).

### UI 키트(설치되어 있으나 화면에서 쓰지 않음)

`components/ui/`의 61개 파일은 `app/`·`features/`에서 하나도 가져오지 않는다. 다음 17개 패키지는 `components/` 밖에서 쓰이지 않는다: `radix-ui`, `@base-ui/react`, `@shadcn/react`, `class-variance-authority`, `cmdk`, `embla-carousel-react`, `input-otp`, `next-themes`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `recharts`, `sonner`, `vaul`, `date-fns`, `@hookform/resolvers`, `tw-animate-css`. 이 가운데 `date-fns`, `@hookform/resolvers`, `tw-animate-css`는 `components/ui/` 안에서도 쓰이지 않는다. `clsx`·`tailwind-merge`는 `lib/utils.ts`만 쓰고, `lib/utils.ts`는 UI 키트만 쓴다. ESLint는 이 파일들에 일부 규칙을 끈다(`eslint.config.mjs:27-36`).

키트를 지우지 않고 둔다. 2026-11-30 SPEC-INFRA-001 계획 단계에서 확정했다(SPEC-INFRA-001 `spec.md` §2.3 가정 a). ChatGPT Sites에서 이 키트를 쓸 수 있고, Sites 경로를 지우는 일은 이번 범위 밖이기 때문이다(`interview.md:40`).

### 플랫폼

| 항목 | 현재 | 목표 |
|---|---|---|
| Node.js | 이미지 `node:24-bookworm-slim`(`Dockerfile:1`, `:9`). `engines.node`는 `>=22.13.0`(`package.json:6`). 이 개발 PC는 v24.22.2 | 그대로 |
| PostgreSQL | 로컬 compose `postgres:18-bookworm`(`compose.yaml:20`, 볼륨은 `/var/lib/postgresql`, `:26`). 로컬 테스트 DB(`scripts/test-db.sh:55`)와 CI 서비스 컨테이너(`.github/workflows/ci.yml:34`)도 같은 이미지를 쓴다. 2026-12-01 전에는 로컬이 17이었다 | 운영은 호스트 PostgreSQL 18(`interview.md:16`). OI-06은 18로 결정했다(SPEC-INFRA-001 U1) |
| Sites | Cloudflare Workers + D1, 바인딩 이름 `DB`(`.openai/hosting.json`, `cloudflare-env.d.ts`) | 그대로 |

## 2. 실행 환경 세 가지

| 환경 | 용도 | 실행 명령 | DB | 인증 | 양 도우미 |
|---|---|---|---|---|---|
| ChatGPT Sites | ChatGPT에서 개발하고 미리보기 | `npm run dev`, `npm run build`(`package.json:10-11`). 일반 환경에서는 vinext CLI를 5173 포트로 띄운다(`scripts/run-framework.mjs:18-22`) | Cloudflare D1 | ChatGPT 인증 헤더(`app/chatgpt-auth.ts:21-40`). 로컬 미리보기는 `sites()` 플러그인이 헤더를 흉내 낸다(`scripts/vite/sites-vite-plugin.ts:32`, `:105-118`) | 규칙 모드만. 요청 안에서 바로 처리한다(`runtime/sites/assistant.ts:17-19`) |
| 로컬 | PostgreSQL 동작 확인 | `docker compose up --build -d` 또는 `npm run db:migrate` 후 `npm run dev:node`(`README.md:19-27`) | 개발용 PostgreSQL 18 | 이메일·비밀번호 로그인과 세션 쿠키(`runtime/node/auth.ts`, `runtime/node/session.ts`) | `LITELLM_BASE_URL`·`LITELLM_MODEL`이 있으면 AI, 없으면 규칙 모드(`runtime/node/assistant.ts:35`) |
| 운영 k3s | 실제 사용자가 접속 | 이미지의 `node server.js`, init 컨테이너가 마이그레이션(`deploy/k3s/deployment.yaml:32-35`, `:56`) | 운영 PostgreSQL(목표: 호스트 18) | 로컬과 같은 이메일·비밀번호 로그인과 세션 쿠키다. 세션 토큰은 SHA-256 값만 PostgreSQL에 둔다(`runtime/node/auth.ts`, §3.6) | 현재 `after()`, 목표 작업 큐와 워커(결정, §3.7) |

로컬과 운영의 예전 단일 계정 방식과 그 환경 변수(`NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`)는 이메일·비밀번호 로그인으로 대체되어 쓰지 않는다.

런타임은 실행 중의 환경 변수가 아니라 **빌드 도구**가 고른다. `next build`는 `@notebook-runtime/*` 별칭을 따라 `runtime/node/`를 묶고, Sites 빌드는 Vite 플러그인이 같은 별칭의 대상을 `runtime/sites/`로 바꾼다(`structure.md` §3). 세 환경의 데이터는 서로 동기화되지 않는다(`README.md:11`, `problem-notebook-spec.md` §5).

## 3. 아키텍처 결정과 권장안

각 항목의 **상태**는 결정(`interview.md`에 기록된 사용자 결정) 또는 권장안(오케스트레이터 제안) 가운데 하나다. 상태가 결정인 항목 안에도 `interview.md`에 없는 구현 세부가 있으면 그 줄에 권장안을 따로 표시했다.

### 3.1 @NAV:DEC-SINGLE-NEXTJS — 하나의 Next.js 앱

- **상태**: 결정(`interview.md:14`, `:17`, `:40`)
- **결정**: 화면과 API를 하나의 Next.js 16 앱으로 운영하고 서버는 Node.js 24로 실행한다. 화면과 API를 나누지 않는다.
- **근거**: 개인 프로젝트 규모이고, 현재 코드가 이미 App Router 라우트 처리기(`app/api/*/route.ts`)와 미들웨어(`proxy.ts`)로 서버 기능을 갖추고 있다.
- **결과**: 이미지 하나에 화면·API·마이그레이션 스크립트가 함께 들어간다(`Dockerfile:12-18`). AI 워커도 이 이미지에서 실행 명령만 바꿔 띄운다(결정, `interview.md:18`). 다만 지금 이미지에는 워커 진입점이 없으므로 빌드 변경이 필요하다(§3.7).

### 3.2 @NAV:DEC-DUAL-RUNTIME — 이중 런타임 유지와 세 가지 규칙

- **상태**: 결정(`interview.md:20-23`, `:54`)
- **결정**: ChatGPT Sites 런타임(Cloudflare Workers + D1)과 Node.js 런타임(PostgreSQL)을 함께 유지한다. Sites 전용 코드는 쓰지 않는 코드가 아니다.
- **규칙 1**: 기준 소스는 GitHub 저장소 하나다. ChatGPT에서 만든 변경도 git으로 합친다(`interview.md:22`).
- **규칙 2**: 운영 기준은 Node.js/PostgreSQL이다. Sites는 미리보기에 필요한 범위만 구현해도 된다. 예를 들어 AI는 규칙 모드만 두고 큐는 두지 않는다(`interview.md:21`).
- **규칙 3**: CI는 Node 빌드와 Sites 빌드를 모두 확인한다(`interview.md:23`). 2026-12-01부터 `.github/workflows/ci.yml`의 `Verify` 잡이 두 빌드를 차례로 돌린다(`:75-80`).
- **근거**: 사용자가 ChatGPT와 로컬 양쪽에서 계속 개발한다(`interview.md:54`). 서버 코드가 작아 두 벌을 유지하는 부담이 크지 않다(`runtime/node` 444줄, `runtime/sites` 378줄).
- **결과**: 서버 기능과 DB 스키마의 변경은 두 런타임에 모두 반영한다(`interview.md:20`). 새 런타임 모듈 이름은 영문 소문자만 쓸 수 있다(현재 코드 제약, `vite.config.ts:49`, `structure.md` §3). 검증 스키마와 도우미 로직은 지금 `app/*-model.ts`와 `runtime/*.ts`에 한 벌만 있다(현재 코드). 새 기능도 이 배치를 따르는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계)이다.

### 3.3 @NAV:DEC-OWNER-SCOPE — owner로 시작하는 복합 키

- **상태**: 결정(`interview.md:31`, 기존 `owner` 칸으로 사용자별 데이터를 나눈다). 복합 키 구조 자체는 현재 코드에 이미 있다.
- **현재 코드**: 모든 표의 기본 키와 외래 키가 `owner`로 시작하고, 모든 조회와 수정에 `owner = 현재 사용자` 조건을 건다(`db/postgres/schema.ts:16`, `:28`, `:39-40`, `:51-53`, `:66`, `:79`).
- **근거**: 사용자별 데이터 분리를 스키마 수준에서 보장한다. 외래 키가 같은 `owner` 안에서만 이어지므로 다른 사용자의 행을 참조할 수 없다.
- **결과**: 공개 가입은 데이터 표를 바꾸지 않고 `owner`에 사용자 ID를 넣는 것으로 데이터를 나눈다(`interview.md:31`). 기존 `"owner"` 행을 첫 관리자에게 옮기는 방법은 아직 정하지 않았다. 부모·자식 표를 따로 UPDATE하면 순서와 관계없이 외래 키 위반이 나므로, 가능한 방법을 §9 "owner 이전"에 적었다(미결, OI-10).
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계): 새 데이터 표도 `(owner, id)` 복합 키로 만든다.

### 3.4 @NAV:DEC-REVISION-CAS — revision 기반 낙관적 동시성

- **상태**: 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계). 아래 규칙은 현재 코드에 있고, 이후 SPEC에서도 사용자가 편집하는 표에 이 규칙을 이어 쓰자는 것이 권장안이다.
- **현재 코드**: 수정·삭제 요청은 마지막으로 읽은 `revision`을 함께 보낸다. 서버는 `revision`이 같은 행만 고치면서 값을 1 올리고, 맞는 행이 없으면 409를 돌려준다(`runtime/node/notes.ts:97-101`, `:111-114`, `runtime/http.ts:16`).
- **멱등 생성**: 생성 요청은 클라이언트가 만든 UUID로 `ON CONFLICT DO NOTHING` 삽입을 하고, 같은 내용이 이미 있으면 그 행을 돌려준다. 그래서 같은 요청을 다시 보내도 두 번 생기지 않는다(`runtime/node/notes.ts:52`, `:74-87`).
- **도우미 초안**: 같은 규칙을 원시 SQL로 구현했다(`runtime/assistant-store.ts:49-58`). 일괄 저장은 revision이 다르면 `state`를 NULL로 만들어 NOT NULL 제약 위반으로 트랜잭션 전체를 되돌린다(`runtime/assistant-store.ts:68-71`, `db/postgres/schema.ts:73`).
- **결과**: 409를 받은 화면은 서버가 보낸 안내 문구("최신 내용을 확인해 주세요", `runtime/http.ts:16`)를 보여 준다(`app/api-client.ts:13-16`). 용어사전 화면은 409를 받으면 목록을 다시 읽는다(`app/glossary.tsx:178`).

### 3.5 @NAV:DEC-HOST-POSTGRES — 호스트 PostgreSQL

- **상태**: 결정(`interview.md:16`)
- **결정**: 운영 DB는 server-mini2 호스트의 PostgreSQL 18에 앱 전용 계정과 DB를 만들어 쓴다(dongle 방식). k3s 안에 DB를 띄우지 않는다.
- **근거**: 호스트에서 이미 운영하는 PostgreSQL을 다시 쓴다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계): 이 DB를 호스트 백업 대상에 넣는다. 백업 방식은 dongle의 restic 일일 백업을 따르는 것으로 보았다(추정, dongle 방식, §3.9).
- **결과**: Pod는 `DATABASE_URL`로 호스트 DB에 접속한다. 작업 큐(§3.7)도 같은 DB를 쓰므로 새 인프라가 필요 없다. 로컬 compose도 2026-12-01부터 18이라 운영과 메이저 판이 같다(OI-06 결정, SPEC-INFRA-001).

### 3.6 공개 가입과 로그인

이 절은 두 항목으로 나뉜다. 가입·로그인의 범위는 사용자 결정이고(첫 항목), 세션 방식·첫 관리자 생성 방식·안전 장치는 권장안이다(둘째 항목). 항목마다 `NAV:DEC` 토큰을 따로 붙였다.

#### @NAV:DEC-PUBLIC-SIGNUP — 공개 가입과 로그인 범위

- **상태**: 결정(`interview.md:24`, `:28`, `:31`, `:53`, `:61`)
- **결정**: 사용자별로 데이터를 나누기 위해 로그인을 둔다. 누구나 가입할 수 있다. 가입, 이메일 인증, 비밀번호 찾기, SMTP 메일 발송, 이용약관·개인정보 안내, 가입 열기·닫기 스위치, 로그인 시도·메일 발송 횟수 제한을 갖춘다. 기존 `owner` 칸으로 사용자별 데이터를 나누고, 기존 `"owner"` 데이터는 첫 관리자 계정에 연결한다. 공개 가입이므로 가입·메일·AI 사용량에 남용 방지 장치를 둔다.
- **근거**: 데이터를 개인화하려면 로그인이 필요하다는 판단(`interview.md:53`)과 누구나 가입 선택(`interview.md:61`).
- **결과**: 로그인을 들이면 `getNotebookUser()`(`runtime/node/auth.ts:14-17`)가 로그인한 사용자를 돌려주도록 바뀌고, 호출 11곳(`runtime/node/notes.ts`·`glossary.ts` 각 4곳, `study.ts` 3곳)과 도우미 주입 1곳(`runtime/node/assistant.ts:72`)이 함께 영향을 받는다. `proxy.ts`의 Basic 인증(`runtime/node/protection.ts:4-15`)과 401 때 보이는 "ChatGPT로 로그인" 링크(`features/problems/problem-list.tsx:71`)도 런타임별로 나눠야 한다.

#### @NAV:DEC-AUTH-SESSION — 세션 방식, 첫 관리자, 안전 장치

- **상태**: 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계). 사용자 확인 항목은 OI-09다.
- **권장안**: 세션은 PostgreSQL 표에 저장하고 JWT는 쓰지 않는다. 세션 저장에도 Redis를 쓰지 않는다. 사용자가 정한 것은 큐 서버로 Redis를 들이지 않는다는 것이고(`interview.md:18`, `:40`), 이를 세션 저장까지 넓힌 것이 이 권장안이다. 첫 관리자 계정은 CLI로 만든다. Sites 런타임은 ChatGPT 인증을 그대로 쓴다(규칙 2, `interview.md:21`을 인증에 적용한 것).
- **dongle에서 가져올 안전 장치**(추정, dongle 방식, 위와 같은 권장안): Argon2id 해시(m=19456, t=2, p=1), httpOnly·Secure·SameSite 쿠키, 세션 토큰은 다이제스트만 저장, Origin 허용 목록, 로그인 시도를 이메일별로 세기, 실패 원인을 드러내지 않는 일반화된 오류 문구, 없는 이메일에도 더미 검증을 수행해 응답 시간을 맞추기, 비밀번호 변경 시 모든 세션 폐기. 로그인 시도 제한을 둔다는 것 자체는 결정이고(`interview.md:31`), 이를 이메일별로 세는 것이 권장안이다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 3 가입 SPEC 계획 단계): 가입 스위치를 환경 변수 `SIGNUP_OPEN`으로 두고(dongle 방식, 추정), 가입·비밀번호 찾기 응답에서도 계정이 있는지 드러내지 않는다. 가입 스위치와 SMTP 메일 발송을 둔다는 것은 결정이며(`interview.md:31`), 메일 제공자는 OI-03에서 정한다(dongle은 Resend, 로컬은 Mailpit, `interview.md:46`).
- **근거**: Redis를 들이지 않고 개인 프로젝트 규모를 생각하면 DB 세션이 가장 단순하다. 세션 행을 지우면 바로 로그아웃·강제 폐기가 된다. 첫 관리자를 CLI로 만들면 가입을 닫아 둔 채로 첫 계정을 만들 수 있다.
- **결과**: 이 권장안이 확정되면 `getNotebookUser()`는 세션 쿠키로 세션 표를 조회하게 된다.

### 3.7 @NAV:DEC-AI-JOB-QUEUE — PostgreSQL 작업 큐와 별도 워커

- **상태**: 결정(`interview.md:18`, `:32`, `:37`, `:58-59`). 아래 권장안 두 줄은 `interview.md`에 없는 구현 세부다.
- **현재 방식**: `send` 요청이 초안 JSON 안에 작업 `{ state: "queued", lease: 0 }`을 넣어 revision 조건으로 저장하고(`runtime/assistant-service.ts:112-114`), `after()`로 응답 뒤 같은 웹 프로세스에서 실행을 예약한다(`runtime/assistant-service.ts:115`, `runtime/node/assistant.ts:72`). 실행 시 4분 lease를 잡고(`runtime/assistant-service.ts:26`) LiteLLM을 150초 제한으로 호출한다(`runtime/node/assistant.ts:51`). 서버가 다시 시작돼도 남은 작업을 다시 잡는 정리 과정이 없으며, 화면이 열려 있을 때 lease가 지난 작업을 `resume`으로 다시 부를 뿐이다(`app/study-assistant.tsx:132-134`).
- **종료 시 동작**: Next.js는 SIGTERM을 받으면 서버를 닫으면서 남은 `after()` 작업을 기다린다(`node_modules/next/dist/server/lib/start-server.js:389`, `node_modules/next/dist/server/next-server.js:1416-1438`). 그러나 현재 Deployment에는 `terminationGracePeriodSeconds`가 없어 Kubernetes 기본값 30초 뒤 강제 종료된다. 150초짜리 호출은 중간에 끊길 수 있다.
- **결정**: PostgreSQL 작업 표(대기·진행·완료·실패, 재시도 횟수, lease)를 두고 별도 워커가 작업을 처리한다. 워커는 웹과 같은 이미지에서 실행 명령만 다르게 띄운다. 웹 요청은 작업을 접수하자마자 응답하고 AI를 호출하지 않는다. 결과는 등록 초안으로 저장하고 자동 등록하지 않는다. Redis·BullMQ는 쓰지 않는다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계): 워커는 `FOR UPDATE SKIP LOCKED`로 작업을 가져간다. 그러면 워커를 여러 개 띄워도 한 작업을 두 번 잡지 않는다. 사용자별 AI 사용량 제한(OI-01)은 작업을 접수할 때 검사한다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계): 워커 Deployment의 `terminationGracePeriodSeconds`를 LiteLLM 제한 시간 150초보다 넉넉한 180초 이상으로 둔다.
- **근거**: 사용자는 AI 처리를 웹에서 기다리지 않고 큐에서 처리해 화면이 알아서 갱신되기를 원한다(`interview.md:58`). 같은 PostgreSQL을 쓰면 새 서버가 필요 없다.
- **결과**: 실행 이미지에는 Next standalone 출력과 마이그레이션에 필요한 파일·모듈만 복사된다(`Dockerfile:12-18`). Next standalone 출력에는 별도 워커 진입점이 들어가지 않으므로, 워커 진입점과 그 의존성(zod, 도우미 로직 등)을 따로 빌드해 이미지에 넣어야 한다. 워커 진입점은 로드맵 4에서 만들고, 이미지에 넣는 빌드 변경과 그 방법은 운영 배포 SPEC(로드맵 6)에서 정한다. Sites 런타임은 큐 없이 규칙 모드로 남는다(§3.2 규칙 2). 초안에 사진을 담는 방식은 OI-08에서 다시 정한다.

### 3.8 @NAV:DEC-AI-NOTIFY-POLLING — 앱 안 알림과 진행 중일 때만 하는 확인

- **상태**: 결정(`interview.md:32`, `:38-39`, `:60`). 확인 간격과 구현 방식은 아래 권장안이다.
- **현재 방식**: 도우미 패널이 열려 있고 작업이 진행 중일 때만 2,300ms마다 초안을 다시 읽는다(`app/study-assistant.tsx:122-151`). 패널을 닫으면 결과가 나와도 알 수 없다.
- **결정**: 결과는 앱 화면 안에서만 알린다(토스트, 양 도우미 배지). 진행 중인 작업이 있을 때만 몇 초 간격으로 확인한다. 브라우저 알림과 푸시는 하지 않는다. SSE는 후속 후보로 두고, 화면은 그대로 둔 채 확인 방식만 바꿀 수 있게 설계한다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계): 확인 간격의 구체 값과 진행 상태를 읽어 올 API는 이 SPEC에서 정한다. "진행 중 작업 확인 → 완료 시 알림" 로직을 한곳에 모아 나중에 이 부분만 SSE로 바꿀 수 있게 한다. 알림은 지금 화면 사이의 갱신 신호로 쓰는 `window` 사용자 정의 이벤트(`assistant-updated`, `assistant-committed`, `app/study-assistant.tsx:69`, `:183`, `app/notebook.tsx:145`)에 붙인다.
- **근거**: 개인 프로젝트 규모에서는 폴링이 가장 단순하고, 진행 중일 때만 확인하면 부하도 작다.

### 3.9 @NAV:DEC-DEPLOY-ARGOCD-GITOPS — Argo CD GitOps 기반 k3s 배포

- **상태**: 결정(SPEC-DEPLOY-001 사용자 결정 U2·U3·U6·U7). 2026-12-09부터 운영이 이 방식으로 돈다(SPEC-DEPLOY-001 `progress.md` §E.2 M4).
- **결정**: 클러스터에 이미 설치된 Argo CD가 이 저장소 `main`의 `deploy/k3s`(kustomize)를 끌어와 `problem-notebook` 네임스페이스에 동기화한다(`deploy/argocd/application.yaml`). 게시는 GitHub 호스티드 워크플로 `cd.yml`이 한다. `main`에 병합된 커밋의 CI가 성공하면 이미지를 GHCR `ghcr.io/antam2010/problem-notebook`에 `sha-<40자리>` 태그로 올리고, 이미지 반영은 `deploy/k3s/kustomization.yaml`의 이미지 항목(`newTag`·`digest`)을 바꾼 갱신 커밋을 `main`에 남기는 방식이다. 자체 실행기는 두지 않고, GitHub에는 클러스터 자격 증명이 없다.
- **근거**: 저장소가 공개라 자체 실행기를 쓰지 않는다(SPEC-DEPLOY-001 research.md §4.1). 이미 설치된 Argo CD를 쓰면 클러스터 쪽 자격 증명이 GitHub로 나가지 않는다.
- **대체된 결정(기록)**: 이전 결정 `DEC-DEPLOY-SERVER-MINI2`는 "k3s 매니페스트·Ingress·Secret을 server-mini2 저장소에서 kustomize로 관리하고(dongle 방식), 이미지는 GHCR에 올리고 GitHub Actions self-hosted runner로 배포하며, `v*` 태그로 도는 `release.yml`로 출시한다"였다(`interview.md:19`, `:34`, `:46`). 이 결정은 위의 Argo CD GitOps로 대체되었다. 매니페스트는 이 저장소에 두고, 자체 실행기 대신 Argo CD가 끌어오며, `v*` 태그 출시 대신 병합마다 배포한다. `deploy/k3s/deploy.sh`는 은퇴했다.

### 3.10 @NAV:DEC-TEST-STRATEGY — 테스트 전략

- **상태**: 결정(`interview.md:44`, `:57`). 사용자가 테스트 방식을 오케스트레이터에 맡겼고(`interview.md:57`), 정한 내용이 `interview.md:44`에 기록되었다. 방법론과 도입 순서는 아래 권장안이다.
- **결정**: Vitest로 단위·통합 테스트를 하고, 통합 테스트는 테스트용 PostgreSQL 컨테이너에 붙인다. Playwright로 로그인 이후 핵심 흐름 2~3개를 확인한다. GitHub Actions CI는 lint → 타입 검사 → 테스트 → Node 빌드 → Sites 빌드 순서로 돈다. 새 코드 커버리지는 85% 이상이고, 기존 코드는 바꿀 때 테스트를 더한다.
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 1 기반 정리 SPEC 계획 단계): 기존 코드를 바꿀 때는 DDD(분석 → 현재 동작을 고정하는 테스트 → 개선), 완전히 새로운 모듈은 TDD로 진행한다. `quality.yaml`의 `development_mode`는 `ddd`·`tdd` 가운데 하나만 받으므로(`.moai/config/sections/quality.yaml:3-4`), 값을 `ddd`로 둔다. 테스트가 없는 기존 프로젝트에 `/moai project`가 정하는 값과 같다(`.claude/skills/moai/workflows/project/doc-generation.md:270`). 새 모듈만 다루는 SPEC은 run 단계에서 `manager-develop`의 `cycle_type`을 `tdd`로 지정해 위임한다(`.claude/skills/moai/workflows/run.md:37`, `:39`). SPEC마다 `cycle_type`을 따로 지정하는 절차가 실제로 통하는지는 이 SPEC에서 확인한다(추정).
- **적용**(2026-12-01): 기존 코드를 DDD로 다루는 부분은 SPEC-INFRA-001에서 적용했다. `development_mode`는 그 SPEC 계획 단계에 이미 `ddd`였고(`.moai/config/sections/quality.yaml:4`), 운영 코드에 닿는 변경보다 동작 고정 테스트를 먼저 썼다. 새 모듈을 TDD로 위임하는 절차(`cycle_type` 지정)는 새 모듈을 만드는 SPEC-ASSIST-001에서 처음 확인한다(SPEC-INFRA-001 `plan.md` §H.1).
- **권장안** (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계): Playwright는 로그인이 생기는 로드맵 2에서 들인다(Vitest와 CI는 로드맵 1에서 들였다). 첫 흐름은 로그인 → 문제 저장 → 시험 복습이고, 이후 SPEC이 흐름을 더한다(예: 로드맵 4의 도우미 초안 일괄 저장).
- **근거**: 2026-11-30에는 테스트가 0개였다(`interview.md:44`). 2026-12-01 로드맵 1 뒤로는 동작 고정 테스트 6개 파일, 51개가 있다(§8). 인증 교체처럼 넓은 변경을 안전하게 하려면 현재 동작부터 테스트로 고정해야 한다. Playwright가 확인할 "로그인 이후" 흐름은 로드맵 2가 끝나야 생긴다.
- **결과**: 커버리지 목표 85%는 설정과 같다(`quality.yaml:16`). 로드맵 1은 측정값을 정수로 내린 하한(줄 59, 함수 59, 분기 41, 문장 55, `vitest.config.ts:31-36`)만 두고, 새 코드 85% 게이트는 로드맵 2부터 켠다(SPEC-INFRA-001 사용자 결정 U3).

## 4. 인프라 제약

### 환경 변수

이름만 적는다. 값은 `.env`(로컬, git 제외 `.gitignore:31`)와 k3s Secret `problem-notebook`(`deploy/k3s/deployment.yaml:30-90`)에 둔다. 템플릿은 `.env.example`이다.

| 이름 | 쓰는 곳 | 현재 동작 |
|---|---|---|
| `DATABASE_URL` | 앱(`db/postgres/index.ts:9-10`), 마이그레이션(`scripts/migrate-postgres.mjs:5`) | 필수. 앱은 첫 DB 접근 때 오류를 내고, 마이그레이션 스크립트는 시작하자마자 멈춘다 |
| `POSTGRES_PASSWORD` | 로컬 compose의 DB(`compose.yaml:24`) | 로컬 전용 |
| `NOTEBOOK_BIND`, `NOTEBOOK_PORT` | 로컬 compose의 앱 포트(`compose.yaml:13`) | 기본 `127.0.0.1:8080`. 이 개발 PC에서는 8080을 다른 컨테이너가 이미 쓰고 있다(2026-11-30 확인) |
| `LITELLM_BASE_URL`, `LITELLM_MODEL` | 양 도우미(`runtime/node/assistant.ts:26-27`) | 둘 다 있어야 AI 모드다(`runtime/node/assistant.ts:73`) |
| `LITELLM_API_KEY` | 양 도우미(`runtime/node/assistant.ts:29`, `:52`) | 선택. 있으면 `Authorization: Bearer`로 보낸다 |
| `LITELLM_VISION_MODEL` | 사진 판독 모델(`runtime/node/assistant.ts:28`, `:45`) | 선택. 없으면 사진을 모델에 보내지 않는다 |
| `TEST_DATABASE_URL` | 테스트 전용. 테스트 프로세스의 `DATABASE_URL`을 이 값으로 덮고(`test/setup.ts:4`), 테스트 전에 마이그레이션할 대상으로 쓴다(`test/global-setup.ts:41`). `npm run test:db`는 일회용 컨테이너의 주소를 넣고(`scripts/test-db.sh:103`), CI는 잡 환경에 둔다(`.github/workflows/ci.yml:50`) | 없으면 로컬은 경고를 한 번 보이고 DB 테스트만 건너뛰며, `CI=true`면 실패한다. 앱 실행 설정이 아니라서 `.env.example`에는 없다. 지워져도 되는 테스트 전용 DB만 넣는다 |
| `CI` | 테스트 준비(`test/global-setup.ts:43`) | `true`이면 `TEST_DATABASE_URL`이 없을 때 테스트가 실패한다 |

가입 스위치와 SMTP 접속 정보는 결정된 기능이고(`interview.md:31`), 그 변수 이름은 각 SPEC에서 정한다. Origin 허용 목록 변수를 둘지는 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계)에 달려 있다(§3.6).

### 이미지와 컨테이너

| 항목 | 현재 값 | 근거 |
|---|---|---|
| 이미지 | 2단계 빌드, standalone 출력, 크기 387 MB | `Dockerfile:1-21`, `.moai/state/verify/bf7c1846/summary.txt:5` |
| 실행 사용자 | `node`(UID 1000), 비루트 | `Dockerfile:19`, `deploy/k3s/deployment.yaml:19-22` |
| 포트 | 컨테이너 3000, Service 80 → `http` | `Dockerfile:11`, `:20`, `deploy/k3s/service.yaml:11-14` |
| 상태 확인 | `GET /api/healthz`가 `select 1 from notes limit 0`을 실행한다. 인증을 거치지 않는다 | `runtime/node/health.ts:5`, `proxy.ts:8` |
| 확인 주기 | 시작 확인 5초 간격 최대 24회(약 120초), 준비 확인 10초, 생존 확인은 TCP 15초 | `deploy/k3s/deployment.yaml:94-111` |
| 자원 | 앱 요청 100m·128Mi, 한도 1 CPU·512Mi. init 요청 50m·96Mi, 한도 500m·256Mi | `deploy/k3s/deployment.yaml:35-41`, `:112-118` |
| securityContext | `runAsNonRoot`, UID·GID 1000, seccomp `RuntimeDefault`, 권한 상승 금지, capabilities 전부 제거, 서비스 계정 토큰 미장착 | `deploy/k3s/deployment.yaml:18-24`, `:42-45`, `:119-122` |
| 기타 | 복제본 1개, `progressDeadlineSeconds: 300`. `readOnlyRootFilesystem`과 `terminationGracePeriodSeconds`는 설정하지 않았다 | `deploy/k3s/deployment.yaml:8-9` |
| 워커 | 들어 있지 않다. 실행 단계는 standalone 출력, 정적 파일, `public/`, 마이그레이션 SQL과 스크립트, `postgres`·`drizzle-orm` 모듈만 복사한다 | `Dockerfile:12-18` |

목표 구성에서는 웹과 워커 두 Deployment를 둔다(결정, `interview.md:34`). 워커는 같은 이미지에서 실행 명령만 바꿔 띄우므로(결정, `interview.md:18`), Next standalone 출력에 들어가지 않는 워커 진입점과 그 의존성을 이미지에 넣는 빌드 변경이 필요하다. 이 변경은 운영 배포 SPEC(로드맵 6)에서 한다(§3.7). 워커의 `terminationGracePeriodSeconds`를 180초 이상으로 두는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계)이다(§3.7).

### 마이그레이션 실행 방식

- **현재**: init 컨테이너 `migrate`가 `node scripts/migrate-postgres.mjs`를 실행한다(`deploy/k3s/deployment.yaml:32-35`). 스크립트는 `pg_advisory_lock(347611929, 1)`을 잡은 뒤 `drizzle-postgres/`를 적용하므로(`scripts/migrate-postgres.mjs:9-10`), Pod 여러 개가 동시에 떠도 마이그레이션은 하나씩 돈다. compose나 `docker run`으로 띄우면 Dockerfile 시작 명령이 같은 스크립트를 먼저 실행한다(`Dockerfile:21`).
- **운영**: 운영 배포(SPEC-DEPLOY-001)도 init 컨테이너(초기화 컨테이너) 방식을 그대로 쓴다. Argo CD 동기화로 새 Pod가 뜰 때마다 `migrate`가 먼저 돈다.
- **남은 검토**: 워커 Deployment가 생기면 init 컨테이너 방식은 웹·워커 각 Pod가 시작할 때마다 마이그레이션을 확인하게 된다는 점을 그때 함께 따진다.

## 5. 보안 기준

"목표의 출처" 칸이 결정과 권장안을 가른다. 권장안 줄은 모두 출처가 2026-11-30 분석 보고이고, 확정 시점은 칸에 적었다.

| 항목 | 현재 | 목표 | 목표의 출처 |
|---|---|---|---|
| 인증 | 이메일·비밀번호 로그인과 세션 쿠키. 세션 토큰은 SHA-256 값만 DB에 둔다(`runtime/node/auth.ts`, `runtime/node/session.ts`) | 이메일·비밀번호 가입과 로그인 | 결정(`interview.md:31`, `:53`) |
| 비밀번호 저장·세션 | Argon2id 해시(`lib/password.ts:3`, `:25-28`), PostgreSQL 세션 표에 토큰의 SHA-256 값만 저장(`runtime/node/auth.ts:9`, `:13`), `HttpOnly`·`Secure`·`SameSite=Lax` 쿠키(`runtime/node/cookie.ts:6`). 비밀번호 변경 시 전체 폐기는 확인하지 않았다 | Argon2id 해시, PostgreSQL 세션 표, httpOnly·Secure·SameSite 쿠키, 토큰 다이제스트만 저장, 비밀번호 변경 시 전체 폐기(§3.6) | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| 사용자 구분 | 세션에서 찾은 로그인 계정의 `userId`(`runtime/node/auth.ts:24-32`). 노트는 `owner = userId` 조건으로 나뉜다(`runtime/node/notes.ts:27`) | 로그인한 회원의 사용자 ID | 결정(`interview.md:31`) |
| CSRF | 쓰기 요청의 `Content-Type: application/json` 검사뿐이다(`runtime/http.ts:6`). Origin 확인이 없다 | Origin 허용 목록 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| 횟수 제한 | 없음 | 로그인 시도, 메일 발송, AI 사용량(정책은 OI-01) | 결정(`interview.md:24`, `:31`). 로그인 시도를 이메일별로 세는 방식은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| 계정 열거 방지 | 해당 없음 | 일반화된 오류 문구, 없는 이메일에도 더미 검증 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| 보안 헤더 | 없음. `poweredByHeader: false`만 있다(`next.config.ts:5`) | 보안 헤더를 붙인다. nginx와 앱 가운데 어디서 붙일지도 함께 정한다 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계) |
| 응답 캐시 | API 응답은 `private, no-store`(`runtime/http.ts:2`) | 유지 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| 입력 검증 | zod 스키마와 본문 길이 상한(`structure.md` §2) | 유지. 새 API도 같은 방식 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계) |
| AI 출력 | 모델 응답을 zod로 다시 검증하고(`runtime/node/assistant.ts:56-61`, `runtime/assistant-service.ts:30`), 원문을 데이터로 다루라고 지시한다(`runtime/node/assistant.ts:43`). 결과는 초안으로만 저장한다 | 결과는 초안으로만 저장한다. 응답 재검증과 데이터 취급 지시는 유지한다 | 초안 저장은 결정(`interview.md:37`, `:59`). 재검증·지시 유지는 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계) |
| 비밀 값 | `.env*`는 git과 이미지에서 제외된다(`.gitignore:31`, `.dockerignore:14`). Docker 빌드 컨텍스트는 어느 깊이에 있든 `.env*`, `.dev.vars*`, `*.pem`을 뺀다(`.dockerignore:18-20`) | Secret은 관리자가 클러스터에서 만들고 Git과 Argo CD는 다루지 않는다(§3.9) | SPEC-DEPLOY-001 결정. 깊이와 관계없이 빼는 규칙은 SPEC-INFRA-001 결정(REQ-INFRA-013) |
| CI 권한 | 저장소 읽기 권한(`contents: read`)만 쓰고, 비밀값과 레지스트리 로그인은 쓰지 않는다. 테스트용 서비스 DB의 비밀번호는 그 일회용 컨테이너에만 쓰는 값이다(`.github/workflows/ci.yml:22-23`, `:31-38`) | `ci.yml`은 유지. CD 워크플로 `cd.yml`은 잡별로 권한을 준다: 최상위 `permissions: {}`, `decide`는 `contents: read`, 게시 잡 `publish`는 `contents: read`와 `packages: write`, 갱신 잡 `bump`는 `contents: write`. 자격 증명은 `GITHUB_TOKEN`뿐이다(`.github/workflows/cd.yml`) | SPEC-INFRA-001 결정(REQ-INFRA-011), SPEC-DEPLOY-001 REQ-DEPLOY-015 |
| 컨테이너 | 비루트 실행, 권한 제거(§4) | 유지 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계) |
| Sites | ChatGPT 플랫폼이 붙이는 `oai-authenticated-user-*` 헤더를 믿는다(`app/chatgpt-auth.ts:11-25`) | 유지(Sites 전용) | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계), §3.6 |
| 로그 노출 | 도우미 오류는 오류 이름만 남긴다(`runtime/assistant-service.ts:34`, `:100`) | 유지. 요청 본문·쿠키·토큰은 남기지 않는다 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계) |

## 6. 로깅·오류 형식

### 현재

- 앱이 직접 남기는 로그는 `console.error` 두 곳뿐이며 오류 이름만 적는다(`runtime/assistant-service.ts:34`, `:100`). 처리기에서 다시 던진 예외(예: `runtime/node/notes.ts:71`)는 Next.js 기본 처리에 맡겨져 500이 되며, 그 로그도 Next.js 기본 형식으로 남는다(JSON이 아니다, 추정).
- 요청 로그와 요청 ID가 없다.
- API 오류 응답은 `{ "error": "<한국어 안내 문구>" }`와 HTTP 상태 코드다(`runtime/http.ts:15-16`). 기계가 읽을 오류 코드는 없다. 클라이언트는 문구를 그대로 보여 주고 상태 코드로만 분기한다(`app/api-client.ts:13-16`, `app/notebook.tsx:115`).
- `/api/healthz`는 일반 텍스트 `ok` 또는 `unavailable`을 돌려준다(`app/api/healthz/route.ts:8`, `:10`).

### 목표

로그 형식은 `interview.md`에서 다루지 않았다. 아래 세 항목은 모두 권장안이다.

- 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계): 표준 출력으로 한 줄에 JSON 하나씩 남겨 호스트의 Loki·Grafana·Alloy가 수집하게 한다(dongle 방식, 추정). 시각, 수준, 요청 ID, 경로, 메서드, 상태 코드, 처리 시간을 남기고 요청 본문·쿠키·`Authorization`·토큰은 남기지 않는다.
- 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계): 워커도 같은 형식으로 작업 ID, 시도 횟수, 결과를 남긴다.
- 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계): 오류 응답의 `error` 문구는 그대로 두고, 기계가 읽을 코드가 필요하면 칸을 더하는 방식으로 넓힌다. 기존 화면이 문구와 상태 코드만 보므로 하위 호환이 유지된다.

## 7. CI/CD

### 현재

- GitHub Actions 워크플로는 CI `ci.yml`, CD `cd.yml`, 라벨 동기화 `label-sync.yml` 세 개다(`.github/workflows/`). `cd.yml`은 아래 둘째 항목에 적었다. `ci.yml`은 `main` push, pull request, 수동 실행 때 돈다(`:16-20`). `Verify` 잡은 `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:coverage`(PostgreSQL 18 서비스 컨테이너) → `npm run build:node` → `npm run build`를 차례로 실행한다(`:26-80`). `Docker build` 잡은 이미지를 빌드한 뒤, 빌드 컨텍스트에서 뺀 파일이 들어오지 않았고 `next build`에 필요한 파일은 남았는지 검사한다(`:82-110`). `ci.yml`은 이미지를 레지스트리에 올리지 않는다(게시는 `cd.yml`이 한다). 첫 실행(2026-12-01, `baa27a0`)에서 두 잡이 모두 성공했다. `ci.yml`에는 매니페스트·Argo CD 객체·워크플로를 `deploy/ci/check-manifests.sh`로 검사하는 `deploy-check` 잡도 있다.
- CD 워크플로 `cd.yml`(SPEC-DEPLOY-001)은 `main` push의 CI가 성공하면 이미지를 GHCR에 게시하고 `deploy/k3s/kustomization.yaml`의 이미지 항목을 바꾼 갱신 커밋을 `main`에 남긴다. 수동 실행(`workflow_dispatch`, 입력 `commit`)으로 특정 코드 커밋을 고정할 수도 있다.
- 클러스터의 Argo CD가 `main`의 `deploy/k3s`를 자동 동기화한다(selfHeal 켬, prune 끔, retry 3번). 그래서 `main` 병합이 곧 운영 배포다. 동기화 뒤에는 PostSync 확인 Job(`deploy/k3s/smoke-job.yaml`)이 상태 확인 경로를 본다.
- 이전에는 손으로 빌드해 `deploy/k3s/deploy.sh`로 배포했다. 이 손 배포 방식은 Argo CD GitOps로 대체되었고 `deploy.sh`는 은퇴했다. 지금 절차는 README의 "미니서버 k3s 배포" 절에 있다.
- 로컬 git 훅: `.git/hooks/`에 `.git_hooks/`와 같은 파일이 설치되어 있다(`structure.md` §7). pre-commit은 스테이징한 Go 파일이 있을 때 gofmt·go vet을 돌리고(이 저장소에는 Go 파일이 없다), `moai`가 PATH에 있으면 `moai gate`를 돌린다(`.git/hooks/pre-commit:12-71`). 우회 변수는 `SKIP_MOAI_PRECOMMIT=1`이다(`:3`, `:7`). pre-push(`.git/hooks/pre-push`)는 `Makefile`이 있을 때만 `make ci-local`을 돌리는데 `Makefile`이 없어 건너뛴다(`:24-37`). 그다음 `moai`가 PATH에 있으면 푸시할 커밋의 제목을 `moai hook pre-push`로 검사한다(`:53-76`). 훅 주석에 따르면 이 검사는 커밋 규칙 설정의 `enforce_on_push`가 켜져 있을 때만 막는데(`:55-56`), 지금 값은 `false`다(`.moai/config/sections/git-convention.yaml:23`). `moai hook pre-push`는 실행해 보지 않았다. pre-commit의 `moai gate`는 2026-12-01에 실행해 보았다. 이 판(moai-adk 3.1.2)은 `npx eslint .`과 `npm test -- --passWithNoTests`를 실행했고 `tsc`는 실행하지 않았다. 설정에 켜져 있는 ast-grep 단계(`.moai/config/sections/gate.yaml:24-25`의 `ast_grep_gate.enabled: true`)가 돌았는지는 확인하지 못했다. 그래서 타입 검사는 `npm run typecheck`와 CI가 맡고, 게이트의 `eslint .`에는 경고 상한이 걸리지 않는다(SPEC-INFRA-001 `progress.md` §E.2 M4).

### 목표

| 단계 | 시점 | 내용 | 출처 |
|---|---|---|---|
| CI | push(`main`), pull request, 수동 실행 | 2026-12-01에 구현했다(위 "현재"). 타입 검사는 `npx tsc --noEmit` 대신 `npm run typecheck`로 한다. 남은 목표는 새 코드 커버리지가 85% 미만이면 CI를 실패시키는 게이트다 | 결정(`interview.md:23`, `:44`). 85% 게이트는 로드맵 2부터 켠다(SPEC-INFRA-001 사용자 결정 U3). 전제는 비교 기준이 될 git 이력과, 그 기준을 CI에서 가져올 checkout 깊이(`fetch-depth`를 1보다 크게)다 |
| Release | `main` 병합 뒤 CI 성공 | `cd.yml`이 이미지를 GHCR에 게시한다. 태그는 `sha-<40자리 커밋>` 하나이고 `latest`는 쓰지 않는다. 이미 있는 태그는 다시 쓴다 | SPEC-DEPLOY-001 결정(U2, U4) |
| Deploy | 게시 뒤 | 원하는 이미지를 `deploy/k3s/kustomization.yaml`에 기록한 갱신 커밋을 `main`에 남기고, Argo CD가 그 커밋을 동기화한다. PostSync 확인 Job이 동기화 뒤 상태를 본다 | SPEC-DEPLOY-001 결정(U6, U7, U10) |

## 8. 테스트·품질 기준

### 현재 측정값(2026-12-01, 로드맵 1 뒤)

| 항목 | 결과 | 근거 |
|---|---|---|
| 테스트 | 6개 파일, 51개. `npm test`(DB 없음)는 35개 통과·16개 건너뜀, `npm run test:db`(PostgreSQL 18)는 51개 모두 통과 | `package.json:15-17`, SPEC-INFRA-001 `progress.md` §E.2 |
| 커버리지(전체 실행) | 줄 59.82%, 함수 59.43%, 분기 41.07%, 문장 55.06%. 하한은 59·59·41·55이고, CI 첫 실행도 같은 값이었다 | `vitest.config.ts:21-37` |
| 타입 검사 | `npm run typecheck` 종료 코드 0. Sites 빌드 뒤에 맨 `tsc --noEmit`만 돌리면 TS2305 4건이 날 수 있다 | `package.json:14`, `README.md:83` |
| lint | `npm run lint` 종료 코드 0, 오류 0·경고 9(`react-hooks/exhaustive-deps` 5, `@next/next/no-img-element` 4). 경고가 9건을 넘으면 실패한다 | `package.json:13` |
| Node 빌드·Sites 빌드 | 둘 다 성공(CI 순서 로컬 재현과 CI 첫 실행) | SPEC-INFRA-001 `progress.md` §E.2 M4 |
| Docker 이미지 | CI `Docker build` 잡에서 빌드와 빌드 컨텍스트 검사 통과 | `.github/workflows/ci.yml:82-110` |

2026-11-30 기준선은 테스트 0개(테스트 실행기 없음), lint 종료 코드 1·26건(오류 11, 경고 15), Node 빌드 뒤 타입 검사 오류 0, 두 빌드 성공이었다(`.moai/state/verify/bf7c1846/summary.txt`, `lint.log`).

lint 오류 11건(`react-hooks/set-state-in-effect` 7, `@next/next/no-html-link-for-pages` 4)은 화면 동작을 바꾸지 않도록 규칙 이름과 한국어 이유를 적은 `eslint-disable-next-line` 주석으로 처리했다. 브라우저에서 만든 `blob:`·`data:` 주소를 보여 주는 `<img>` 두 곳도 같은 방식이고, 주석은 모두 13곳이다. 쓰지 않는 변수 경고 4건은 import 정리와 `no-unused-vars` 옵션으로 없앴다(`eslint.config.mjs:20-26`). 주석으로 남긴 곳 가운데 7곳의 코드 개선은 로드맵 2의 Playwright 뒤 후속 작업으로 넘겼다(SPEC-INFRA-001 `plan.md` §H.3).

### 목표

- 결정(`interview.md:35`): lint 오류 0(로드맵 1). 2026-12-01에 이뤘고, 경고 상한은 9건으로 정했다(SPEC-INFRA-001 가정 b).
- 결정(`interview.md:44`): Vitest 단위·통합 테스트. 통합 테스트는 테스트용 PostgreSQL 컨테이너에 붙인다. 컨테이너는 dongle의 `compose.test.yaml` 대신, 로컬은 `npm run test:db`가 띄우는 일회용 컨테이너(`scripts/test-db.sh`), CI는 서비스 컨테이너로 정했다(SPEC-INFRA-001 가정 d, 기본값 l).
- 결정(`interview.md:44`): Playwright로 로그인 이후 핵심 흐름 2~3개를 확인한다. 도입 시점과 흐름은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계)이다. 로드맵 2에서 들여 로그인 → 문제 저장 → 시험 복습을 확인하고, 로드맵 4에서 도우미 초안의 일괄 저장을 더한다(§3.10).
- 결정(`interview.md:44`): 새 코드 커버리지 85% 이상, 기존 코드는 바꿀 때 테스트를 더한다. 85% 게이트는 로드맵 2부터 켜고, 지금은 측정값을 내린 하한만 둔다(SPEC-INFRA-001 사용자 결정 U3).
- 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 1 기반 정리 SPEC 계획 단계): 방법론은 기존 코드 DDD, 새 모듈 TDD다(§3.10). 현재 동작을 먼저 고정할 후보는 `parseProblemPaste`(`app/note.ts:40-57`), `validAnswers`(`app/note.ts:25-28`), `previewProposal`(`app/assistant-model.ts:60-81`), revision 409 흐름(`runtime/node/notes.ts:90-115`), 출제 번호 오름차순 검사(`runtime/node/study.ts:84-85`), 일괄 저장 트랜잭션(`runtime/assistant-store.ts:60-101`)이다. 여섯 후보는 2026-12-01에 모두 테스트로 고정했다(`app/note.test.ts`, `app/assistant-model.test.ts`, `runtime/assistant-store.test.ts`, `runtime/node/notes.db.test.ts`, `runtime/node/study.db.test.ts`, `runtime/node/assistant.db.test.ts`).

## 9. DB 마이그레이션

| 작업 | 명령 | 설정·위치 |
|---|---|---|
| PostgreSQL 변경분 생성 | `npm run db:generate:postgres`(`package.json:23`) | `drizzle.postgres.config.ts` → `drizzle-postgres/` |
| PostgreSQL 적용 | `npm run db:migrate`(`package.json:19`) | `scripts/migrate-postgres.mjs` |
| D1 변경분 생성 | `npm run db:generate`(`package.json:18`) | `drizzle.config.ts` → `drizzle/` |
| D1 적용 | Sites 배포 과정에서 플랫폼이 적용 | `structure.md` §4 |

- **잠금**: `pg_advisory_lock(347611929, 1)`은 세션 단위 잠금이라 스크립트가 연결을 닫을 때 풀린다(`scripts/migrate-postgres.mjs:7-13`).
- **두 스키마**: 스키마를 바꾸면 `db/postgres/schema.ts`와 `db/schema.ts`를 함께 고치고 두 명령으로 각각 생성한다. 이력 개수가 다르므로(PostgreSQL 2개, D1 5개) 파일 번호로 짝을 맞추지 않는다.
- **@NAV:DEC-MIGRATION-ADDITIVE — 더하기만 하는 마이그레이션**
  - **상태**: 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계). `interview.md`에는 마이그레이션 정책이 없다.
  - **권장안**: 표·칸·색인은 추가만 한다. 이름 바꾸기와 삭제는 새 칸 추가 → 데이터 이전 → 코드 전환 → 다음 릴리스에서 정리하는 순서로 나눈다.
  - **근거**: 이전 이미지로 되돌려도 DB 스키마는 되돌아가지 않으므로(`README.md:135`), 앞선 이미지가 새 스키마에서도 돌아가야 한다.
- **owner 이전(미결, OI-10)**: 기존 `"owner"` 데이터를 첫 관리자에게 연결하는 방법은 로그인·세션 SPEC(로드맵 2)이 아래 세 가지 가운데 하나로 고른다.
  - **개별 UPDATE는 쓸 수 없다**: 세 외래 키가 모두 `ON UPDATE NO ACTION`이라(`drizzle-postgres/0000_zippy_carnage.sql:54-56`), 부모·자식 표를 UPDATE 문 여러 개로 따로 바꾸면 순서와 관계없이 외래 키 위반이 난다. 2026-11-30 PostgreSQL 17에서 확인했다. `notes`를 먼저 바꾸면 `exam_questions_owner_note_id_notes_owner_id_fk`, `exam_questions`를 먼저 바꾸면 `exam_questions_owner_exam_id_exams_owner_id_fk`, `courses`를 먼저 바꾸면 `exams_owner_course_id_courses_owner_id_fk` 위반이었다(`.moai/reports/plan-audit/PROJECT-review-1.md` D2와 같은 날 일회용 PostgreSQL 17.12 컨테이너 재현, 컨테이너는 확인 뒤 삭제. 재현 SQL과 결과는 `.moai/state/verify/bf7c1846/fk-test.sql`, `fk-test.out`).
  - **(a) 데이터 변경 CTE 한 문장**: 외래 키로 이어진 네 표(`courses`, `exams`, `notes`, `exam_questions`)를 데이터 변경 CTE 하나로 한 문장에서 함께 바꾼다. 위 확인에서 성공한 방식이다. 외래 키가 없는 `glossary`·`assistant_drafts`는 같은 트랜잭션에서 따로 바꿔도 된다. 스키마는 바꾸지 않는다.
  - **(b) 외래 키를 `ON UPDATE CASCADE`로 바꾼 뒤 부모 표를 바꾸기**: 제약을 지우고 다시 만드는 마이그레이션이므로 위 "더하기만 하는 마이그레이션"(권장안)과 맞지 않고, D1 스키마도 같이 바꿀지 정해야 한다. 또 CASCADE로 바꿔도 부모 표를 문장 여러 개로 따로 바꾸면 실패했다. `exam_questions`가 `exams`와 `notes` 두 부모를 같은 `owner` 칸으로 가리켜서, 한쪽 부모의 변경이 연쇄되는 순간 다른 쪽 외래 키가 깨지기 때문이다. 강의에 연결되지 않은 시험(`course_id`가 NULL)은 `courses`에서 연쇄되지 않는다. 같은 재현에서 성공한 것은 `courses`, 강의가 없는 `exams`, `notes`를 한 문장(데이터 변경 CTE)에서 함께 바꾼 경우뿐이었다.
  - **(c) 첫 관리자의 사용자 ID를 `"owner"`로 두기**: 데이터를 옮기지 않는다. 대신 이 ID는 다른 회원에게 줄 수 없고, 로드맵 2에서 정할 회원 ID 형식과 다를 수 있다.

## 10. 검증 기록

2026-11-30 운영 이미지 스모크 확인과 Sites 빌드 확인. 근거 파일은 `.moai/state/verify/bf7c1846/summary.txt`이고, 같은 디렉터리에 `build-node.log`, `build-sites.log`, `lint.log`, `docker-build.log`, `typecheck.log`, `pg-run.log`, 외래 키 재현 기록(`fk-test.sql`, `fk-test.out`), 참조 수 계산 기록(`fanin.mjs`, `fanin.out`)이 있다. 이 디렉터리는 로컬 기록이며 git에 올리지 않는다(첫 커밋 전에 무시 규칙에 추가, `structure.md` §7).

| 확인 항목 | 결과 | 근거 |
|---|---|---|
| 의존성 설치 | Docker 빌드 안의 `npm ci`가 684개 패키지를 설치 | `docker-build.log:31`, `:35` |
| Node 빌드 | `npm run build:node` 성공(Next.js 16.3.4 Turbopack). 라우트 `/`, `/lecture/[id]`, `/api/{assistant,glossary,healthz,notes,study}`와 Proxy(Middleware) | `build-node.log:5`, `:17-28` |
| 타입 검사 | 오류 0 | `summary.txt:2` |
| lint | 종료 코드 1, 26건(§8) | `summary.txt:3` |
| 이미지 | 빌드 성공, 387 MB | `summary.txt:4-5` |
| 마이그레이션 | 일회용 `postgres:17-bookworm`과 이미지로 실행해 표 6개 생성 | `summary.txt:6`, `:17`, `pg-run.log:1` |
| 인증 | `GET /` 인증 없이 401, 인증하면 200. `GET /api/notes` 인증 없이 401 | `summary.txt:8-10` |
| 쓰기와 읽기 | `POST /api/notes` 201, 이어진 `GET`이 만든 노트를 돌려줌 | `summary.txt:11-12`, `:16` |
| 다른 API | `/api/study`, `/api/glossary`, `/api/assistant` 모두 200 | `summary.txt:13-15` |
| 상태 확인 | `/api/healthz` 응답 확인 | `summary.txt:7` |
| Sites 빌드 | `npm run build` 종료 코드 0(6초). `.sites-runtime/`이 없어 portable 프로필로 돌았고, 로그에 vinext 빌드가 찍혔다(`build-sites.log:2-6`). 출력은 `dist/standalone/`이다(`build-sites.log:31`) | `summary.txt:19`, `build-sites.log` |
| Sites 런타임 교체 | 빌드 결과 `dist/`에서 ChatGPT 인증 머리글 문자열(`oai-authenticated-user`, `app/chatgpt-auth.ts`)이 든 파일 2개, D1 바인딩 모듈 `cloudflare:workers`(`db/index.ts:1`, `runtime/sites/assistant.ts:1`)를 가져오는 파일 4개, Node 인증의 `NOTEBOOK_PASSWORD`(`runtime/node/auth.ts:5-6`)가 든 파일 0개. Sites 쪽 런타임 모듈이 묶이고 Node 쪽 인증은 빠졌으므로, `runtime/selected/` 교체가 동작한 것으로 본다(§2). 파일 수에는 `dist/server/`와 `dist/standalone/`에 같은 조각이 두 번 들어 있다 | 2026-11-30 `grep -rl`로 `dist/` 확인. `dist/`는 git 제외(`.gitignore:13`) |

portable 프로필은 `.sites-runtime/execution-profile.json`이 없을 때 고르는 값이고, 깨끗한 클론과 원격 빌드도 같은 값을 쓴다(`scripts/execution-profile.mjs:8-9`). 이 프로필에서 `npm run build`는 vinext CLI를 부른다(`scripts/run-framework.mjs:18-23`). 그래서 로드맵 1의 CI도 같은 경로로 Sites 빌드를 돌린다. 2026-12-01 GitHub Actions 첫 실행에서 성공했다.

이번에 확인하지 않은 것: LiteLLM을 연결한 AI 모드, 사진 판독, 도우미 일괄 저장, 브라우저 화면 동작, `docker compose` 기동(스모크는 `docker run`으로 했다), k3s 배포(`deploy.sh`), D1 마이그레이션, `moai gate` 결과.

### 2026-12-01 로드맵 1(SPEC-INFRA-001) 검증 기록

근거 파일은 `.moai/state/verify/d05795c5/`(run 단계)와 `.moai/state/verify/70e428c1/`(sync 단계)에 있고, 이 PC에만 있는 로컬 기록이다(git 제외). 판정과 명령은 SPEC-INFRA-001 `progress.md` §E.2와 §E.4에 있다. 위 "확인하지 않은 것" 가운데 도우미 일괄 저장, compose `db` 서비스 기동, `moai gate` 결과는 이때 확인했다. 앱 서비스까지 띄우는 compose 전체 기동은 아직 확인하지 않았다.

| 확인 항목 | 결과 |
|---|---|
| lint | `npm run lint` 종료 코드 0, 오류 0·경고 9 |
| 타입 검사 | 생성 타입이 없는 트리와 Sites 빌드 뒤 모두 `npm run typecheck` 종료 코드 0 |
| 테스트 | PostgreSQL 18과 함께 51개 통과, 커버리지 하한 통과 |
| 도우미 일괄 저장 | PostgreSQL 18에서 정상 commit이 200과 receipt를 돌려주고 행을 만든다. 출제 번호 999가 이미 있는 시험에 commit하면 409이고 새 행이 생기지 않는다. 저장 형태 문제 하나를 따로 기록했다(`codemaps/data-flow.md` §6) |
| CI 순서 로컬 재현 | `npm ci`부터 Sites 빌드 뒤 타입 검사까지 일곱 단계 모두 종료 코드 0 |
| Docker | 이미지 빌드 성공. 빌드 단계 이미지에 도구·문서·테스트 산출물이 없고, `next build`에 필요한 파일은 남았다 |
| compose PostgreSQL 18 | 새 볼륨에서 `db`가 healthy가 되고 `server_version`이 18.7이다. 17 볼륨을 18로 옮기는 README 절차를 검증용 볼륨으로 확인했다 |
| `moai gate` | `npx eslint .`과 `npm test -- --passWithNoTests`를 실행하고 `tsc`는 실행하지 않았다. 종료 코드 0. ast-grep 단계가 돌았는지는 확인하지 못했다(§7) |
| GitHub Actions | 첫 push(`baa27a0`)의 CI가 성공했다. 테스트 51개가 통과했고 커버리지가 로컬과 같다 |

## 11. AI 에이전트 작업 규칙

"출처" 칸이 결정·현재 코드·설정에서 온 규칙과 권장안을 가른다. 권장안 규칙은 확정 시점에 사용자 확인을 거쳐 확정한다.

| # | 규칙 | 출처 |
|---|---|---|
| 1 | 서버 기능이나 DB 스키마를 바꾸면 두 런타임에 모두 반영한다. `runtime/node/<name>.ts`와 `runtime/sites/<name>.ts`를 같은 내보내기로 맞추고 `runtime/selected/<name>.ts`를 둔다. 스키마는 `db/postgres/schema.ts`와 `db/schema.ts`를 함께 고친다. Sites에서 제공하지 않는 기능은 Sites 쪽에 같은 이름의 대체 동작을 둔다 | 결정(`interview.md:20-21`). 파일 배치는 현재 코드 구조(`structure.md` §3) |
| 2 | 새 런타임 모듈 이름은 영문 소문자로만 짓는다 | 현재 코드 제약(`vite.config.ts:49`) |
| 3 | 입력 제한값은 `app/note.ts`와 `app/*-model.ts`에 한 번만 정의하고 화면과 서버가 같이 쓴다 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계), §3.2 |
| 4 | 모든 쿼리에 `owner` 조건을 건다. 새 데이터 표는 `(owner, id)` 복합 키로 만든다 | `owner` 조건은 결정(`interview.md:31`). 복합 키는 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계), §3.3 |
| 5 | 사용자가 편집하는 데이터는 revision 규칙을 따른다 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계), §3.4 |
| 6 | `.env`로 시작하는 파일은 커밋하지 않는다. 문서·로그·커밋 메시지에는 환경 변수 이름만 적고 값은 적지 않는다 | 현재 설정(`.gitignore:31`)과 MoAI 보안 규칙 |
| 7 | 스테이징은 경로를 지정해서 한다. `git add -A`, `git add .`, `git commit -a`를 쓰지 않는다. 커밋 직전에 현재 브랜치를 다시 확인하고, 첫 커밋 뒤부터는 HEAD도 함께 확인한다. 첫 커밋은 2026-12-01에 `structure.md` §7의 절차대로 만들었다 | MoAI 규칙(`.claude/rules/moai/core/agent-common-protocol.md`) |
| 8 | 마이그레이션은 더하기만 한다 | 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계), §9 |
| 9 | AI 결과는 초안으로만 저장하고 자동으로 노트에 넣지 않는다. 큐 도입 뒤에는 웹 요청 경로에서 LiteLLM을 직접 호출하지 않는다 | 결정(`interview.md:18`, `:37`, `:59`) |
| 10 | 기존 코드를 바꾸기 전에 현재 동작을 고정하는 테스트를 먼저 쓴다 | 확정(2026-11-30 SPEC-INFRA-001 계획 승인, 같은 SPEC의 `spec.md` §4 제약 2에서 적용), §3.10 |
| 11 | Sites 전용 코드를 쓰지 않는 코드로 보고 지우지 않는다. UI 키트도 지우지 않는다 | Sites 코드는 결정(`interview.md:40`, §3.2). UI 키트는 확정(2026-11-30 SPEC-INFRA-001 가정 a), §1 |
| 12 | 커밋 메시지와 코드 주석은 한국어로 쓴다 | 현재 설정(`.moai/config/sections/language.yaml`의 `git_commit_messages: ko`, `code_comments: ko`) |
