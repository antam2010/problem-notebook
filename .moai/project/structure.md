# 문제노트 구조 문서

> 상태: **현황 분석 기준** (2026-11-30), **로드맵 1 반영** (2026-12-01). 2026-12-01에 로드맵 1(SPEC-INFRA-001)을 마치고 커밋 두 개를 `origin/main`에 올렸다. 그때 바뀐 테스트·CI·Docker·PostgreSQL 관련 사실만 고쳐 적었다. §1~§4는 현재 코드를 적었고, §5·§6은 현재 구성과 목표 구성을 나란히 적었다. 목표 구성 가운데 `.moai/project/interview.md`(이하 `interview.md`)에 기록된 것은 사용자 결정이고 줄 번호를 붙였다. 그 밖의 세부는 오케스트레이터의 권장안이며 "권장안 (출처: 2026-11-30 분석 보고, 확정 시점: …)"으로 표시했다. 권장안은 확정 시점에 적은 SPEC의 계획 단계에서 사용자 확인을 거쳐 확정한다. 미결 항목(`OI-nn`) 목록은 `product.md` §8에 있다.
>
> 함께 보는 문서: `product.md`(기능·로드맵·미결 항목), `tech.md`(기술 스택·아키텍처 결정·품질 기준), `codemaps/`(모듈 의존 관계·진입점·데이터 흐름).

## 1. 저장소 구조

하나의 저장소에 화면, 서버, 두 런타임(Node.js·ChatGPT Sites), 배포 설정이 함께 있다. "(Sites 전용)"은 Sites 빌드에서만 쓰이는 부분이다. Node 빌드는 이 파일들을 가져오지 않지만, `tsconfig.json`이 `examples/` 등 일부를 빼고 저장소의 TypeScript 파일을 모두 포함하므로 타입 검사는 함께 받는다(`tsconfig.json:36-53`).

```text
problem-notebook/
├── app/                        # 화면, 페이지, API 경로, 화면과 서버가 함께 쓰는 입력 모델
│   ├── api/<name>/route.ts     # API 경로 5개 (§2)
│   ├── lecture/[id]/page.tsx   # 강의 노트 페이지
│   ├── *-model.ts, note.ts     # zod 스키마와 제한값
│   ├── chatgpt-auth.ts         # (Sites 전용) ChatGPT 인증 헤더 읽기
│   └── *.tsx, *.css            # 화면 구성 요소와 스타일
├── features/problems/          # 문제 목록·카드·편집기
├── runtime/                    # 서버 계층: 공통 모듈, node/, sites/, selected/ (§3)
├── db/                         # postgres/ (Node용 PostgreSQL), index.ts·schema.ts (Sites 전용 D1)
├── drizzle-postgres/           # PostgreSQL 마이그레이션 SQL 2개
├── drizzle/                    # (Sites 전용) D1 마이그레이션 SQL 5개
├── scripts/                    # migrate-postgres.mjs, test-db.sh(일회용 PostgreSQL 18로 DB 테스트),
│                               #   (Sites 전용) 설치·빌드·미리보기 스크립트
├── test/                       # 테스트 공통 준비: setup.ts(DATABASE_URL 덮기), global-setup.ts(마이그레이션),
│                               #   db.ts(owner 분리·연결 풀 닫기)
├── deploy/k3s/                 # k3s 매니페스트(Argo CD가 동기화). deploy.sh는 은퇴했다. Argo CD 객체는 deploy/argocd, 검사 스크립트는 deploy/ci
├── worker/index.ts             # (Sites 전용) Cloudflare Worker 진입점. AI 작업 워커가 아니다
├── lib/                        # (Sites 전용) 커넥터 연동, UI 키트용 utils.ts
├── components/                 # ui/ 61개(쓰지 않는 UI 키트), (Sites 전용) connector-error.tsx
├── hooks/use-mobile.ts         # UI 키트 전용 훅
├── vendor/                     # shadcn Tailwind CSS 원본과 라이선스. 가져오는 파일이 없다
├── public/                     # favicon.svg, study-sheep.webp(양 캐릭터)
├── examples/d1/                # (Sites 전용) 스타터 예제. tsconfig가 제외한다
├── .github/                    # ci.yml(CI)·label-sync.yml 워크플로, 라벨·브랜치 보호 템플릿,
│                               #   actions/detect-language/action.yml(언어 판별 composite 액션)
├── .git_hooks/                 # MoAI pre-commit·pre-push 원본
├── .openai/hosting.json        # (Sites 전용) D1 바인딩 이름 DB
├── .claude/, .moai/            # MoAI 설정, 규칙, 상태, 프로젝트 문서
├── .mcp.json                   # MCP 서버 설정: moai mcp-server
├── .claudeignore               # Claude Code가 문맥에 넣지 않을 경로
├── .worktreeinclude            # worktree를 만들 때 복사할 git 제외 파일 목록
├── proxy.ts                    # Next.js 미들웨어: 로그인 보호
├── next.config.ts              # standalone 출력
├── vite.config.ts              # (Sites 전용) vinext·Cloudflare 빌드, 런타임 교체 플러그인
├── tsconfig.json               # @notebook-runtime/* 별칭
├── vitest.config.ts            # 테스트 설정: Node 환경, 커버리지 범위와 하한
├── drizzle.postgres.config.ts  # PostgreSQL 스키마 → drizzle-postgres/
├── drizzle.config.ts           # (Sites 전용) D1 스키마 → drizzle/
├── cloudflare-env.d.ts         # (Sites 전용) Worker 바인딩 타입
├── package.json                # npm 스크립트와 의존성 지정
├── package-lock.json           # 고정 버전
├── components.json, postcss.config.mjs, eslint.config.mjs
├── Dockerfile, compose.yaml, .dockerignore, .env.example, .npmrc, .gitignore
├── problem-notebook-spec.md    # 요구사항 명세 v0.7
└── README.md, CLAUDE.md
```

