# 코드맵: 진입점

> 상태: **현황 분석 기준** (2026-11-30). 페이지와 API 목록은 2026-11-30 `npm run build:node` 출력(`.moai/state/verify/bf7c1846/build-node.log:17-28`)과 코드로 확인했다. npm 스크립트와 CI 워크플로는 2026-12-01(로드맵 1) 기준이다.
>
> 함께 보는 문서: `overview.md`, `modules.md`, `dependencies.md`, `data-flow.md`, `../structure.md` §2.

## 1. 페이지

| 경로 | 파일 | 빌드 결과 | 내용 |
|---|---|---|---|
| `/` | `app/page.tsx` → `app/notebook.tsx` | 정적(○) | 메인 화면. 해시 `#notes`·`#exams`·`#courses`·`#glossary`로 화면을 바꾼다(`app/notebook.tsx:18-23`) |
| `/lecture/[id]` | `app/lecture/[id]/page.tsx` → `app/lecture-editor.tsx` | 동적(ƒ) | 강의 노트. `id`가 `new`이면 새 노트, 해시 `#edit`이면 편집 모드로 연다(`app/lecture-editor.tsx:62`, `:99`) |
| `/_not-found` | Next.js 기본 | 정적(○) | 없는 경로 |

`/`는 정적 페이지지만 `proxy.ts`가 먼저 인증을 확인하므로 로그인 없이는 401이다(`.moai/state/verify/bf7c1846/summary.txt:8`).

## 2. API

본문은 모두 `Content-Type: application/json`이다. 응답의 오류는 `{ "error": "<안내 문구>" }` 형식이다(`runtime/http.ts:15-16`).

### `/api/notes`

| 메서드 | 요청 | 성공 응답 |
|---|---|---|
| GET | 없음 | `{ notes }`, 최근 수정순(`runtime/node/notes.ts:23-29`) |
| POST | `{ id, problem, answer, blankAnswers, examId? }` | 201 `{ note }`. `examId`가 있으면 그 시험의 다음 출제 번호로 연결한다(`runtime/node/notes.ts:46-63`) |
| PATCH | `{ id, revision, problem, answer, blankAnswers }` | `{ note }` |
| DELETE | `{ id, revision }` | `{ id }` |

### `/api/study`

| 메서드 | 요청 | 성공 응답 |
|---|---|---|
| GET | 없음 | `{ courses, exams }`. 시험마다 `noteIds`와 `questionNumbers`가 출제 순서로 붙는다(`runtime/node/study.ts:31-47`) |
| GET | `?lecture=<uuid>` | `{ record }`. 강의 하나와 블록 본문(`runtime/node/study.ts:22-30`) |
| POST | `{ entity: "course", id, title, description, blocks? }` 또는 `{ entity: "exam", id, title, date, courseId, noteIds, questionNumbers }` | 201 `{ record }` |
| PATCH | POST와 같은 형식에 `revision`을 더한다 | `{ record }` |
| DELETE | `{ entity, id, revision }` | `{ id }`. 시험이 연결된 강의는 409(`runtime/node/study.ts:143-145`) |

POST는 `revision`이 없어야 하고 PATCH는 있어야 한다. 어긋나면 400이다(`runtime/node/study.ts:54`).

### `/api/glossary`

| 메서드 | 요청 | 성공 응답 |
|---|---|---|
| GET | 없음 | `{ terms }`, 정규화 키 순(`runtime/node/glossary.ts:13-19`) |
| POST | `{ id, word, definition }` | 201 `{ term }`. 같은 용어가 있으면 409 |
| PATCH | `{ id, revision, word, definition }` | `{ term }` |
| DELETE | `{ id, revision }` | `{ id }` |

### `/api/assistant`

| 메서드 | 요청 | 성공 응답 |
|---|---|---|
| GET | 없음 | `{ drafts, ai, vision }`. 초안 요약 최대 50개와 AI·사진 모드 여부(`runtime/assistant-service.ts:45`, `runtime/assistant-store.ts:37`) |
| GET | `?id=<uuid>` | `{ draft }` |
| POST | `{ action: "save", id, revision, source, image, proposal }` | `{ draft }`. 초안만 저장 |
| POST | `{ action: "send", ..., command }` | `{ draft }`. 명령을 대화에 더하고 작업을 접수한다 |
| POST | `{ action: "commit", id, revision, source, image, proposal }` | `{ draft }`. 고른 항목을 강의·문제·시험에 한 번에 저장한다 |
| POST | `{ action: "resume", id }` | `{ draft }`. 실패한 작업을 다시 대기로 돌리고, lease가 지난 작업을 다시 실행한다(`runtime/assistant-service.ts:61-72`) |

요청 형식은 `app/assistant-model.ts:21-26`의 `draftAction`이 정한다.

### `/api/healthz`

| 메서드 | 응답 |
|---|---|
| GET | 200 `ok` 또는 503 `unavailable`, 일반 텍스트(`app/api/healthz/route.ts:5-12`). 인증을 거치지 않는다 |

## 3. 미들웨어

`proxy.ts`의 `proxy()`가 모든 요청에 `protect()`를 적용한다(`proxy.ts:4-6`). 제외 경로는 `_next/static`, `_next/image`, `favicon.ico`, `favicon.svg`, `api/healthz`다(`proxy.ts:8`). Node 런타임의 `protect()`는 Basic 인증이 맞으면 통과시키고, 아니면 `WWW-Authenticate` 머리글과 함께 401을 돌려준다(`runtime/node/protection.ts:4-15`). Sites 런타임은 그대로 통과시킨다.

## 4. Sites Worker

