# 코드맵: 모듈 목록

> 상태: **현황 분석 기준** (2026-11-30). 줄 수는 `wc -l` 결과이고, "가져오는 곳"은 import 검색 결과다. 줄 수와 가져오는 곳은 운영 파일 기준이며, 2026-12-01(로드맵 1)에 생긴 테스트·CI 파일은 §7에 따로 적었다.
>
> 함께 보는 문서: `overview.md`, `dependencies.md`, `entry-points.md`, `data-flow.md`, `../structure.md`.

## 1. 화면: `app/*.tsx`, `features/problems/`

페이지 파일 세 개(`app/layout.tsx`, `app/page.tsx`, `app/lecture/[id]/page.tsx`)는 서버 구성 요소이고, 나머지 화면 파일 11개는 `"use client"` 구성 요소다. 화면은 서버와 `app/api-client.ts`의 `apiRequest()`로만 통신한다.

| 파일 | 줄 수 | 책임 | 주요 내보내기 |
|---|---|---|---|
| `app/layout.tsx` | 15 | 문서 틀, 메타데이터, `GlossaryProvider`와 `StudyAssistant` 배치 | `RootLayout`, `metadata` |
| `app/page.tsx` | 5 | `/` 페이지 | `Home` |
| `app/notebook.tsx` | 459 | 메인 화면. 네 화면 전환(`#notes`·`#exams`·`#courses`·`#glossary`), 문제 목록·편집·삭제, 시험·강의 데이터 불러오기 | `Notebook` |
| `app/study-panels.tsx` | 300 | 시험 기록과 강의 목록, 시험 편집(출제 문제 연결·순서), 복습 시작 | `StudyPanels` |
| `app/exam-review.tsx` | 56 | 시험 복습 대화상자. 상태는 화면 안에만 있다 | `ExamReview` |
| `app/lecture/[id]/page.tsx` | 6 | `/lecture/[id]` 페이지 | `LecturePage` |
| `app/lecture-editor.tsx` | 302 | 강의 노트 읽기·편집, 목차, `sessionStorage` 임시 저장 | `LectureEditor` |
| `app/lecture-drawing.tsx` | 83 | 손그림 블록 그리기와 보기 | `Drawing` |
| `app/glossary.tsx` | 251 | 용어사전 화면, 용어 툴팁, 본문 속 용어 연결 | `GlossaryProvider`, `LinkedTerms`, `GlossaryPanel` |
| `app/input-tools.tsx` | 221 | 붙여넣기·사진·다듬기 입력 도구. 사진 글자 추출은 "API 연결 전" 안내만 있다(`app/input-tools.tsx:157`) | `InputTools` |
| `app/study-assistant.tsx` | 414 | 양 도우미 대화상자, 초안 편집, 사진 축소, 진행 중 폴링, 이어서 작업 버튼 | `StudyAssistant`, `AssistantResume` |
| `app/api-client.ts` | 18 | `/api/*` 호출과 오류 변환 | `apiRequest`, `RequestError` |
| `features/problems/problem-list.tsx` | 91 | 문제 목록, 필터, 빈 상태와 로그인 안내 | `ProblemList`, `problemFilters` |
| `features/problems/problem-card.tsx` | 87 | 문제 카드, 답 보기, 기존 풀이, 출제 이력 | `ProblemCard` |
| `features/problems/problem-editor.tsx` | 102 | 문제 입력, 빈칸별 답 입력, 붙여넣기 분리 | `ProblemEditor` |

스타일은 `app/globals.css`(484줄)와 `app/study-assistant.css`(179줄)다. Tailwind는 쓰지 않는다.

## 2. 입력 모델: 화면과 서버가 함께 쓰는 모듈