빌드 산출물과 설치 결과인 `.next/`, `dist/`(Sites 빌드 출력), `.wrangler/`, `node_modules/`, `tsconfig.tsbuildinfo`, `next-env.d.ts`와 테스트 산출물 `coverage/`, `.vitest/`는 git에서 제외된다(`.gitignore:2`, `:13-14`, `:17-18`, `:21-22`, `:36`).

테스트 파일은 대상 파일 옆에 `<이름>.test.ts`로 두고, PostgreSQL이 있어야 도는 테스트는 `<이름>.db.test.ts`로 이름을 붙인다. 2026-12-01 기준 `app/`에 2개, `runtime/`에 1개, `runtime/node/`에 3개가 있다(SPEC-INFRA-001 기본값 j).

| 영역 | 무엇인가 | 근거 |
|---|---|---|
| UI 키트 | `components/ui/` 61개 파일과 `hooks/use-mobile.ts`, `lib/utils.ts`. `app/`·`features/`에서 하나도 가져오지 않는다. ChatGPT Sites에서 쓸 수 있어 지우지 않고 둔다. 2026-11-30 SPEC-INFRA-001 계획 단계에서 확정했다(SPEC-INFRA-001 `spec.md` §2.3 가정 a) | `tech.md` §1 |
| Sites 커넥터 | `lib/connector*`, `components/connector-error.tsx`, `scripts/connector-preview/`, `scripts/vite/connector-preview-plugin.mjs`. Worker 진입점만 커넥터 문맥을 연결하고(`worker/index.ts:6-27`), 화면에서는 쓰지 않는다 | `codemaps/modules.md` |
| 스타터 예제 | `examples/d1/`은 Sites 스타터의 D1 예제다. 앱과 다른 `notes` 스키마를 쓴다(`examples/d1/db/schema.ts:4-8`) | `tsconfig.json:46` |

## 2. 화면과 라우트

### 화면

| 경로 | 파일 | 내용 |
|---|---|---|
| `/` | `app/page.tsx` → `app/notebook.tsx` | 메인 화면. 주소의 해시로 `#notes`(문제), `#exams`(시험 기록), `#courses`(강의), `#glossary`(용어사전) 네 화면을 바꾼다(`app/notebook.tsx:18-23`, `:386-396`). 해시 변경과 뒤로 가기도 따라간다(`app/notebook.tsx:142-143`) |
| `/lecture/[id]` | `app/lecture/[id]/page.tsx` → `app/lecture-editor.tsx` | 강의 노트 읽기와 편집. 새 노트는 `/lecture/new`(`app/study-panels.tsx:160`), 편집 모드는 `#edit`(`app/study-panels.tsx:197`) |
| 모든 화면 공통 | `app/layout.tsx:13-15` | `GlossaryProvider`로 화면을 감싸 용어 툴팁을 제공하고, 양 도우미 `StudyAssistant` 대화상자를 붙인다 |

페이지 파일 세 개(`app/layout.tsx`, `app/page.tsx`, `app/lecture/[id]/page.tsx`)는 화면을 감싸기만 하는 서버 구성 요소이고, 나머지 화면 파일 11개는 `"use client"` 구성 요소다. 어느 화면 파일도 서버 모듈을 직접 가져오지 않는다. 데이터는 `app/api-client.ts`의 `apiRequest()`로 `/api/*`를 호출해 읽고 쓴다(`app/api-client.ts:7-18`). 문제·시험·용어·강의의 ID는 클라이언트가 `crypto.randomUUID()`로 만든다(`app/notebook.tsx:323`, `app/study-panels.tsx:74`, `app/glossary.tsx:167`, `app/lecture-editor.tsx:90`).

