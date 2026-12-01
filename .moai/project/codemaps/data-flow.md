# 코드맵: 데이터 흐름

> 상태: **현황 분석 기준** (2026-11-30). §1~§6은 현재 코드의 흐름이고, §7은 목표 흐름의 윤곽이다. §7의 세부는 AI 작업 큐 SPEC(로드맵 4)에서 확정한다. §6의 테스트와 알려진 문제는 2026-12-01(로드맵 1)에 더했다.
>
> 함께 보는 문서: `overview.md`, `modules.md`, `dependencies.md`, `entry-points.md`, `../tech.md` §3.

## 1. 요청 처리 순서(Node 런타임)

문제 하나를 새로 저장하는 요청을 예로 든다.

```mermaid
sequenceDiagram
  participant B as 브라우저
  participant P as proxy.ts
  participant R as app/api/notes/route.ts
  participant H as runtime/node/notes.ts
  participant D as PostgreSQL
  B->>P: POST /api/notes, Authorization Basic
  P->>P: validCredentials()
  P->>R: 통과
  R->>H: POST(request)
  H->>H: getNotebookUser(), userId는 owner
  H->>H: readBody(), createSchema, validAnswers()
  H->>D: INSERT ... ON CONFLICT DO NOTHING RETURNING
  D-->>H: 새 행 또는 없음
  H-->>B: 201 note, Cache-Control private no-store
```

1. `proxy.ts`가 Basic 인증을 확인한다. 실패하면 라우트까지 가지 않고 401이다(`runtime/node/protection.ts:4-15`).
2. 라우트는 `@notebook-runtime/notes`의 처리기를 그대로 부른다(`app/api/notes/route.ts:1-7`).
3. 처리기는 사용자를 다시 확인하고(`runtime/node/notes.ts:34-35`), 본문을 JSON 형식·길이·스키마 순서로 검사한다(`:36-37`).
4. DB 작업 결과에 따라 201·200·400·409를 돌려준다. 예상하지 못한 DB 오류는 다시 던져 500이 된다(`runtime/node/notes.ts:68-72`).

Sites 런타임도 같은 순서지만, 인증은 `getChatGPTUser()`가 헤더로 하고 `proxy.ts`는 통과만 시킨다.

## 2. 신원 흐름

| 구성 | 신원을 얻는 곳 | `owner`에 들어가는 값 | 근거 |
|---|---|---|---|
| 현재 Node | `Authorization: Basic` 머리글 | 항상 `"owner"` | `runtime/node/auth.ts:4-17` |
| 현재 Sites | `oai-authenticated-user-id`, `oai-authenticated-user-email` 머리글 | ChatGPT 사용자 ID | `app/chatgpt-auth.ts:21-40` |
| 목표 Node | 로그인 세션(결정, `interview.md:31`). 세션 쿠키로 PostgreSQL 세션 표를 조회하는 방식은 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 2 로그인·세션 SPEC 계획 단계)이다 | 회원의 사용자 ID. 기존 `"owner"` 데이터는 첫 관리자에게 연결(방법은 OI-10) | `../tech.md` §3.6, `interview.md:31` |

401을 받으면 화면은 "ChatGPT로 로그인" 링크를 보여 준다(`app/notebook.tsx:115`, `features/problems/problem-list.tsx:71`). 이 링크는 Sites 경로라서 Node 런타임에서는 맞지 않는다. 로그인·세션 SPEC에서 런타임별로 나눈다.

## 3. 문제 저장과 revision

| 동작 | 서버 처리 | 충돌 시 |
|---|---|---|
| 생성 | 클라이언트 UUID로 `ON CONFLICT DO NOTHING` 삽입, `revision` 1 | 같은 ID의 행이 아직 수정되지 않았고(`revision` 1) 내용도 같으면 그 행을 200으로 돌려준다. 그 밖에는 409(`runtime/node/notes.ts:74-87`) |
| 수정 | `WHERE owner, id, revision`으로 갱신하고 `revision + 1` | 맞는 행이 없으면 409(`runtime/node/notes.ts:97-101`) |
| 삭제 | `WHERE owner, id, revision`으로 삭제 | 409(`runtime/node/notes.ts:111-114`) |
| 시험에 연결하며 생성 | 트랜잭션 안에서 시험 행을 `FOR UPDATE`로 잠그고, 문제를 넣고, 출제 번호를 `max(position) + 1`로 정해 연결한 뒤 시험의 `revision`을 올린다 | 시험이 없으면 409, 200문제 또는 번호 999에 이르면 409(`runtime/node/notes.ts:46-63`, `:69`) |

화면은 저장 결과로 목록의 해당 항목을 바꾸고(`app/notebook.tsx:329`), 409를 받으면 서버가 보낸 안내 문구를 보여 준다(`app/api-client.ts:13-16`).

## 4. 시험과 출제 순서