`worker/index.ts`의 `fetch()`가 Cloudflare Worker 진입점이다. 요청마다 커넥터 바인딩을 연결한 뒤 vinext의 `fetch-handler`로 넘긴다(`worker/index.ts:5-30`). 개발 모드에서만 미리보기용 커넥터를 흉내 낸다(`worker/index.ts:10-25`). 이 파일은 Sites 빌드의 `main`이다(`vite.config.ts:20`).

## 5. npm 스크립트

`package.json:9-23`에 정의되어 있다.

| 스크립트 | 실행 내용 | 런타임 |
|---|---|---|
| `dev` | `node scripts/run-framework.mjs dev` → vinext 개발 서버(5173 포트) | Sites |
| `build` | `node scripts/run-framework.mjs build` → vinext 빌드 | Sites |
| `start` | `wrangler dev --config dist/server/wrangler.json --local` | Sites |
| `install:ci` | `node scripts/install-ci.mjs` | Sites |
| `dev:node` | `next dev` | Node |
| `build:node` | `next build` | Node |
| `start:node` | `next start` | Node |
| `db:migrate` | `node scripts/migrate-postgres.mjs` | Node |
| `db:generate:postgres` | `drizzle-kit generate --config drizzle.postgres.config.ts` | Node |
| `db:generate` | `drizzle-kit generate`(D1 설정) | Sites |
| `lint` | `eslint . --ignore-pattern dist --ignore-pattern .next --max-warnings 9` → 경고가 9건을 넘으면 실패 | 공통 |
| `typecheck` | `next typegen && tsc --noEmit` → Next 경로 타입을 다시 만든 뒤 타입 검사. Sites 빌드 뒤에도 그대로 쓴다 | 공통 |
| `test` | `vitest run` → DB 없이 실행. `TEST_DATABASE_URL`이 없으면 DB 테스트는 경고 뒤 건너뛴다 | Node |
| `test:coverage` | `vitest run --coverage` → 커버리지 하한까지 검사. CI가 쓴다 | Node |
| `test:db` | `bash scripts/test-db.sh` → 일회용 PostgreSQL 18 컨테이너로 DB 테스트까지 실행. 받은 인자는 Vitest에 넘긴다 | Node |

테스트 실행 방법은 저장소 루트 `README.md`의 "테스트" 절에 있다.

## 6. 컨테이너와 배포 명령

| 위치 | 명령 | 근거 |
|---|---|---|
| Dockerfile 기본 명령 | `node scripts/migrate-postgres.mjs && exec node server.js` | `Dockerfile:21` |
| `compose.yaml` | 명령을 바꾸지 않아 Dockerfile 기본 명령을 쓴다 | `compose.yaml:2-17` |
| k3s init 컨테이너 | `node scripts/migrate-postgres.mjs` | `deploy/k3s/deployment.yaml:28` |
| k3s 앱 컨테이너 | `node server.js` | `deploy/k3s/deployment.yaml:49` |
| 배포 스크립트(은퇴) | `deploy/k3s/deploy.sh`는 은퇴했다. 지금은 Argo CD가 `deploy/k3s`를 동기화한다(Argo CD 객체 `deploy/argocd`, 검사 `deploy/ci`) | SPEC-DEPLOY-001 |
| GitHub Actions `ci.yml` | `Verify` 잡: `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:coverage` → `npm run build:node` → `npm run build`. `Docker build` 잡: 이미지 빌드와 빌드 컨텍스트 검사(레지스트리 업로드 없음) | `.github/workflows/ci.yml:26-110` |

## 7. 화면 안의 이벤트

화면 구성 요소끼리는 `window` 사용자 정의 이벤트로 갱신을 알린다.

| 이벤트 | 보내는 곳 | 받는 곳 | 뜻 |
|---|---|---|---|
| `assistant-open` | `app/study-assistant.tsx:30` | `app/study-assistant.tsx:118` | 이어서 작업 버튼이 초안을 연다 |
| `assistant-updated` | `app/study-assistant.tsx:69` | `app/study-assistant.tsx:25` | 초안이 바뀌어 이어서 작업 버튼을 새로 고친다 |
| `assistant-committed` | `app/study-assistant.tsx:183` | `app/notebook.tsx:145` | 일괄 저장 뒤 문제·시험 목록을 다시 읽는다 |
| `hashchange`, `popstate` | 브라우저 | `app/notebook.tsx:142-143` | 메인 화면의 네 화면 전환 |

## 8. 목표 구성에서 생길 진입점

이름과 형식은 각 SPEC에서 정한다. 결정에서 나온 진입점에는 `interview.md` 줄 번호를, 권장안에서 나온 진입점에는 권장안 표시를 붙였다.

- AI 워커 실행 명령(같은 이미지, 다른 명령). 로드맵 4에서 만들고, 이미지에 넣는 빌드는 로드맵 6에서 한다(`interview.md:18`, `../tech.md` §3.7).
- 첫 관리자 계정을 만드는 수단. 로드맵 2(`interview.md:31`). CLI로 만드는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계)이다(OI-09).
- 로그인·로그아웃·가입·이메일 인증·비밀번호 찾기 화면과 API. 로드맵 2, 3(`interview.md:31`).
- 진행 중 AI 작업을 확인하는 수단. 로드맵 4(`interview.md:32`). 별도 API를 두는 것과 확인 간격은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계)이다.
- 이용약관·개인정보 안내 화면. 로드맵 5(`interview.md:31`).
- 회원 탈퇴. 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 5 약관·개인정보 SPEC 계획 단계)이다. 공개 가입은 개인정보를 모으므로 넣자는 권장이며, 넣을지는 OI-11에서 정한다.
- release·deploy 워크플로. 로드맵 6(`interview.md:34-35`). CI 워크플로는 로드맵 1에서 만들었다(§6).