### API 경로

모든 경로가 `export const dynamic = "force-dynamic"`이다(`app/api/<name>/route.ts` 다섯 파일의 3행). 네 경로는 `@notebook-runtime/<name>`의 처리기를 그대로 다시 내보내고, `healthz`는 `checkDatabase()`를 부르는 `GET`을 직접 정의한다(`app/api/healthz/route.ts:5-12`).

| 경로 | 메서드 | 런타임 모듈 | 본문 길이 상한 | 주요 상태 코드 |
|---|---|---|---|---|
| `/api/notes` | GET, POST, PATCH, DELETE | `notes` | 349,999자(`runtime/node/notes.ts:36`) | 201 생성, 400 입력 오류, 409 revision 불일치·시험 문제 수 초과 |
| `/api/study` | GET(`?lecture=<id>`이면 강의 본문 하나), POST, PATCH, DELETE | `study` | 666,000자(`documentBytes + 16000`, `runtime/node/study.ts:53`) | 404 강의 없음, 409, 413 강의 노트 초과 |
| `/api/glossary` | GET, POST, PATCH, DELETE | `glossary` | 20,000자(`runtime/node/glossary.ts:24`) | 409 같은 용어 중복·revision 불일치 |
| `/api/assistant` | GET(목록, `?id=<id>`이면 초안 하나), POST(`action`: `save`·`send`·`commit`·`resume`) | `assistant` | 1,600,000자(`runtime/assistant-service.ts:54`) | 404 초안 없음, 409 |
| `/api/healthz` | GET | `health` | 없음 | 200 `ok`, 503 `unavailable` |

공통 규칙은 `runtime/http.ts`에 있다.

- 응답 머리글은 `Cache-Control: private, no-store`다(`runtime/http.ts:1-3`).
- 쓰기 요청은 `Content-Type: application/json`이고 길이 상한 안이어야 한다. 아니면 본문을 `null`로 보고 400을 돌려준다(`runtime/http.ts:5-13`). 상한은 바이트가 아니라 문자열 길이다.
- 로그인하지 않았으면 401(`runtime/http.ts:15`), revision이 맞지 않으면 409(`runtime/http.ts:16`)다.
- `/api/healthz`는 `proxy.ts`의 보호 대상에서 빠진다(`proxy.ts:8`).

## 3. 서버 계층

서버 코드는 `runtime/` 아래 네 부분으로 나뉜다. 줄 수는 2026-11-30 `wc -l` 결과다.

| 부분 | 파일 | 줄 수 | 역할 |
|---|---|---|---|
| 공통 모듈 | `runtime/*.ts` 6개 | 267 | 응답·본문 읽기(`http.ts`), 요청 검증 스키마(`notes-`·`study-`·`glossary-validation.ts`), 도우미 처리기(`assistant-service.ts`)와 저장소(`assistant-store.ts`) |
| `runtime/node/` | 7개 | 444 | Drizzle(postgres-js) 기반 처리기와 HTTP Basic 인증(`auth.ts`, `protection.ts`) |
| `runtime/sites/` | 6개 | 378 | Drizzle(D1) 기반 처리기. 인증은 `app/chatgpt-auth.ts`를 쓰고, `protection.ts`는 요청을 그대로 통과시킨다(`runtime/sites/protection.ts:3-5`) |
| `runtime/selected/` | 6개 | 각 1줄 | 런타임 선택 지점. 모두 `export * from "../node/<name>"`이다 |

공통 모듈의 요점은 다음과 같다.

- 검증 스키마는 `app/*-model.ts`와 `app/note.ts`의 필드 스키마를 확장한다(`runtime/notes-validation.ts:2`, `:8-9`). 화면과 서버가 같은 제한값을 쓴다.
- `assistantHandlers()`는 사용자 확인·저장소·생성기·실행 예약·모드 함수를 주입받는다(`runtime/assistant-service.ts:7-13`). Node는 PostgreSQL 저장소와 LiteLLM 생성기, `after()` 예약을 넣고(`runtime/node/assistant.ts:71-74`), Sites는 D1 저장소와 규칙 기반 생성기, 즉시 실행을 넣는다(`runtime/sites/assistant.ts:15-20`).
- `assistantStore()`는 두 런타임이 같은 SQL을 쓰는 원시 SQL 저장소다. PostgreSQL일 때만 `blank_answers`를 `CAST(? AS jsonb)`로 넣는다(`runtime/assistant-store.ts:27`, `:88`). Node는 `?` 자리표시자를 `$1`, `$2`로 바꿔 실행한다(`runtime/node/assistant.ts:11-14`).