1. 화면이 시험을 저장할 때 `noteIds`와 `questionNumbers`를 같은 길이로 보낸다. 출제 번호는 1~999이고 앞 번호보다 커야 한다(`app/study-model.ts:21-22`, `runtime/node/study.ts:84-85`).
2. 서버는 한 트랜잭션에서 시험 행을 넣거나 revision 조건으로 고치고, 수정이면 기존 연결을 모두 지운 뒤 새 연결을 넣는다(`runtime/node/study.ts:90-101`).
3. `(owner, exam_id, position)` 유일 색인이 같은 시험 안의 번호 중복을 막는다(`db/postgres/schema.ts:54`). 연결한 문제나 강의가 없으면 외래 키 위반(23503)으로 409가 된다(`runtime/node/study.ts:104`).
4. 목록을 읽을 때는 읽기 전용 `repeatable read` 트랜잭션에서 강의·시험·연결을 함께 읽고, 연결을 `position` 순으로 시험에 붙인다(`runtime/node/study.ts:31-47`).
5. 복습 화면은 `noteIds` 순서대로 한 문제씩 보여 주며 "출제 N번"을 표시한다. 진행 상태는 저장하지 않는다(`app/exam-review.tsx:15-16`, `:37`).

## 5. 현재 AI 작업 흐름

```mermaid
sequenceDiagram
  participant UI as 도우미 화면
  participant S as /api/assistant 처리기
  participant DB as assistant_drafts
  participant AF as after() 작업
  participant L as LiteLLM
  UI->>S: POST action=send
  S->>S: revision 확인, 진행 중 작업 없음 확인, 명령을 대화에 추가
  S->>DB: 초안 저장, job queued, lease 0
  S->>AF: schedule(run)
  S-->>UI: draft, job queued
  AF->>DB: 다시 읽고 lease 확인
  AF->>DB: job running, lease 4분
  AF->>L: chat/completions, 150초 제한
  L-->>AF: JSON 답변
  AF->>DB: proposal과 답변 저장, job 비움
  loop 패널이 열려 있고 작업이 진행 중이면 2,300ms마다
    UI->>S: GET ?id=초안
    opt lease가 지났으면
      UI->>S: POST action=resume
    end
  end
```

| 단계 | 내용 | 근거 |
|---|---|---|
| 접수 | 대화가 60개 이상이면 거절한다. 작업 `{ token, state: "queued", lease: 0 }`을 초안 JSON에 넣는다 | `runtime/assistant-service.ts:107-114` |
| 예약 | Node는 `after()`, Sites는 요청 안에서 바로 실행 | `runtime/node/assistant.ts:72`, `runtime/sites/assistant.ts:18` |
| 실행 | lease가 남아 있으면 건너뛴다. `running`과 4분 lease를 revision 조건으로 저장한 뒤 생성한다 | `runtime/assistant-service.ts:23-29` |
| 생성 | 시스템 지시, 직전 대화 최대 10개, 원문·초안·명령을 담은 JSON을 보낸다. 사진은 사진 모델이 있을 때만 붙인다. `temperature` 0.2, 응답은 zod로 검증 | `runtime/node/assistant.ts:37-61` |
| 완료 | 답변(최대 4,000자)과 새 초안을 저장하고 작업을 비운다 | `runtime/assistant-service.ts:30-32` |
| 실패 | 작업을 `failed`로 바꾸고 안내 문구를 남긴다. 오류 이름만 로그에 쓴다 | `runtime/assistant-service.ts:33-37` |
| 확인 | 패널이 열려 있고 진행 중일 때만 2,300ms마다 읽고, lease가 지났으면 `resume`을 보낸다 | `app/study-assistant.tsx:122-151` |

알려진 한계: 서버 재시작 뒤 남은 작업을 다시 잡는 과정이 없고, 패널을 닫으면 아무도 `resume`을 보내지 않는다. Pod 종료 유예 시간은 기본 30초라 150초짜리 호출이 끊길 수 있다(`../tech.md` §3.7).

## 6. 일괄 저장(commit)

사용자가 고른 항목만 한 묶음의 SQL로 저장한다(`runtime/assistant-store.ts:60-101`). Node는 `db.begin()` 트랜잭션(`runtime/node/assistant.ts:17-21`), Sites는 D1 `batch`(`runtime/sites/assistant.ts:12`)로 실행한다.

1. 초안 행을 저장 완료 상태로 바꾼다. revision이 다르면 `state`가 NULL이 되어 NOT NULL 제약 위반으로 전체가 되돌아간다(`runtime/assistant-store.ts:68-71`).
2. 고른 강의가 있으면 Markdown 소제목을 블록으로 나눠 `courses`에 넣는다(`runtime/assistant-store.ts:9-25`, `:72-75`).
3. 시험은 기존 시험이면 `revision`만 올리고, 새 시험이면 새로 만든다(`runtime/assistant-store.ts:76-83`).
4. 새 문제를 `notes`에 넣고, 시험이 있으면 다음 출제 번호로 연결한다. 200문제나 번호 999를 넘으면 번호가 NULL이 되어 전체가 되돌아간다(`runtime/assistant-store.ts:84-98`).
5. 실패하면 409와 안내 문구를 돌려주되, 다른 요청이 이미 저장을 끝냈으면 그 결과를 돌려준다(`runtime/assistant-service.ts:97-104`).