| 파일 | 줄 수 | 내용 | 가져오는 곳 |
|---|---|---|---|
| `app/note.ts` | 57 | 문제 필드 스키마, 빈칸 수, 답 개수 검사, 제목 만들기, 붙여넣기 분리 | 화면 7개, `app/assistant-model.ts`, `runtime/notes-validation.ts`, `runtime/node/notes.ts`, `runtime/sites/notes.ts` |
| `app/study-model.ts` | 34 | UUID·revision 스키마, 강의·시험 필드, 날짜 검사 | 화면 7개, `app/assistant-model.ts`, 서버 모듈 5개 |
| `app/lecture-model.ts` | 31 | 강의 블록 스키마와 제한값(`documentBytes` 650,000) | `app/lecture-editor.tsx`, `app/lecture-drawing.tsx`, `runtime/study-validation.ts`, `runtime/node/study.ts`, `runtime/sites/study.ts` |
| `app/glossary-model.ts` | 13 | 용어 필드, 정규화 키 `termKey` | `app/glossary.tsx`, `runtime/glossary-validation.ts`, 두 런타임의 `glossary.ts` |
| `app/assistant-model.ts` | 81 | 초안·작업 타입, `draftAction` 스키마, `readProposal`, `problemKey`, 규칙 기반 `previewProposal` | `app/study-assistant.tsx`, `runtime/assistant-service.ts`, `runtime/assistant-store.ts`, 두 런타임의 `assistant.ts` |
| `app/chatgpt-auth.ts` | 90 | (Sites 전용) ChatGPT 인증 헤더 읽기, 로그인·로그아웃 경로 | `runtime/sites/` 4개 파일 |

## 3. 진입: 미들웨어와 API 라우트

| 파일 | 줄 수 | 내용 |
|---|---|---|
| `proxy.ts` | 8 | 모든 요청에 `protect()`를 적용한다. 정적 파일, 파비콘, `/api/healthz`는 제외한다(`proxy.ts:8`) |
| `app/api/notes/route.ts` | 7 | `GET`·`POST`·`PATCH`·`DELETE`를 `@notebook-runtime/notes`에서 다시 내보낸다 |
| `app/api/study/route.ts` | 7 | 같은 방식, `@notebook-runtime/study` |
| `app/api/glossary/route.ts` | 7 | 같은 방식, `@notebook-runtime/glossary` |
| `app/api/assistant/route.ts` | 5 | `GET`·`POST`, `@notebook-runtime/assistant` |
| `app/api/healthz/route.ts` | 12 | `checkDatabase()` 결과로 200 또는 503 |

## 4. 서버 런타임: `runtime/`

### 공통 모듈(267줄)

| 파일 | 줄 수 | 내용 |
|---|---|---|
| `runtime/http.ts` | 16 | `respond()`(`private, no-store`), `readBody()`(JSON 형식과 길이 확인), `unauthorized()` 401, `conflict()` 409 |
| `runtime/notes-validation.ts` | 9 | 문제 생성·수정·삭제 스키마 |
| `runtime/study-validation.ts` | 11 | 강의·시험 쓰기의 판별 유니언 스키마 |
| `runtime/glossary-validation.ts` | 7 | 용어 생성·수정·삭제 스키마 |
| `runtime/assistant-service.ts` | 120 | `assistantHandlers()`: 도우미 GET·POST, 작업 실행 `run()`, lease, 실패 기록 |
| `runtime/assistant-store.ts` | 104 | `assistantStore()`: 초안 조회·목록·저장(revision 조건), 일괄 저장(한 묶음 SQL) |

### `runtime/node/`(444줄): Node.js와 PostgreSQL

| 파일 | 줄 수 | 내용 |
|---|---|---|
| `auth.ts` | 17 | `validCredentials()`(Basic 비교), `getNotebookUser()`(항상 `{ userId: "owner" }`) |
| `protection.ts` | 16 | `protect()`: 인증 실패 시 `WWW-Authenticate`와 함께 401 |
| `notes.ts` | 115 | 문제 CRUD, 시험 연결 생성(트랜잭션과 `FOR UPDATE`) |
| `study.ts` | 148 | 강의·시험 조회(읽기 전용 `repeatable read` 트랜잭션), 시험 출제 순서 저장 |
| `glossary.ts` | 68 | 용어 CRUD, 중복 용어 409 |
| `assistant.ts` | 74 | PostgreSQL 저장소 연결, LiteLLM 생성기, `after()` 예약, 모드 판정 |
| `health.ts` | 6 | `select 1 from notes limit 0` |