### 런타임 선택 방식

```mermaid
flowchart LR
  R["app/api/*/route.ts, proxy.ts"] -->|"@notebook-runtime/name"| S["runtime/selected/name.ts"]
  S -->|"Node 빌드: 파일 내용 그대로"| N["runtime/node/name.ts"]
  S -->|"Sites 빌드: 플러그인이 내용 교체"| W["runtime/sites/name.ts"]
  N --> C["공통 모듈: runtime/*.ts"]
  W --> C
  N --> PG[("PostgreSQL: db/postgres")]
  W --> D1[("Cloudflare D1: db/index.ts")]
```

1. `tsconfig.json:26`이 `@notebook-runtime/*`를 `./runtime/selected/*`로 연결한다. 라우트와 `proxy.ts`는 이 별칭만 알고 런타임을 모른다.
2. Node 빌드(`next build`)에서는 `runtime/selected/<name>.ts`가 `../node/<name>`을 그대로 다시 내보낸다.
3. Sites 빌드(vinext + Vite)에서는 `notebookSitesRuntime` 플러그인이 `runtime/selected/` 아래 파일을 변환하면서 내용을 `export * from "../sites/<name>";`으로 바꾼다(`vite.config.ts:41-53`). 이 플러그인은 `enforce: "pre"`이고 플러그인 목록의 첫 번째다(`vite.config.ts:45`, `:71`).
4. 플러그인은 파일 이름이 `^([a-z]+)\.ts$`일 때만 바꾼다(`vite.config.ts:49`). 하이픈이나 숫자가 들어간 이름(예: `ai-jobs.ts`)은 바뀌지 않아 Sites 빌드가 Node 모듈을 가져오게 된다. 새 런타임 모듈 이름은 영문 소문자로만 짓는다.

새 서버 기능을 더할 때는 `runtime/node/<name>.ts`와 `runtime/sites/<name>.ts`를 같은 내보내기로 만들고, `runtime/selected/<name>.ts`에 한 줄을 추가한다(`tech.md` §3.2, §11).

## 4. 데이터 계층

PostgreSQL 스키마는 `db/postgres/schema.ts`, D1 스키마는 `db/schema.ts`에 있다. 두 스키마는 같은 여섯 개 표를 정의한다.

```mermaid
erDiagram
  courses |o--o{ exams : "course_id, RESTRICT"
  exams ||--o{ exam_questions : "exam_id, CASCADE"
  notes ||--o{ exam_questions : "note_id, CASCADE"
  notes {
    text owner PK
    text id PK
    text problem
    text answer
    jsonb blank_answers
    text title "예전 데이터 보관"
    text subject "예전 데이터 보관"
    text solution "예전 데이터 보관"
    bigint created_at "epoch ms"
    bigint updated_at "epoch ms"
    integer revision
  }
  courses {
    text owner PK
    text id PK
    text title
    text description
    text content "블록 JSON"
    integer revision
  }
  exams {
    text owner PK
    text id PK
    text course_id FK "선택"
    text title
    text exam_date "YYYY-MM-DD"
    integer revision
  }
  exam_questions {
    text owner PK
    text exam_id PK, FK
    text note_id PK, FK
    integer position "시험 안에서 유일"
  }
  glossary {
    text owner PK
    text id PK
    text word
    text normalized "사용자별 유일"
    text definition
    integer revision
  }
  assistant_drafts {
    text owner PK
    text id PK
    text state "초안 전체 JSON"
    text title
    text status
    integer revision
    bigint updated_at
  }
```

| 표 | 기본 키 | 색인·제약 | 근거 |
|---|---|---|---|
| `notes` | (owner, id) | `notes_owner_updated`(owner, updated_at) | `db/postgres/schema.ts:3-18` |
| `courses` | (owner, id) | 없음 | `db/postgres/schema.ts:20-29` |
| `exams` | (owner, id) | 외래 키 (owner, course_id) → `courses`, 삭제 제한. 색인 (owner, exam_date), (owner, course_id) | `db/postgres/schema.ts:31-43` |
| `exam_questions` | (owner, exam_id, note_id) | 외래 키 → `exams`·`notes`, 연쇄 삭제. 유일 색인 `exam_questions_position`(owner, exam_id, position), 색인 `exam_questions_note`(owner, note_id) | `db/postgres/schema.ts:45-56`, `drizzle-postgres/0000_zippy_carnage.sql:57-58` |
| `glossary` | (owner, id) | 유일 색인 `glossary_word_per_owner`(owner, normalized) | `db/postgres/schema.ts:58-68` |
| `assistant_drafts` | (owner, id) | 색인 (owner, updated_at) | `db/postgres/schema.ts:70-81` |