PostgreSQL 18에서 이 흐름의 정상 경로(새 시험, 빈자리 있는 기존 시험)와 출제 번호 999 가드(409, 새 행 없음, receipt 없음)를 `runtime/node/assistant.db.test.ts`가 고정한다. SQL 문장 목록과 순서는 DB 없이 `runtime/assistant-store.test.ts`가 고정한다(2026-12-01).

알려진 문제(SPEC-ASSIST-001 범위, 2026-12-01 PostgreSQL 18에서 확인): 서버가 시작된 뒤 drizzle 연결(`getDb()`)이 한 번도 초기화되지 않은 상태에서 commit이 먼저 일어나면, `notes.blank_answers`가 jsonb 배열이 아니라 jsonb 문자열로 저장된다. Node 저장 경로는 `getConnection()`만 쓰는데, postgres.js의 기본 jsonb 직렬화기가 `CAST(? AS jsonb)` 인자를 한 번 더 문자열로 감싸기 때문이다. 직렬화기 본체는 json 타입 정의의 `serialize: x => JSON.stringify(x)`이고(`node_modules/postgres/src/types.js:16-20`, jsonb 3802 포함), 이것을 타입별로 등록하는 곳은 `:205-206`이다. drizzle이 초기화되면 같은 연결의 직렬화기를 값을 그대로 넘기는 함수로 바꾸므로 배열로 저장된다(`node_modules/drizzle-orm/postgres-js/driver.js:21-22`). drizzle로 다시 읽으면 두 경우 모두 배열로 보여 화면에는 드러나지 않고, SQL로 직접 읽을 때만 모양이 다르다(SPEC-INFRA-001 `progress.md` §E.2 M1).

## 7. 목표: 작업 큐 흐름

`interview.md:18`, `:32`의 결정과 `../tech.md` §3.7·§3.8의 권장안을 흐름으로 옮긴 윤곽이다. 권장안인 부분은 그림 안과 아래 목록에 표시했다.

```mermaid
sequenceDiagram
  participant UI as 화면
  participant WEB as 웹 Pod
  participant DB as PostgreSQL
  participant WK as 워커 Pod
  participant L as LiteLLM
  UI->>WEB: 작업 요청
  WEB->>DB: 작업 행 추가(대기), 접수 때 사용량 확인은 권장안
  WEB-->>UI: 접수 응답, AI 호출 없음
  WK->>DB: 작업을 가져가 lease 설정(진행), FOR UPDATE SKIP LOCKED는 권장안
  WK->>L: 생성 요청
  L-->>WK: 결과
  WK->>DB: 결과를 등록 초안으로 저장, 작업 완료
  loop 진행 중 작업이 있을 때만 몇 초마다
    UI->>WEB: 진행 중 작업 확인
  end
  WEB-->>UI: 완료, 토스트와 양 도우미 배지
  Note over WK,DB: 실패하면 재시도 횟수를 늘리고, 한도를 넘으면 실패로 남긴다
```

- 웹은 AI를 호출하지 않는다. LiteLLM을 부르는 쪽은 워커뿐이다(결정, `interview.md:18`).
- 결과는 초안으로만 저장한다(결정, `interview.md:37`, `:59`). 노트·시험·강의에 넣는 일은 지금처럼 사용자의 일괄 저장(§6)이 맡는다.
- 화면은 그대로 두고 확인 방식만 SSE로 바꿀 수 있게 설계한다(결정, `interview.md:39`).
- 다음 세 가지는 권장안 (출처: 2026-11-30 분석 보고, 확정 시점: 로드맵 4 AI 작업 큐 SPEC 계획 단계)이다. 그림의 `FOR UPDATE SKIP LOCKED`로 작업을 가져가는 방식, 접수할 때의 사용량 확인, 확인 로직을 한곳에 모으는 방법(`../tech.md` §3.7, §3.8). 나머지 흐름은 결정이다(`interview.md:18`, `:32`).
- 표 이름, 칸, 재시도 한도, lease 길이, 확인 간격, 사용량 한도(OI-01)는 로드맵 4에서 정한다.

## 8. 화면 상태

| 상태 | 저장 위치 | 근거 |
|---|---|---|
| 문제·시험·강의·용어 목록 | React 상태. 서버 응답으로 바꿔 끼운다 | 문제 `app/notebook.tsx:29`, 시험·강의 `app/notebook.tsx:31`, 용어 `app/glossary.tsx:13`(`useDictionary`) |
| 메인 화면의 현재 화면 | 주소의 해시 | `app/notebook.tsx:142-143` |
| 작성 중인 강의 노트 | 브라우저 `sessionStorage`(같은 탭 안에서만 유지) | `app/lecture-editor.tsx:28-37`, `:119`, `:204` |
| 도우미 대화·원문·사진·초안 | 서버 `assistant_drafts.state`. 다른 기기에서 이어서 연다 | `runtime/assistant-store.ts:44-58` |
| 화면 사이의 갱신 신호 | `window` 사용자 정의 이벤트 | `entry-points.md` §7 |