### `runtime/sites/`(378줄): ChatGPT Sites와 D1

| 파일 | 줄 수 | Node 쪽과 다른 점 |
|---|---|---|
| `notes.ts` | 112 | 트랜잭션 대신 D1 `batch`를 쓰고, 제약 위반은 오류 문구로 판별한다(`runtime/sites/notes.ts:45-68`) |
| `study.ts` | 166 | 같은 방식으로 `batch`를 쓴다 |
| `glossary.ts` | 69 | 인증은 `getChatGPTUser()`를 쓴다. 같은 용어 중복은 PostgreSQL 오류 코드(Node는 `hasPgCode(error, "23505", "glossary_word_per_owner")`, `runtime/node/glossary.ts:52`) 대신 D1 오류 문구 `UNIQUE constraint failed: glossary.owner, glossary.normalized`로 판별한다(`runtime/sites/glossary.ts:52-53`) |
| `assistant.ts` | 20 | 규칙 기반 생성기만 쓰고, 예약 없이 요청 안에서 바로 실행한다 |
| `health.ts` | 6 | D1에 같은 조회 |
| `protection.ts` | 5 | 요청을 그대로 통과시킨다 |

`runtime/sites/`에는 `auth.ts`가 없다. 인증은 `app/chatgpt-auth.ts`가 맡는다.

### `runtime/selected/`(6개, 각 1줄)

`assistant`, `glossary`, `health`, `notes`, `protection`, `study`. 모두 `export * from "../node/<name>"`이고, Sites 빌드에서는 `vite.config.ts`의 플러그인이 내용을 바꾼다.

## 5. 데이터: `db/`

| 파일 | 줄 수 | 내용 |
|---|---|---|
| `db/postgres/index.ts` | 24 | `getConnection()`(`DATABASE_URL`, 연결 최대 5개), `getDb()`(Drizzle), `hasPgCode()`(PostgreSQL 오류 코드 판별) |
| `db/postgres/schema.ts` | 81 | PostgreSQL 표 6개 |
| `db/index.ts` | 13 | (Sites 전용) D1 바인딩 `env.DB`로 Drizzle 연결 |
| `db/schema.ts` | 81 | (Sites 전용) D1 표 6개 |
| `drizzle-postgres/` | SQL 2개 | `0000_zippy_carnage.sql`, `0001_assistant_drafts.sql` |
| `drizzle/` | SQL 5개 | (Sites 전용) `0000`~`0004` |

## 6. Sites 지원과 화면에서 쓰지 않는 영역

| 위치 | 줄 수 | 내용 | 쓰는 곳 |
|---|---|---|---|
| `worker/index.ts` | 30 | Cloudflare Worker `fetch` 진입점. vinext 처리기에 커넥터 바인딩을 연결한다. AI 작업 워커가 아니다 | Sites 빌드(`vite.config.ts:20`) |
| `lib/connector-context.ts`, `connector-contract.mts`, `connector-errors.mts`, `connectors.ts`, `connector-preview.d.ts` | 298 | Sites 커넥터 호출 계약과 요청별 문맥 | `worker/index.ts`, `components/connector-error.tsx` |
| `lib/utils.ts` | 6 | `cn()`(clsx + tailwind-merge) | UI 키트만 |
| `components/ui/` | 61개, 7,334 | shadcn UI 키트 | 화면에서 쓰지 않는다 |
| `components/connector-error.tsx` | 36 | 커넥터 오류 표시 | 가져오는 곳이 없다 |
| `hooks/use-mobile.ts` | 19 | 화면 폭 훅 | `components/ui/sidebar.tsx`만 |
| `vendor/` | CSS 1개 | shadcn Tailwind CSS 원본과 라이선스 | 가져오는 곳 없음(원본 보관). `node_modules`·`.next`·`dist`를 뺀 저장소에서 파일 이름을 검색하면 감사 보고서 말고는 나오지 않는다(2026-11-30) |
| `examples/d1/` | 2개 | Sites 스타터 예제 | 없음(`tsconfig.json:46`에서 제외) |