- **owner 범위**: 모든 기본 키와 외래 키가 `owner`로 시작한다. 외래 키가 같은 `owner` 안에서만 연결되므로 다른 사용자의 행을 참조할 수 없다. 처리기는 모든 조회와 수정에 `owner = 현재 사용자` 조건을 건다(예: `runtime/node/notes.ts:27`, `:99`).
- **revision**: `notes`, `courses`, `exams`, `glossary`, `assistant_drafts`에 `revision` 칸이 있고, 수정할 때마다 1씩 늘린다. `exam_questions`에는 없으며, 대신 출제 문제를 바꾸면 `exams.revision`을 올린다(`runtime/node/notes.ts:58`).
- **외래 키 갱신 동작**: 세 외래 키 모두 `ON UPDATE NO ACTION`이다(`drizzle-postgres/0000_zippy_carnage.sql:54-56`). 그래서 `owner` 값을 바꿀 때 부모·자식 표를 UPDATE 문 여러 개로 따로 바꾸면 순서와 관계없이 외래 키 위반이 난다(2026-11-30 PostgreSQL 17 확인). 기존 `"owner"` 데이터를 첫 관리자에게 옮기는 방법은 로그인·세션 SPEC(로드맵 2)이 (a) 데이터 변경 CTE로 네 표를 한 문장에서 함께 바꾸기, (b) 외래 키를 `ON UPDATE CASCADE`로 바꾸는 마이그레이션 뒤 부모 표를 한 문장에서 함께 바꾸기, (c) 첫 관리자의 사용자 ID를 `"owner"`로 두기 가운데 하나로 고른다(미결, OI-10). 확인 결과와 각 방법의 조건은 `tech.md` §9에 있다.
- **시간**: `created_at`·`updated_at`은 epoch 밀리초다. PostgreSQL은 `bigint`, D1은 `integer`다.
- **PostgreSQL과 D1의 차이**: `blank_answers`가 PostgreSQL은 `jsonb`, D1은 JSON 문자열이다(`db/postgres/schema.ts:11`, `db/schema.ts:11`). `notes.title`·`subject`·`solution`은 PostgreSQL에만 기본값 `""`가 있어(`db/postgres/schema.ts:6-9`, `db/schema.ts:6-9`) Sites 처리기는 이 값을 직접 채운다(`runtime/sites/notes.ts:41`).
- **마이그레이션**: PostgreSQL은 `drizzle-postgres/`의 2개(`0000_zippy_carnage.sql`이 표 5개, `0001_assistant_drafts.sql`이 도우미 초안 표)를 `scripts/migrate-postgres.mjs`로 적용한다. D1은 `drizzle/`의 5개(`0000`~`0004`)를 쓰며, Sites 배포 과정에서 플랫폼이 적용한다(`examples/d1/app/api/notes/route.ts:12`의 안내 문구 기준). 명령과 정책은 `tech.md` §9에 있다.

## 5. 배포 구성

### 현재

| 구성 | 내용 | 근거 |
|---|---|---|
| `Dockerfile` | `node:24-bookworm-slim` 2단계 빌드. 빌드 단계는 `npm ci` 뒤 `npm run build:node`, 실행 단계는 standalone 출력·정적 파일·`public/`·`drizzle-postgres/`·마이그레이션 스크립트·첫 계정 생성 스크립트 `scripts/create-user.mjs`와 그것이 쓰는 `lib/password.ts`·`postgres`·`drizzle-orm` 모듈만 복사한다. `USER node`, 포트 3000, 시작 명령은 마이그레이션 후 `node server.js` | `Dockerfile:1-23` |
| `compose.yaml` | 앱과 `postgres:18-bookworm` 두 서비스. 앱 포트는 `${NOTEBOOK_BIND:-127.0.0.1}:${NOTEBOOK_PORT:-8080}`이다. DB는 이름 있는 볼륨 `postgres_data`를 `/var/lib/postgresql`에 붙인다(2026-12-01 전에는 17 이미지와 `/var/lib/postgresql/data`). 앱은 DB 상태 확인이 통과한 뒤 시작한다 | `compose.yaml:1-35` |
| `deploy/k3s/kustomization.yaml` | kustomize 묶음. 네 매니페스트를 묶고 네임스페이스 `problem-notebook`을 붙인다. 이미지 항목 하나(`newName: ghcr.io/antam2010/problem-notebook`, `newTag`, `digest`)가 원하는 이미지이고, CD 갱신 커밋이 `newTag`·`digest` 두 줄을 바꾼다 | `deploy/k3s/kustomization.yaml` |
| `deploy/k3s/deployment.yaml` | 복제본 1개, init 컨테이너 `migrate`, `/api/healthz` 시작·준비 확인과 TCP 생존 확인, 비루트 실행, `imagePullSecrets: ghcr-pull`. 이미지 자리 `example.invalid/problem-notebook`은 kustomize 이미지 항목이 바꾼다 | `deploy/k3s/deployment.yaml` |
| `deploy/k3s/service.yaml` | ClusterIP, 포트 80 → 컨테이너 `http` | `deploy/k3s/service.yaml` |
| `deploy/k3s/ingress.yaml` | 외부 접속 경로 `notebook.daeho.shop` | `deploy/k3s/ingress.yaml` |
| `deploy/k3s/smoke-job.yaml` | 확인 Job. Argo CD PostSync 훅으로 동기화 뒤 클러스터 안 상태 확인, 공개 주소 상태 확인, 로그인 화면을 본다 | `deploy/k3s/smoke-job.yaml` |
| `deploy/argocd/` | Argo CD 객체 `appproject.yaml`(출처·대상·허용 종류의 경계)과 `application.yaml`(이 저장소 `main`의 `deploy/k3s`를 동기화, 자동 동기화 selfHeal 켬·prune 끔·retry 3번). 관리자가 kubectl로 적용하고 Argo CD가 관리하지 않는다 | `deploy/argocd/*.yaml` |
| `deploy/ci/` | 배포 스크립트와 시험. `check-manifests.sh`(매니페스트·Argo CD 객체·워크플로 검사), `image-exists.sh`(GHCR 태그 존재 확인), `bump-image.sh`(갱신 판정과 갱신 커밋), `test/`(시험) | `deploy/ci/` |

매니페스트는 이 저장소에 두고 Argo CD가 배포한다(SPEC-DEPLOY-001). `main` 병합 뒤 CI가 성공하면 `.github/workflows/cd.yml`이 이미지를 GHCR에 게시하고 `deploy/k3s/kustomization.yaml`의 이미지 항목을 바꾼 갱신 커밋을 `main`에 남기며, Argo CD가 그 커밋을 동기화한다. 손 배포에 쓰던 `deploy/k3s/deploy.sh`는 은퇴했다. CI의 `deploy-check` 잡이 `deploy/ci/check-manifests.sh`로 매니페스트를 검사한다(`.github/workflows/ci.yml`).

### 목표

`interview.md:18`, `:34`의 결정이다. 권장안인 항목은 그 줄에 따로 표시했다.

- 웹 Deployment와 워커 Deployment를 둔다(`interview.md:34`). 둘은 같은 이미지에서 실행 명령만 다르다(`interview.md:18`). 지금 실행 이미지에는 Next standalone 출력과 마이그레이션 파일만 들어가고(`Dockerfile:12-18`), 별도 워커 진입점은 standalone 출력에 들어가지 않는다. 그래서 워커를 더하는 작업에서 워커 진입점과 그 의존성의 빌드 결과를 이미지에 넣는다(`tech.md` §3.7).
- 워커의 `terminationGracePeriodSeconds`를 180초 이상으로 두는 것은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계)이다(`tech.md` §3.7).
- 예전 목표였던 server-mini2 저장소 kustomize와 자체 실행기 배포는 Argo CD GitOps로 대체되었다(`tech.md` §3.9).

## 6. 시스템 구성도

### 현재: Node 런타임(로컬 compose, `deploy/k3s`)

```mermaid
flowchart LR
  B["브라우저"] -->|"HTTP Basic"| P["proxy.ts"]
  P --> A["app/api/*"]
  A --> RN["runtime/node/*"]
  RN --> PG[("PostgreSQL: compose는 18")]
  RN -.->|"after(): 응답 뒤 같은 프로세스에서 호출"| LL["LiteLLM Proxy"]
```

### 현재: ChatGPT Sites 런타임

```mermaid
flowchart LR
  U["ChatGPT 사용자"] --> CP["ChatGPT Sites: 인증 헤더 추가"]
  CP --> WK["worker/index.ts: Cloudflare Worker"]
  WK --> RS["runtime/sites/*"]
  RS --> D1[("Cloudflare D1: 바인딩 DB")]
```

### 목표: server-mini2 운영

요청 경로(Cloudflare → 호스트 nginx → k3s Traefik → Pod)는 `interview.md:46`의 결정이다. nginx가 호스트의 Docker에서 돈다는 점은 dongle 방식 기준이며 server-mini2 저장소에서 확인해야 한다(추정).