## 7. 스크립트와 설정

| 파일 | 내용 |
|---|---|
| `scripts/migrate-postgres.mjs` | PostgreSQL 마이그레이션. advisory lock을 잡고 `drizzle-postgres/`를 적용한다. 운영 이미지에 들어가는 유일한 스크립트다(`Dockerfile:16`) |
| `scripts/test-db.sh` | `npm run test:db`의 실행기. 일회용 `postgres:18-bookworm` 컨테이너를 `127.0.0.1`의 빈 포트에 띄워 그 주소를 `TEST_DATABASE_URL`로 넘기고 Vitest를 실행한다. 어떤 경로로 끝나든 컨테이너를 지운다(`scripts/test-db.sh:23-31`) |
| `scripts/run-framework.mjs` | (Sites 전용) `npm run dev`·`build`의 실행기. 일반 환경은 vinext CLI, 관리형 Linux 환경은 Vite CLI나 `build-verified.sh`를 부른다(`scripts/run-framework.mjs:9-22`) |
| `scripts/execution-profile.mjs`, `tool-environment.mjs`, `sites-env.mjs`, `sites-env.sh` | (Sites 전용) 실행 환경 판정, Wrangler·Miniflare 로그와 레지스트리 경로 기본값(`scripts/tool-environment.mjs:5-19`) |
| `scripts/install-ci.mjs`, `install-ci.sh`, `npm-install.mjs`, `pnpm-install.mjs`, `install-pnpm.sh`, `build-verified.sh` | (Sites 전용) 관리형 환경의 설치·빌드 |
| `scripts/vite/sites-vite-plugin.ts` | (Sites 전용) 로컬 미리보기의 ChatGPT 로그인 흉내(`scripts/vite/sites-vite-plugin.ts:32`, `:105-118`) |
| `scripts/vite/connector-preview-plugin.mjs`, `scripts/connector-preview/*` | (Sites 전용) 커넥터 미리보기 |
| `vite.config.ts` | (Sites 전용) vinext·Cloudflare 플러그인, 런타임 교체 플러그인 |
| `next.config.ts` | standalone 출력, `X-Powered-By` 끄기 |
| `tsconfig.json` | `@notebook-runtime/*`, `@/*` 별칭 |
| `eslint.config.mjs` | Next.js 규칙. 무시 목록에 테스트 산출물과 `.claude/`·`.moai/`를 넣고, `no-unused-vars`는 나머지 형제 속성과 `_`로 시작하는 인자를 무시한다(`eslint.config.mjs:8-26`). UI 키트 파일에는 일부 규칙을 끈다 |
| `drizzle.postgres.config.ts`, `drizzle.config.ts` | 마이그레이션 생성 설정(PostgreSQL, D1) |
| `Dockerfile`, `compose.yaml`, `deploy/k3s/*` | 이미지, 로컬 실행, 현재 k3s 배포(`../structure.md` §5) |
| `vitest.config.ts` | 테스트 설정. Sites 빌드 설정을 불러오지 않고 Node 환경에서 `{app,runtime,db}/**/*.test.ts`만 실행한다. 커버리지 범위와 하한(줄 59, 함수 59, 분기 41, 문장 55)도 여기 있다(`vitest.config.ts:16-38`) |
| `test/setup.ts`, `test/global-setup.ts`, `test/db.ts` | 테스트 공통 준비. 테스트 프로세스의 `DATABASE_URL`을 `TEST_DATABASE_URL`로 덮고, 테스트 전에 마이그레이션을 한 번 적용하며, DB 테스트마다 새 owner를 만들고 파일이 끝나면 연결 풀을 닫는다 |
| `app/*.test.ts`, `runtime/*.test.ts`, `runtime/node/*.db.test.ts` | 지금 동작을 고정하는 테스트 6개 파일, 51개. `*.db.test.ts` 3개는 PostgreSQL 18이 있어야 돈다 |
| `.github/workflows/ci.yml` | CI. 검증 잡과 Docker 이미지 빌드 잡(`entry-points.md` §6) |