```mermaid
flowchart LR
  U["브라우저"] --> CF["Cloudflare"]
  CF --> NG["호스트 nginx"]
  NG --> TR["k3s Traefik"]
  TR --> WEB["web Pod: node server.js"]
  WEB --> PG[("호스트 PostgreSQL 18: 앱 전용 계정과 DB")]
  WKR["worker Pod: 같은 이미지, 워커 명령"] --> PG
  WKR --> LL["LiteLLM: 위치 미정 OI-02"]
  WEB -.->|"가입·비밀번호 찾기 메일"| SMTP["SMTP: 제공자 미정 OI-03"]
```

- 웹 요청은 작업을 접수하고 바로 응답하며 AI를 호출하지 않는다. LiteLLM을 부르는 쪽은 워커뿐이다(`interview.md:18`).
- 워커는 외부 요청을 받지 않으므로 Traefik 뒤에 두지 않는다. 이 배치는 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 6 운영 배포 SPEC 계획 단계)이다.
- 메일을 웹이 직접 보낼지 작업 큐를 거칠지는 가입 SPEC(로드맵 3)에서 정한다.

## 7. Git 현황

2026-12-01 sync 커밋 전에 확인한 결과다. 2026-11-30에는 커밋이 없었고, 원격이 비어 있었으며, 저장소의 `.gitignore`에 MoAI 항목이 없었다.

- 브랜치는 `main` 하나다. sync 커밋 전(2026-12-01) 기준 커밋은 두 개였다. 첫 커밋 `a6532b3`은 MoAI 도구 설정과 SPEC 문서를, `baa27a0`은 앱 코드와 로드맵 1 변경을 담았다.
- 원격 `origin`은 `git@github.com:antam2010/problem-notebook.git`이다. sync 커밋 전(2026-12-01) 기준 원격 `main`은 `baa27a0`과 같았다(`git ls-remote --heads origin`).
- 저장소의 `.gitignore`(89줄)에는 테스트 산출물(`:20-22`)과 MoAI·Claude Code 로컬 파일(`:50-89`) 항목이 있다. 런타임 상태·캐시·로그, 로컬 감사 보고서, `.claude/settings.local.json`, `.claude/settings.local.json.lock`, `.claude/agent-memory/`가 커밋에 섞이지 않는다.
- 런타임 상태 디렉터리(`config-cache.json`, `context-usage.json`, `github/counts.json`)는 도구를 실행한 위치를 기준으로 생겨서, 저장소 최상위가 아닌 하위 디렉터리에도 `.moai/state/`가 따로 생길 수 있다. 2026-11-30 세션에서 `.moai/project/`, `.moai/config/sections/`, `.claude/skills/moai/workflows/`, `.moai/state/verify/bf7c1846/` 아래에 생긴 것을 확인하고 지웠다(각각 다시 만들어지는 캐시 파일 3개). `.gitignore`에서 가운데에 `/`가 든 패턴(`.moai/state/`)은 저장소 최상위 기준으로만 맞으므로, 하위 경로까지 거르려고 `**/.moai/state/`로 적었다(`.gitignore:76`). 2026-12-01에는 `.moai/specs/SPEC-INFRA-001/` 아래에도 같은 폴더가 생긴 것을 확인했고, 이 규칙으로 무시된다.
- `.dockerignore`(52줄)는 MoAI·Claude Code 도구 파일, 저장소 관리 파일(`.github`, `.git_hooks`), 루트의 `*.md`, `deploy`·`examples`·`vendor`, 생성물과 테스트 산출물, 그리고 어느 깊이에 있든 로컬 비밀 파일(`**/.env*`, `**/.dev.vars*`, `**/*.pem`)을 뺀다(`.dockerignore:5-52`). `next build`의 타입 검사에 필요한 `.openai/`, `scripts/`, Sites 전용 파일과 테스트 파일은 남긴다(`:1-3`). 빌드 단계의 `COPY . .`(`Dockerfile:6`)는 이렇게 줄인 빌드 컨텍스트를 복사하고, 실행 단계는 정해진 경로만 복사한다(`Dockerfile:12-18`). 2026-11-30에는 10줄이라 이 디렉터리들이 빌드용 이미지에 들어갔다.
- `.git/hooks/`에 `.git_hooks/`와 내용이 같은 pre-commit·pre-push가 설치되어 있어, 커밋과 푸시 때 실행된다(2026-11-30 `cmp`로 두 파일씩 같음을 확인).
  - **pre-commit**(`.git/hooks/pre-commit`): 스테이징한 Go 파일이 있을 때 gofmt·go vet을 돌리고(`:12-59`, 이 저장소에는 Go 파일이 없다), `moai`가 PATH에 있으면 `moai gate`를 돌린다(`:61-71`). 이 PC에는 `moai`가 있다(`~/.local/bin/moai`). 우회 변수는 `SKIP_MOAI_PRECOMMIT=1`이다(`:3`, `:7`). 2026-12-01에 실행해 본 결과, 이 판의 `moai gate`(moai-adk 3.1.2)는 `npx eslint .`과 `npm test -- --passWithNoTests`를 실행했고 `tsc`는 실행하지 않았다. 설정에 켜져 있는 ast-grep 단계가 돌았는지는 확인하지 못했다(SPEC-INFRA-001 `progress.md` §E.2 M4).
  - **pre-push**(`.git/hooks/pre-push`, `.git_hooks/pre-push`와 같은 파일): `Makefile`이 있을 때만 `make ci-local`을 돌리는데 `Makefile`이 없어 건너뛴다(`:24-37`). 그다음 `moai`가 PATH에 있으면 푸시할 커밋의 제목을 `moai hook pre-push`로 검사한다(`:53-76`). 훅 주석에 따르면 이 검사는 `enforce_on_push`가 켜져 있을 때만 막고(`:55-56`), 지금 값은 `false`다(`.moai/config/sections/git-convention.yaml:23`). 우회 변수는 `SKIP_MOAI_PREPUSH=1`이다(`:3`, `:7`). `moai hook pre-push`는 실행해 보지 않았다.

### 첫 커밋 절차

`product.md` §6에도 같은 절차가 있다. 한쪽을 고치면 다른 쪽도 함께 고친다. **완료(2026-12-01)**: OI-12의 B 방식으로 진행했다. 로드맵 1을 마친 뒤 MoAI 도구 설정과 SPEC 문서를 담은 첫 커밋 `a6532b3`과, 앱 코드와 로드맵 1 변경을 담은 커밋 `baa27a0`을 만들어 `origin/main`에 올렸다. 아래 절차는 기록으로 남긴다.

1. `.gitignore`에 MoAI 항목을 먼저 더한다. 대상은 지금 무시되지 않는 `**/.moai/state/`, `.moai/cache/`, `.moai/logs/`, `.claude/settings.local.json.lock`, `.claude/agent-memory/`, 그리고 이 PC의 전역 설정으로만 빠지는 `.claude/settings.local.json`이다(`structure.md` §7 Git 현황). 런타임 상태 디렉터리는 도구를 실행한 위치를 기준으로 하위 디렉터리에도 생길 수 있으므로 `.moai/state/`가 아니라 `**/.moai/state/`로 적는다. 이 단계를 건너뛰면 검증 기록과 런타임 상태가 첫 커밋에 섞인다.
2. 첫 커밋을 만든다. 방식은 아래 두 가지 가운데 하나이며, 1단계를 마치고 커밋할 차례가 되면 사용자가 고른다(OI-12). B를 고르면 첫 커밋을 로드맵 1 뒤로 미룬다.
   - **A. 기준 커밋**: 내보낸 코드를 그대로 첫 커밋으로 남긴다. lint 오류(현재 11건) 때문에 pre-commit의 `moai gate`에서 막힐 수 있으므로(추정, `moai gate`는 실행하지 않았다), 이 커밋 한 번만 `SKIP_MOAI_PRECOMMIT=1`로 검사를 건너뛰고(`.git/hooks/pre-commit:3`, `:7`) 그 이유를 커밋 메시지에 적는다. 이후 커밋은 모두 검사를 통과해야 하며, 로드맵 1의 변경은 이 기준 커밋과 비교해 검토할 수 있다.
   - **B. 정리 뒤 첫 커밋**: 로드맵 1을 먼저 끝내 lint 오류를 0으로 만든 뒤 첫 커밋을 한다. 검사를 건너뛰지 않지만, 내보낸 원래 코드는 이력에 남지 않는다. 또 로드맵 1에서 만드는 CI는 GitHub에 처음 push한 뒤에야 돌기 시작하므로, 첫 커밋 전 확인은 로컬 검사에 기댄다.
3. 검사를 건너뛰는 일은 사용자의 명시적 확인이 있어야 한다. A를 고른 경우에도 그 커밋에서 검사를 건너뛰는 데 사용자가 동의한 것을 확인한 뒤에만 `SKIP_MOAI_PRECOMMIT=1`을 쓴다. 에이전트가 스스로 검사를 건너뛰지 않는다.
4. 두 방식 모두 `git status --short --untracked-files=all`로 올라갈 파일을 파일 단위로 확인하고(이 옵션이 없으면 새 디렉터리를 한 줄로 접어 보여 줘서 하위의 상태 파일이 눈에 띄지 않는다), `git add -A`·`git add .` 대신 경로를 지정해 스테이징하며, 커밋 직전에 `git branch --show-current`로 브랜치를 확인한다. 첫 커밋 뒤부터는 `git rev-parse --short HEAD`도 함께 확인한다.
