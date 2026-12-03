# SPEC-ASSIST-002 진행 기록

## §F Phase 4 Mode Selection

- 등급: NORMAL (`.claude/rules/moai/workflow/task-grading.md`). 화면·기능 개선이고 인증·결제·DB 스키마 변경이 없다(spec.md C-04).
- 경로: 짧은 계획(사용자 승인 완료) → 구현(manager-develop, DDD) → 시험 → 문서. NORMAL 등급과 "빨리 끝내기" 요청에 따라 plan-audit, plan.md, acceptance.md는 만들지 않았다. spec.md의 plan.md·acceptance.md 참조는 비어 있고, 같은 내용은 구현 지시문에 직접 담았다.
- Implementation Kickoff Approval: 2026-12-02, 사용자가 "승인하고 끝까지 진행"을 선택했다.
- 앞선 manager-spec 위임(ad80492bb2fb7a264)은 spec.md만 쓰고 보고 없이 오케스트레이터가 중단했다(1시간 넘게 지연, NORMAL 등급에는 불필요).

### Input parameters

| 항목 | 값 |
|---|---|
| tier | M (spec.md frontmatter) |
| scope | 소스 6~7개 + 시험 4~5개 + CHANGELOG |
| domain count | 3 (생성 로직, API 서비스, 도우미 창 화면) |
| language mix | TypeScript/TSX + CSS |
| concurrency benefit | LOW — 계층을 가로지르는 공유 타입이 있는 코딩 작업 |

### Mode evaluation

| mode | 선택 | 이유 |
|---|---|---|
| direct | no | 여러 파일에 걸친 기능 변경 |
| serial | yes | 코딩 중심이고 계층 의존(타입 → 서비스 → 화면)이 있다 |
| fanout | no | 조사형 작업이 아니다 |
| sweep | no | 기계적 일괄 변환이 아니다 |

Decision: serial

Justification: 데이터 모양(표시 칸, 요청 종류)이 생성기·서비스·화면에 모두 걸쳐 있어 병렬로 쪼개면 타입이 어긋날 위험이 크다. 로직 단계(M1)를 먼저 끝내 확인한 뒤 화면 단계(M2)를 이어서 한다. 쓰기 가능한 agent는 한 번에 하나만 돌린다.

## §E.2 Run-phase Evidence

### M1 — 논리 계층 (cycle_type=ddd)

- 기준: `main` @ `f727f3d`, 2026-12-02. 이 증거는 모두 이 실행, 이 트리에서 얻었다.
- 위임 지시에 따라 커밋과 푸시는 하지 않았다. 변경은 작업 트리에만 있다.
- 긴 출력은 `.moai/state/verify/SPEC-ASSIST-002/`에 두었다. `.moai/state`는 git 추적 밖이라 이 경로는 로컬에서만 풀린다.
- 범위: REQ-ASSIST-017·018·019·020·021·022·025·026·027과 REQ-ASSIST-031의 논리 절반(규칙 모드). 화면(REQ-023·024·028·029·030, REQ-031의 화면 절반)은 M2다.

#### E1. 요구사항 PASS/FAIL 표

확인 명령은 `npx vitest run --reporter=verbose`다(최종 트리, `final-vitest-verbose.txt`, exit 0, `Tests  318 passed | 36 skipped (354)`). 시험 이름은 `파일 › "묶음" › "시험"` 순서로 적었고 큰따옴표 안은 실제 이름이다. 줄임표(`…`)는 이름 뒤쪽을 줄였다는 뜻이고, 묶음별 개수는 같은 출력에서 센 값이다. 표의 시험은 모두 통과했다.

| REQ | 상태 | 확인한 시험 |
|---|---|---|
| REQ-ASSIST-017 | PASS | `runtime/assistant-generate.test.ts` › "generateDraft: 요청 종류 (정리하기와 다시 요청)" › "정리하기: 네 칸을 모델 요청 한 번에 모두 보내고, 강의는 반드시 채우게 하며 시험은 비워 둘 수 있게 한다", "organize: 모델에는 고정된 영어 요청문만 보내고, 대화 기록의 버튼 이름은 보내지 않는다" / `app/assistant-modules.test.ts` › "planModules" › "정리하기: 네 모듈을 모두 고르고, 강의가 없고 문제 붙여넣기 원문이 아니면 강의 노트를 반드시 채우게 한다" / `runtime/assistant-service.test.ts` › "send 요청 종류 (정리하기·다시 요청)" › "organize: 요청 문구 없이 보내도 종류를 작업에 저장하고, 대화 기록에는 누른 버튼 이름을 남긴다", "정리하기와 다시 요청 항목은 함께 온 요청 문구를 쓰지 않는다" |
| REQ-ASSIST-018 | PASS | `runtime/assistant-generate.test.ts` › "generateDraft: 정리하기에서 시험 부분만 틀렸을 때" 7개(날짜 형식 오류·시험 부분 누락·객체 아님은 시험을 작업 전 값으로 두고 같은 응답의 강의·문제·용어를 반영, 작업 전 시험 없음, 맞는 시험 반영, 시험이 아닌 부분의 오류는 작업 전체 실패, 직접 입력의 시험 오류는 작업 전체 실패) / "generateDraft: 요청 종류 (정리하기와 다시 요청)" › "정리하기: 네 칸을 모델 요청 한 번에 모두 보내고, …시험은 비워 둘 수 있게 한다"(시험 칸을 반드시 채우게 하지 않음), "정리하기: 모델 지시문은 계정에서 바꾼 것을 그대로 쓰고, …"(시험 지시문에 "do not guess test names or dates"가 남아 있음) / `app/assistant-modules.test.ts` › "모듈 지시문 (D9)" › "시험 지시문은 이름과 날짜를 짐작하지 말라는 규칙을 그대로 둔다" |
| REQ-ASSIST-019 | PASS | `app/assistant-modules.test.ts` › "모듈 지시문 (D9)" › "용어 지시문은 원문에 없는 뜻을 채우고 채움 표시를 켜라고 한다(뜻을 비워 두라는 옛 규칙은 없다)"("copy it as written"·"aiDefinition" 포함, 옛 문구 "leave it empty" 없음), "문제 지시문은 원문에 없는 답을 채우고 채움 표시를 켜라고 한다(답을 비워 두라는 옛 규칙은 없다)"("Copy every answer the source gives into answer or blankAnswers exactly as written"·"aiAnswer"·"aiBlankAnswers" 포함) / `runtime/assistant-generate.test.ts` › "generateDraft: 요청 종류 (정리하기와 다시 요청)" › "정리하기: 모델 지시문은 계정에서 바꾼 것을 그대로 쓰고, 용어·문제 지시문은 원문에 없는 값을 채우고 표시하라고 요청한다" / "generateDraft: AI가 채운 값 표시" › "용어: 원문에 적힌 뜻은 표시하지 않고 원문에 없는 뜻만 표시한다(모델이 거짓으로 보내도). 빈 뜻은 표시하지 않는다", "문제: 모델이 표시를 빠뜨려도 원문에 없는 답은 표시하고, 원문에 있는 답은 표시하지 않는다. 모델이 켠 표시는 유지한다" / "generateDraft" › "고른 칸(용어)의 지시문·결과 모양·지금 값만 보내고, 고르지 않은 칸은 손대지 않는다"(원문에 없는 뜻 "양분 만들기"가 비워지지 않고 표시와 함께 초안에 들어간다) |
| REQ-ASSIST-020 | PASS | `app/assistant-modules.test.ts` › "용어 뜻의 채움 표시" 12개, "문제 답의 채움 표시" 17개(빈 값은 표시 없음, 작업 전 같은 값이면 이전 표시 따르기, 모델이 켠 표시 유지, 공백·문장부호·대소문자·전각 차이, 사용자 글(직접 입력한 요청 문구 포함)에 있는 값, 사진만 보낸 작업은 모델의 표시, 표시 없던 옛 초안은 꺼짐으로 읽기, 빈칸 답은 빈칸마다 따로) / `runtime/assistant-generate.test.ts` › "generateDraft: AI가 채운 값 표시" 6개(그중 "원문 글자 없이 사진만 보낸 작업은 모델이 보낸 표시를 따른다") |
| REQ-ASSIST-021 | PASS | `app/assistant-model.test.ts` › "채움 표시 계약 (모델 결과 틀 · 서버 검증 · 초안 형식)" 4개(문제 답 표시와 용어 뜻 표시는 세 곳이 같은 칸 이름·형식, 값마다 표시 하나, 모델 결과 틀의 칸은 모두 필수이고 기본값 없음) / "normalizeDraft (이전 초안 읽기)" 7개 / "draftAction 보내기" › "채움 표시가 없는 이전 화면의 초안도 통과하고, 빠진 표시는 꺼진 값으로 채운다", "채움 표시가 있는 초안은 표시를 그대로 지킨다", "빈칸 표시 목록은 빈칸 한도(100개)를 넘으면 거절한다" / `runtime/assistant-store.test.ts` › "assistantStore get (이전 초안 읽기)" › "용어 칸과 채움 표시가 없던 때 저장한 초안도 오류 없이 읽고, 표시는 모두 꺼진 값으로 채운다", "표시를 갖춘 초안은 표시를 그대로 읽는다" / `runtime/assistant-generate.test.ts` › "generateDraft: AI가 채운 값 표시" › "모델 결과 틀: 표시 칸은 모두 필수이고 기본값이 없다(용어 뜻 하나, 문제 답 하나와 빈칸마다 하나씩)" |
| REQ-ASSIST-022 | PASS (DB 시험은 Gap) | `runtime/assistant-store.test.ts` › "assistantStore commit: 채움 표시는 초안 상태에만 남는다" 2개("강의·시험·노트·시험 문항·용어사전 문장은 표시가 없는 초안과 똑같고, 표시 이름은 어느 문장에도 없다", "초안 상태(assistant_drafts)에는 표시가 그대로 남는다"), 같은 파일 "assistantStore commit (DB 없음)" 6개(모두 HEAD 때부터 있던 시험이고 SQL 단언은 그대로다. 그중 5개는 고정 자료에만 표시 칸이 생겼다). 모두 가짜 query로 받은 문장을 본다. 실제 DB를 쓰는 `*.db.test.ts` 36개는 건너뛰었다 |
| REQ-ASSIST-025 | PASS | `runtime/assistant-generate.test.ts` › "generateDraft: 요청 종류 (정리하기와 다시 요청)" › "용어만 다시: 용어 칸만 보내고, 강의·문제·시험은 작업 전과 똑같이 남기며 같은 용어의 선택 상태를 지킨다", "강의 노트만 다시: 이미 강의가 있어도 강의 칸만, 반드시 채우게 하는 틀로 보내고 비운 칸은 원문으로 채우며 꺼 둔 선택을 지킨다", "직접 입력: 요청 문구로 칸을 고르는 지금 방식 그대로다", "요청 종류가 없는 작업(이전 작업)은 직접 입력과 같다", "칸은 대화 기록의 말이 아니라 작업에 적힌 요청 종류로 고른다" / `app/assistant-modules.test.ts` › "planModules" › "용어만 다시: 용어 모듈만 고른다", "강의 노트만 다시: 강의 모듈만 고르고, …"(`it.each` 사례 2개), "직접 입력: selectModules와 같은 칸을 고르고, …" / "강의 노트 다시 만들기 (asked)" 2개(원문으로 채우고 꺼 둔 선택 유지, 채울 글이 없으면 작업 전 강의 유지) |
| REQ-ASSIST-026 | PASS | `runtime/assistant-generate.test.ts` › "generateDraft: 문제 답 채우기" 4개(문제 칸만 한 번에 보내고 비어 있던 답·빈칸 답만 채움, 빠진 문제나 빈칸 수가 안 맞는 답은 그 문제를 그대로 두고 작업은 성공, 문제 칸이 목록이 아니면 작업 실패, 지금 문제 목록을 보냄) / `app/assistant-modules.test.ts` › "fillAnswers" 12개(그중 2개는 `it.each` 사례), "hasEmptyAnswers" 8개 / `runtime/assistant-service.test.ts` › "send 요청 종류 (정리하기·다시 요청)" › "문제 답 채우기: 문제가 하나도 없으면 400이고 아무것도 저장하지 않는다", "문제 답 채우기: 모든 답과 빈칸 답이 채워져 있으면 400이고 아무것도 저장하지 않는다", "문제 답 채우기: 고르지 않은 문제의 빈 답이 있으면 받아들인다", "문제 답 채우기: 빈칸 문제의 비어 있는 빈칸 답이 있으면 받아들인다", "채울 빈 답 확인은 보낸 초안의 지금 값으로 한다(카드에서 방금 고친 값 포함)" |
| REQ-ASSIST-027 | PASS | `runtime/assistant-service.test.ts` › "send 요청 종류 (정리하기·다시 요청)" 24개 중 1-13번과 22-24번(종류 저장과 버튼 이름 메시지 4개, 함께 온 요청 문구 무시, 직접 입력은 custom, 종류 없음은 custom, 문구가 빈 직접 입력은 작업을 만들지 않고 거절 4개, 정리하기류는 빈 문구도 통과, 목록 밖 종류 400, generate에 종류가 적힌 작업 전달, 실패한 작업 재시도는 저장된 종류 사용, 종류 없던 옛 작업 재시도). 14-18번은 REQ-026, 19-21번은 보내기 전 확인이다 / "send·resume 작업 (지금 동작)" 3개(작업 모양에 `kind:"custom"`) / `app/assistant-model.test.ts` › "draftAction 보내기" 12개, "요청 종류와 채울 답 확인" 3개 |
| REQ-ASSIST-031 (논리) | PASS | `app/assistant-model.test.ts` › "previewProposal 정리하기 (규칙 모드)" 9개(빈 초안은 강의·`용어: 뜻` 용어·번호 붙은 줄 문제를 표시 없이 만들고, 번호 없는 필기는 문제를 만들지 않고, `문제:`·`답:` 형식을 처리하고, 시험은 받은 값 그대로 두고, 원문이 공백뿐이면 안내하고, 이미 결과가 있으면 받은 proposal을 그대로 돌려준다), "previewProposal 다시 요청 종류 (규칙 모드)" 8개(terms·answers·lecture는 초안을 바꾸지 않고 안내, 원문이 공백뿐이면 원문 안내가 먼저, 종류 없음·custom은 SPEC-ASSIST-001 동작 그대로) / `runtime/assistant-generate.test.ts` › "generateDraft: 규칙 모드와 요청 종류" 6개 / `runtime/sites/assistant.test.ts` › "Sites 규칙 모드 generate" 7개, "규칙 모드: Sites와 Node의 결과가 같다" 8개 |

불변식 행:

| 항목 | 상태 | 근거 |
|---|---|---|
| 기존 시험 유지 | PASS | 변경 전 기준선은 HEAD의 시험 104개 통과·36개 건너뜀이다. 특성 시험 14개를 더하면 118개 통과, 지금은 318개 통과·36개 건너뜀이다(원문 출력은 표 아래). HEAD 시험 중 본문을 고친 것은 21개이고 모두 D9 때문이다(아래 목록) |
| DB 스키마·마이그레이션·저장 SQL 불변 | PASS | `git diff -U0 runtime/assistant-store.ts`가 보여 주는 변경은 `import` 한 줄과 `decode` 정의 하나뿐이다. `db/`·`package.json`·`package-lock.json`에 대한 `git status --short` 출력이 비어 있다(E5) |
| 범위 밖 파일 불변 | PASS | `app/prompt-settings.tsx`, `runtime/node/prompts.ts`, `app/study-assistant.tsx`, `app/study-assistant.css`, `runtime/node/assistant.ts`, `vitest.config.ts`에 대한 `git status --short` 출력이 비어 있다(E5) |
| 새 lint 경고 없음 | PASS | 경고 목록이 시작 전 기준선과 같다(`diff`로 확인) |

기준선과 최종 값의 요약 줄(원문 그대로, 각 파일은 `.moai/state/verify/SPEC-ASSIST-002/`):

```
preflight-vitest.txt   Tests  104 passed | 36 skipped (140)    변경 전, HEAD의 시험만
preserve-vitest.txt    Tests  118 passed | 36 skipped (154)    특성 시험 14개(service 10, generate 4)를 더한 뒤
final-vitest.txt       Tests  318 passed | 36 skipped (354)    지금
```

의도적으로 고친 기존 시험: HEAD의 시험 104개 중 본문을 고친 것은 21개이고 모두 D9(채움 표시) 때문이다. REQ-027 때문에 고친 HEAD 시험은 없다. 나머지 83개는 본문을 고치지 않았다(그중 `selectModules` 시험들은 입력으로 쓰는 공용 고정 자료 `problem`·`term`에 표시 칸이 생겼다).

- 그룹 1, 같은 입력에서 코드가 이제 표시를 함께 돌려주므로 기대 출력에 표시 칸이 생긴 시험 13개:
  - `app/assistant-modules.test.ts` › "parseTerms"에서 고친 2개: "`용어: 뜻` 줄만 읽는다: 목록 기호·번호를 떼고, 뜻이 없으면 비우고, 콜론 없는 줄은 건너뛴다", "같은 용어(대소문자 무시)는 처음 것만 남긴다"(`aiDefinition:false`를 기대).
  - `app/assistant-model.test.ts` › "previewProposal"에서 고친 7개: "응답 문구 3: 번호 붙은 줄을 문제로 나누고, …", "`문제:`·`답:` 형식 원문은 parseProblemPaste 결과를 그대로 쓴다", "쉼표로 나눈 답 수가 빈칸 수와 같으면 …", "`/`가 여러 번이면 …", "빈칸이 100개를 넘는 줄은 스키마 검사에서 떨어져 버려진다", "번호 붙은 줄은 30개까지만 문제로 만든다", "명령에 강의와 문제·시험이 함께 있으면 강의를 만들지 않고 문제로 나눈다". "previewProposal 용어"에서 고친 1개: "명령에 용어 낱말이 있으면 `용어: 뜻` 줄을 terms에 담고 다른 칸은 그대로 둔다". 규칙 모드는 표시를 켜지 않으므로 `aiAnswer:false`, 빈칸마다 `false`, `aiDefinition:false`를 기대한다.
  - `runtime/assistant-generate.test.ts` › "generateDraft"에서 고친 3개: "고른 칸(용어)의 지시문·결과 모양·지금 값만 보내고, 고르지 않은 칸은 손대지 않는다"와 "답이 … 울타리에 싸여 와도 읽는다"(제목의 역따옴표 세 개는 `…`로 줄였다. "광합성"의 뜻 "양분 만들기"가 원문과 요청 문구에 없는 값이라 `aiDefinition:true`를 기대), "문제 칸: 띄어쓰기만 다른 같은 문제면 기존 연결과 선택 상태를 되살리고, 강의 선택 상태도 유지한다"(새로 생긴 빈칸 답 "지구"는 `aiBlankAnswers:[true]`, 새 문제의 답 "답"은 `aiAnswer:true`를 기대).
- 그룹 2, 입력 고정 자료에만 표시 칸이 생긴 시험 8개. `Proposal`에서 표시 칸이 필수가 되어 입력에 칸을 더해야 했고, 단언의 뜻은 그대로다:
  - `app/assistant-model.test.ts` › "previewProposal" › "응답 문구 2: 이미 문제가 있으면 카드 수정 안내와 받은 proposal을 그대로 돌려준다", "previewProposal 용어" › "이미 용어가 있으면 카드 수정 안내와 받은 proposal을 그대로 돌려준다".
  - `runtime/assistant-generate.test.ts` › "generateDraft" › "문제 칸: 지금 초안에 이미 있는 문장은 번호가 있어도 그대로 두고 기존 연결을 유지한다".
  - `runtime/assistant-store.test.ts` › "assistantStore commit (DB 없음)"에서 6개 중 고친 5개: "초안 갱신 → 강의 → 새 시험 → …", "고르지 않은 문제와 강의는 문장에서 빠지고, …", "기존 시험은 revision만 올리고, …", "postgres가 false면 노트의 blank_answers 자리는 CAST 없이 ? 하나다", "용어: 내 사전에 있는 낱말만 확인해 건너뛰고, 새 용어만 덮어쓰기 없이 넣는다"(바뀐 것은 입력 고정 자료 11줄이고 SQL 단언은 그대로다. `git diff -U0`로 제거 11줄·추가 11줄을 확인했고 제거된 줄에 `expect(`나 SQL이 든 것은 없다).
  - `app/assistant-modules.test.ts` 맨 위의 공용 고정 자료 `problem`·`term`(`selectModules` 시험들의 입력).
- 그룹 3, HEAD 시험이 아니라 PRESERVE 때 내가 더한 특성 시험 3개를 REQ-027에 맞춰 고쳤다. `runtime/assistant-service.test.ts`의 HEAD 시험 4개("AI 상태 확인")는 본문을 고치지 않았다(바뀐 곳은 맨 위 가져오기 줄과 맨 뒤에 덧붙인 새 시험뿐이다. `git diff -U0` 헝크 `-1 +1,2`, `-2,0 +4`, `-38,0 +41,357`):
  - "send·resume 작업 (지금 동작)" › "send: 요청 문구를 사용자 메시지로 남기고 작업을 대기(queued, lease 0)로 저장한다"(107줄)와 "resume: 실패한 작업은 같은 작업 값(token)으로 다시 대기시켜 이어서 만든다"(128줄): 작업 모양이 `kind:"custom"`을 갖는다.
  - "send 보내기 전 확인 (지금 동작)" › "요청 문구가 공백뿐인 직접 입력은 400이고 아무것도 저장하지 않는다": 이전의 일반 400("입력 내용과 글자 수를 확인해 주세요.") 대신 "요청 내용을 적어 주세요."를 기대한다(REQ-027: 빈 직접 입력 거절).

#### E2. 전체 시험·타입 검사·린트

최종 트리에서 이 실행으로 얻은 값이다(`git rev-parse --short HEAD` = `f727f3d`).

```
$ npx vitest run
 Test Files  10 passed | 6 skipped (16)
      Tests  318 passed | 36 skipped (354)
exit=0      (final-vitest.txt)

$ npm run typecheck
> next typegen && tsc --noEmit
Generating route types...
✓ Types generated successfully
exit=0      (final-typecheck.txt)

$ npm run lint
✖ 9 problems (0 errors, 9 warnings)
exit=0      (final-lint.txt)
```

시작 전 기준선(`f727f3d`, 변경 전): 시험 `104 passed | 36 skipped (140)`, 타입 검사 exit 0, 린트 `9 warnings` exit 0.

- 린트 경고 9개의 파일·줄·규칙은 기준선과 같다. `diff <(grep -v "^> " final-lint.txt) <(grep -v "^> " preflight-lint.txt)`의 출력은 `22a23`과 `> exit=0` 한 줄뿐이다(기준선 파일 끝에만 `exit=0` 줄을 붙여 두었다). 경고는 `app/glossary.tsx`(1), `app/lecture-editor.tsx`(2), `app/notebook.tsx`(2), `app/study-assistant.tsx`(4)에 있고 모두 이 마일스톤이 바꾸지 않은 화면 파일이다.
- 건너뛴 36개는 `*.db.test.ts` 6개 파일(`runtime/node/assistant` 12, `lecture-drafts` 1, `notes` 8, `prompts` 5, `session` 5, `study` 5)이다. `TEST_DATABASE_URL`이 없고 지시에 따라 DB를 띄우지 않았다.
- 재확인: 아래 변조 확인을 되돌린 뒤(`cmp`가 변조 전 백업본과 같고 sha256 앞 16자리는 `fff304e83063535b`) 같은 트리, 같은 HEAD(`f727f3d`)에서 세 명령을 독립적으로 한 번 더 돌렸다. `npx vitest run`은 exit 0, `Tests  318 passed | 36 skipped (354)`(`recheck-vitest.txt`). `npm run typecheck`는 exit 0(`recheck-typecheck.txt`). `npm run lint`는 exit 0, `✖ 9 problems (0 errors, 9 warnings)`이고 경고 줄 목록이 최종 실행과 같다(`recheck-lint.txt`). 변조 A·B도 다시 돌려 같은 시험이 같은 방식으로 실패했다(`recheck-mutation-a-vitest.txt` `1 failed | 95 passed (96)`, `recheck-mutation-b-vitest.txt` `2 failed | 94 passed (96)`).

경과 기록: 이 절의 전체 시험은 세 번 돌렸고, 값이 달라진 곳을 숨기지 않는다.

- 첫 전체 실행은 `Tests  314 passed | 36 skipped (350)`이었다.
- 그 뒤 REQ-019의 "원문에 적힌 값은 그대로 옮기라"는 문구를 고정하는 `expect` 두 줄을 `app/assistant-modules.test.ts`의 "모듈 지시문 (D9)" 시험 두 개에 더하고 다시 돌렸다. 값은 같았다(314). 운영 코드는 바뀌지 않았다.
- 줄별 적용 범위를 보다가 `fillAnswers`의 "채울 빈칸이 없는 후보" 분기와 강의 노트 다시 만들기의 "채울 글이 없으면 작업 전 강의를 그대로 둔다" 분기에 시험이 없다는 것을 알았다. 시험 4개(`fillAnswers`의 `it.each` 사례 2개, "강의 노트 다시 만들기 (asked)" 2개)를 더했고, 위의 318이 그 뒤의 최종 값이다. 운영 코드는 바뀌지 않았다.

변조 확인(새로 더한 시험 4개가 실제로 실패할 수 있는지): `app/assistant-modules.ts`의 한 곳씩을 임시로 바꿔 `npx vitest run app/assistant-modules.test.ts`를 돌린 뒤 되돌렸다.

```
변조 A  completeLecture(answer, source) ?? lecture : …  를  ?? null 로
        FAIL  app/assistant-modules.test.ts > 강의 노트 다시 만들기 (asked) > 채울 글이 원문에도 없으면(사진만 보낸 작업) 작업 전 강의를 그대로 둔다
        Tests  1 failed | 95 passed (96)        (mutation-a-vitest.txt)
변조 B  if (!slots.some((slot) => slot.filled)) return entry;  줄을 지움
        FAIL  app/assistant-modules.test.ts > fillAnswers > 채울 빈칸이 없는 후보는 그 문제를 바꾸지 않고 그대로 둔다: 이미 모두 채워진 문제는 …
        FAIL  app/assistant-modules.test.ts > fillAnswers > 채울 빈칸이 없는 후보는 그 문제를 바꾸지 않고 그대로 둔다: 응답의 빈칸 답도 비어 있으면
        Tests  2 failed | 94 passed (96)        (mutation-b-vitest.txt)
복원    변조마다 변조 전 백업본으로 되돌렸고, 끝에서 cmp가 같다고 답했다. sha256 앞 16자리는 변조 전·후·지금 모두 fff304e83063535b
```

#### E3. 건드린 파일의 적용 범위

```
$ npx vitest run --coverage --coverage.include='app/assistant-{modules,model}.ts' --coverage.include='runtime/assistant-{generate,service,store}.ts' --coverage.reportsDirectory=.moai/state/verify/SPEC-ASSIST-002/coverage --coverage.reporter=text --coverage.reporter=json-summary --coverage.thresholds.lines=0 --coverage.thresholds.functions=0 --coverage.thresholds.branches=0 --coverage.thresholds.statements=0
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
All files          |   87.52 |    82.68 |   90.08 |   90.32 |
  ...tant-model.ts |   92.72 |    89.65 |   93.75 |   93.75 | 77-79
  ...nt-modules.ts |   99.43 |    95.26 |     100 |     100 | ...82,185,235-238
  ...t-generate.ts |   98.41 |    95.45 |     100 |     100 | 34,57
  ...nt-service.ts |   61.47 |    56.66 |   56.25 |   68.96 | 52-57,92-120
  ...tant-store.ts |   88.88 |    83.33 |   77.77 |   88.23 | 38-49,58-65
exit=0      (final-coverage.txt, Tests  318 passed | 36 skipped (354))
```

- 범위 지정과 임계값 0은 이 측정 실행에만 쓴 명령줄 값이다. `vitest.config.ts`는 바꾸지 않았다. 설정의 `include`에는 `app/assistant-modules.ts`가 없어서 직접 지정했다.
- 85% 기준(문장): `app/assistant-modules.ts` 99.43, `runtime/assistant-generate.ts` 98.41, `app/assistant-model.ts` 92.72, `runtime/assistant-store.ts` 88.88은 넘었다. `runtime/assistant-service.ts` 61.47은 파일 전체로는 못 미치므로 PASS로 적지 않고 Gap으로 둔다. 못 미치는 줄은 52-57(GET의 목록·상세 읽기)과 92-120(commit의 일괄 저장 분기)이고, 이 마일스톤이 바꾸지 않은 기존 코드이며 DB 시험이 맡는다. `git diff -U0 runtime/assistant-service.ts`의 바뀐 줄(1, 125-129, 133-135)은 모두 적용됐다.
- 줄별 점검: 같은 옵션에서 `--coverage.reporter=json`과 `--coverage.reportsDirectory=.moai/state/verify/SPEC-ASSIST-002/coverage-lines`만 바꿔 한 번 더 돌린 출력(`lines-coverage-run-final.txt`, `Tests  318 passed | 36 skipped (354)`)의 `coverage-final.json`을 읽었다. 문장 단위로 적용되지 않은 줄은 `app/assistant-model.ts` 77-79, `app/assistant-modules.ts` 182, `runtime/assistant-generate.ts` 34, `runtime/assistant-store.ts` 38·41·48·49·58·65다. 분기 단위로는 model 78·89, modules 161·162·181·182·185·235·238, generate 34·57, store 54·58·61·98이 남는다. 이 가운데 HEAD에 같은 줄이 없는 것은 `app/assistant-modules.ts` 161·162와 `runtime/assistant-generate.ts` 57뿐이고, 셋 모두 값이 없을 때를 위한 `?? ""` 대체값 분기다. 나머지는 HEAD에도 같은 줄이 있다(`git show HEAD:<파일>`과 줄 단위로 비교).
- `runtime/sites/assistant.ts`는 설정의 `exclude`(`runtime/sites/**`) 때문에 적용 범위 측정에서 빠진다. 같은 동작을 `runtime/sites/assistant.test.ts` 15개가 검사한다.

#### E4. 경계 검사

```
$ grep -rn "cloudflare:workers\|from \"next" app/assistant-modules.ts app/assistant-model.ts runtime/assistant-generate.ts runtime/assistant-service.ts runtime/assistant-store.ts
(출력 없음)  grep exit=1

$ grep -rnE 'from "(node:|next|cloudflare:|pg|fs|path)' app/assistant-modules.ts app/assistant-model.ts runtime/assistant-generate.ts runtime/assistant-service.ts runtime/assistant-store.ts
(출력 없음)  broad grep exit=1
```

가져오는 모듈 목록(`grep -nE '^import|^export .* from|require\(' …`)은 `zod`와 상대 경로뿐이다. `app/assistant-modules.ts`는 `app/assistant-model.ts`를 가져오지 않으므로 순환이 없다(`app/assistant-modules.ts`는 `zod`, `./glossary-model`, `./note`, `./study-model`만 가져온다).

#### E5. 작업 트리

```
$ git status --short
 M .moai/config/sections/llm.yaml          ← 시작 전부터 있던 변경(건드리지 않음)
 M app/assistant-model.test.ts
 M app/assistant-model.ts
 M app/assistant-modules.test.ts
 M app/assistant-modules.ts
 M runtime/assistant-generate.test.ts
 M runtime/assistant-generate.ts
 M runtime/assistant-service.test.ts
 M runtime/assistant-service.ts
 M runtime/assistant-store.test.ts
 M runtime/assistant-store.ts
 M runtime/sites/assistant.ts
?? .claude/rules/moai/workflow/task-grading.md   ← 시작 전부터 있던 파일(건드리지 않음)
?? .moai/specs/SPEC-ASSIST-002/                  ← 이 SPEC 폴더(progress.md에 이 절만 덧붙임)
?? runtime/sites/assistant.test.ts               ← 새 시험 파일
```

```
$ git diff --stat   (마지막 줄)
 12 files changed, 1992 insertions(+), 123 deletions(-)
```

`git diff --stat`의 12개 파일에는 시작 전부터 있던 `.moai/config/sections/llm.yaml`(10줄 변경, 건드리지 않음)이 들어 있다. 운영 파일 6개의 변경량은 `git diff --shortstat`으로 `6 files changed, 285 insertions(+), 71 deletions(-)`다(`app/assistant-model.ts` 93, `app/assistant-modules.ts` 207, `runtime/assistant-generate.ts` 32, `runtime/assistant-service.ts` 12, `runtime/assistant-store.ts` 10, `runtime/sites/assistant.ts` 2). 기존 시험 파일 5개는 `5 files changed, 1702 insertions(+), 47 deletions(-)`이고, 새 시험 파일 `runtime/sites/assistant.test.ts`(85줄)는 추적 전이라 이 숫자에 없다. `git rev-parse --short HEAD`는 `f727f3d`, 브랜치는 `main`이다.

```
$ git status --short db package.json package-lock.json app/prompt-settings.tsx runtime/node/prompts.ts app/study-assistant.tsx app/study-assistant.css runtime/node/assistant.ts vitest.config.ts
(출력 없음)  exit=0
```

#### E6. RED 출력 (구현 전에 얻은 그대로)

vitest는 타입을 검사하지 않으므로 RED는 실행 시점의 실패다. 요약 줄은 각 파일에서 그대로 옮겼다.

```
red-modules.txt   Tests  65 failed | 27 passed (92)
red-model.txt     Tests  38 failed | 24 passed (62)
red-generate.txt  Tests  26 failed | 45 passed (71)
red-service.txt   Tests  25 failed | 13 passed (38)
red-store.txt     Tests  1 failed | 10 passed (11)
red-sites.txt     Tests  6 failed | 1 passed (7)
```

각 계층의 첫 실패 블록(그대로, 줄여 옮김):

```
 FAIL  runtime/assistant-service.test.ts > send·resume 작업 (지금 동작) > send: 요청 문구를 사용자 메시지로 남기고 작업을 대기(queued, lease 0)로 저장한다
AssertionError: expected { …(3) } to deeply equal { token: Any<String>, …(3) }
- Expected
+ Received
  {
-   "kind": "custom",
    "lease": 0,
    "state": "queued",

 FAIL  runtime/sites/assistant.test.ts > Sites 규칙 모드 generate > 정리하기: 요청 문구 없이 원문의 강의·용어·문제를 기본 규칙으로 정리한다
Expected: "붙여넣은 원문을 기본 규칙으로 정리했어요. 항목을 펼쳐 확인하고 고쳐 주세요."
Received: "붙여넣은 원문에서 초안을 만들었어요. 초안에서 내용과 시험 연결을 확인해 주세요."

 FAIL  runtime/assistant-generate.test.ts > generateDraft > 고른 칸(용어)의 지시문·결과 모양·지금 값만 보내고, 고르지 않은 칸은 손대지 않는다
-     "aiDefinition": true,
      "definition": "양분 만들기",
      "selected": false,

 FAIL  runtime/assistant-store.test.ts > assistantStore get (이전 초안 읽기) > 용어 칸과 채움 표시가 없던 때 저장한 초안도 오류 없이 읽고, 표시는 모두 꺼진 값으로 채운다
-     "aiAnswer": false,
-     "aiBlankAnswers": [
-       false,
```

나머지 두 계층(`red-modules.txt`, `red-model.txt`)의 실패 블록도 파일에 있다. `app/assistant-modules.test.ts`는 아직 없던 `isProblemPaste`·`planModules`·`hasEmptyAnswers`·`fillAnswers` 등으로 실패했고, `app/assistant-model.test.ts`는 `previewProposal`의 채움 표시 칸 누락(`-  "aiAnswer": false`)과 `normalizeDraft` 부재로 실패했다.

RED 출력이 없는 시험: 구현 뒤에 더한 것이 둘 있다. (a) REQ-019 문구를 고정하는 `expect` 두 줄과 (b) 적용 범위 점검으로 더한 시험 4개(E2 경과 기록)다. 둘 다 이미 있는 동작을 고정하는 특성 시험이라 처음부터 통과했고, (b)는 변조 확인(E2)으로 실패할 수 있음을 보였다. 그 밖의 계층별 구현은 위 RED 출력을 얻은 뒤에 했다.

#### E7. 막힌 일 보고

없음. 사용자 결정이 빠진 곳은 없었다. 지시문이 여지를 둔 곳에서 고른 값은 아래 "결정"에 적었다.

#### E8. 이 절

M1(논리 계층)의 실행 증거다. `§F`는 건드리지 않았고 `plan.md`·`acceptance.md`는 만들지 않았다.

#### 결정 (지시문이 여지를 둔 곳)

1. 채움 표시는 모델에 보내지 않는다(`part.input`에 표시 칸 없음). 모델이 보내는 표시는 참고만 하고 코드가 다시 정한다.
2. 모델 결과를 읽을 때는 표시 칸이 빠지거나 참·거짓이 아니어도 받는다(`.catch`). 반대로 모델에 보여 주는 JSON 결과 틀에서는 표시 칸을 모두 필수로 두고 기본값을 넣지 않는다(엄격한 `json_schema` 조건). 서버 검증과 초안 형식은 같은 칸 이름에 기본값을 둬서 옛 초안을 받는다.
3. 표시를 정하는 순서는 코드가 정한다: 빈 값은 표시 없음 → 작업 전 초안의 같은 항목에 같은 값이 있으면 그때의 표시(표시 없던 옛 초안은 꺼짐) → 모델이 켰으면 켬 → 원문 글자 없이 사진만 보낸 작업은 모델의 표시 → 사용자 글에 값이 없으면 켬. 같은 값인지 보는 정규화는 NFKC, 소문자, 공백과 유니코드 문장부호(`\p{P}`) 제거다.
4. 규칙 모드 정리하기는 번호가 붙었거나 `문제:`·`답:` 형식인 덩어리만 문제로 만든다. 직접 입력의 규칙 모드처럼 원문 전체를 문제 하나로 만들지 않는다. 시험은 짐작하지 않고 받은 값을 그대로 둔다.
5. 규칙 모드에서 문제·강의·용어 중 하나라도 이미 있는 초안에 정리하기(또는 직접 입력)를 보내면 초안을 그대로 두고 "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요." 안내만 낸다(SPEC-ASSIST-001의 동작 그대로). `terms`·`answers`·`lecture`는 초안 상태와 상관없이 "기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요." 안내만 낸다. 원문이 공백뿐이면 모든 종류에서 원문 안내가 먼저다.
6. 정리하기에서 모델이 시험을 `null`로 보내면(유효한 응답) 작업 전 시험도 `null`로 바뀐다. 작업 전 값을 지키는 경우는 시험 부분이 검증을 통과하지 못했을 때뿐이다(REQ-ASSIST-018이 정한 범위). 이 동작은 SPEC-ASSIST-001에서 네 모듈을 모두 골랐을 때와 같다.
7. 문제 답 채우기(`fillAnswers`)는 응답에서 읽을 수 없는 항목을 건너뛰고, 어느 문제와도 맞지 않는 항목은 버리며, 빈칸 수와 답 개수가 맞지 않는 후보는 그 문제를 작업 전 그대로 둔다. 채울 빈칸이 없는 후보(이미 모두 찬 문제, 후보의 빈칸 답도 빈 문제)도 같은 객체를 그대로 돌려준다. 이 경우들에서 작업은 실패하지 않는다. 응답의 문제 칸이 목록이 아니면 작업이 실패한다.
8. 강의 노트만 다시는 이미 강의가 있어도 반드시 채우게 하는 틀로 보내고, 모델이 비운 제목·소개·내용은 원문으로 채운다. 채울 글이 원문에도 없으면(사진만 보낸 작업) 작업 전 강의를 그대로 둔다("강의 노트 다시 만들기 (asked)" 시험 2개). 꺼 둔 선택(D8)은 지킨다.
9. 서버의 빈 직접 입력 거절은 영수증·진행 중 작업 확인 뒤에 있다. 그래서 낡은 revision이나 진행 중 작업이 있으면 400보다 409가 먼저다. 문제 답 채우기의 빈 답 확인은 저장된 초안이 아니라 보낸 초안(카드에서 방금 고친 값 포함)으로 한다.
10. `normalizeDraft`는 `app/assistant-model.ts`에 두고 저장소가 읽을 때 쓴다. 빈칸 표시 목록을 빈칸 답 수에 맞추고(모자라면 꺼진 값, 넘치면 자름), 던지지 않으며, 받은 값을 바꾸지 않는다. 작업의 `kind`는 있으면 두고 없으면 붙이지 않는다.

#### 한계와 잔여 위험

- 모델 지시문(D9)이 실제 모델에서 의도대로 작동하는지는 보지 못했다. 시험은 가짜 모델로 요청 모양과 응답 반영만 확인한다. 엄격한 `json_schema`를 실제 공급자가 받아들이는지도 계약 시험(JSON 결과 틀의 필수 칸·기본값 없음)까지만 확인했다.
- 실제 PostgreSQL을 쓰는 `*.db.test.ts` 36개는 건너뛰었다(`TEST_DATABASE_URL` 없음, 지시에 따라 DB를 띄우지 않았다). 저장 SQL은 바뀌지 않았고 표시가 저장 문장에 들어가지 않는다는 것은 가짜 query로만 확인했다.
- 운영 빌드(`npm run build`)와 Cloudflare Sites 빌드는 돌리지 않았다. Sites 쪽은 `cloudflare:workers`를 가짜로 바꾼 시험으로 확인했다.
- 원문 글자 없이 사진만 보낸 작업의 판단은 `source`가 비었는지로 한다. 사진과 원문이 함께 있는데 값이 사진에만 보이면 AI가 채운 것으로 표시된다(안전한 쪽이다).
- 값이 아주 짧아 사용자 글에 우연히 들어 있으면(예: 한 글자 답) 모델이 표시를 껐을 때 표시되지 않는다. 문장부호만 있는 값은 사용자 글에서 확인할 수 없으므로 표시된다.
- 규칙 모드 정리하기에서 `문제:`·`답:` 줄이 아닌 `용어: 뜻` 줄과 번호 줄이 겹치면(`1. 가: 나`) 용어와 문제가 모두 만들어질 수 있다. 용어 읽기(`parseTerms`)의 기존 성질이다.
- 화면에서 사용자가 값을 고친 직후에는 `aiBlankAnswers` 길이가 빈칸 수와 어긋날 수 있다. 서버는 이를 오류 없이 받고, 다음에 읽을 때 `normalizeDraft`가 길이를 맞춘다.
- 줄별 적용 범위에서 남은 분기(E3)는 값이 없을 때를 위한 `?? ""` 대체값 세 곳(이 마일스톤의 새 줄)과 HEAD에도 있던 방어용 줄이다. `runtime/assistant-service.ts`는 파일 전체로 61.47%라 85%에 못 미친다. 못 미치는 줄은 이 마일스톤이 바꾸지 않은 읽기와 일괄 저장 분기이고, DB 시험 36개(건너뜀)가 맡는다.
- 화면(`app/study-assistant.tsx`·`app/study-assistant.css`)은 바꾸지 않았고 브라우저에서도 보지 않았다. 화면 쪽 동작은 M2에서 확인한다.
- 시험 4개와 지시문 문구 고정 단언 2줄은 구현 뒤에 더했다(E2 경과 기록, E6). RED 출력이 없고, 변조 확인으로 실패할 수 있음만 보였다.

#### M2에 넘기는 것

화면은 `app/assistant-model.ts`에서만 가져오면 된다(아래 이름은 모두 거기서 다시 내보낸다).

- `requestKinds: readonly ["organize","terms","answers","lecture","custom"]`, `type RequestKind`
- `requestLabels: { organize: "정리하기"; terms: "용어만 다시"; answers: "문제 답 채우기"; lecture: "강의 노트만 다시" }` — `custom` 키는 없다(직접 입력은 사용자가 쓴 문구가 이름표다).
- `hasEmptyAnswers(proposal: { problems: { problem; answer; blankAnswers }[] }): boolean` — `Proposal`을 그대로 넘길 수 있다. 고르지 않은 문제도 센다. 화면은 이것으로 "문제 답 채우기" 항목을 미리 막고 "채울 빈 답이 없어요." 안내를 보인다.
- `normalizeDraft(stored: StoredDraft): Draft`, `type StoredDraft` — 저장소가 읽을 때 쓰므로 서버가 보내는 초안은 이미 정규화돼 있다.
- 표시 칸: `Proposal["problems"][number].aiAnswer: boolean`, `.aiBlankAnswers: boolean[]`, `Proposal["terms"][number].aiDefinition: boolean`.
- 보내기: `draftAction`의 send는 `{ action: "send", id, revision, source, image, proposal, kind?: RequestKind, command?: string }`다. `kind`가 없으면 직접 입력이고, 직접 입력인데 `command`가 비면 400 "요청 내용을 적어 주세요."를 돌려주며 작업을 만들지 않는다. 버튼 종류는 `command`를 보내지 않아도 되고 보내도 무시한다.
- 작업: `Draft["job"]`은 `{ token; state; lease; error?; kind?: RequestKind } | null`이다. 실패한 작업을 다시 시도(resume)하면 저장된 `kind`로 만든다.
- 규칙 모드 막기: 서버는 규칙 모드에서 `terms`·`answers`·`lecture`를 받아도 초안을 그대로 두고 "기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요."를 답으로 남긴다. 화면은 `mode().ai`가 거짓일 때 메뉴를 막고 같은 문구를 보이면 된다.

화면이 표시를 안전하게 읽는 방법:

- 서버가 보낸 초안에서는 표시가 모두 불리언이고 `aiBlankAnswers`의 길이가 빈칸 수와 같다. 그래도 화면은 `item.aiAnswer === true`, `item.aiBlankAnswers?.[i] === true`, `term.aiDefinition === true`처럼 읽는 편이 안전하다. 화면에서 고친 직후에는 길이가 어긋날 수 있기 때문이다.
- 사용자가 값을 고치면 그 값의 표시만 끈다(REQ-ASSIST-023). 문제 글을 고쳐 빈칸 수가 바뀌면 `aiBlankAnswers`도 새 빈칸 수에 맞춰 늘리거나 줄인다(지금 화면은 `blankAnswers`만 맞춘다). 표시를 갖지 않은 새 항목을 화면에서 만들면 `aiAnswer:false`, `aiBlankAnswers:[]`(빈칸이 있으면 빈칸 수만큼 `false`), `aiDefinition:false`로 둔다.
- 지금 화면은 `kind` 없이 `command`만 보내므로 계속 직접 입력으로 처리된다. 화면의 편집은 `change({...})` 부분 갱신이라 표시 칸이 그대로 따라간다. `npm run typecheck`는 화면 파일을 고치지 않은 채 통과한다(화면 쪽 컴파일 수정은 필요하지 않았다).

### M2 — 화면 (cycle_type=ddd)

- 기준: `main` @ `f727f3d`. 전체 시험·린트·타입 검사·빌드는 2026-12-02 21:00~21:01에, 마무리 확인(경계 검사, 변조 확인, D2 문구 대조, 키보드 확인, 작업 트리 재확인)은 2026-12-03 오전에 얻었다. 최종 일괄(`m2-final-typecheck.txt`, 21:00:33) 뒤에 바뀐 소스 파일은 없다. 2026-12-03 오전에 다시 확인했다: `find app runtime db test -newer m2-final-typecheck.txt -type f`는 아무것도 내지 않았고, `git ls-files`로 본 추적 파일 가운데 더 새로운 것도 없다. 루트에서 더 새로운 것은 `.git` 내부와, git이 무시하는 `dist`, `.next`, `coverage`, `next-env.d.ts`뿐이다(`git check-ignore -v`로 확인). 이 증거는 모두 이 실행, 이 트리에서 얻었다.
- 위임 지시에 따라 커밋, 스테이징, 푸시를 하지 않았다. 변경은 작업 트리에만 있다(E5).
- 긴 출력은 `.moai/state/verify/SPEC-ASSIST-002/`에 `m2-` 접두사로 두었다(61개). `.moai/state`는 git 추적 밖이라 이 경로는 로컬에서만 풀린다. M1이 둔 파일(접두사 없는 36개)은 지우거나 고치지 않았다.
- 범위: REQ-ASSIST-023·024·028·029·030과 REQ-ASSIST-031의 화면 절반. M1이 끝낸 REQ-ASSIST-017~022·025~027과 031의 논리 절반은 다시 구현하지 않았다.
- 바꾼 파일(모두 쓰기 허용 목록 안): `app/study-assistant.tsx`와 `app/study-assistant.css`(다시 씀), 새 파일 `app/assistant-view-model.ts`와 `app/assistant-view-model.test.ts`(순수 모듈과 시험 166개), 새 파일 `app/assistant-result.tsx`(결과 목록을 맡은 작은 컴포넌트, 결정 2), `CHANGELOG.md`, `README.md`, 이 절. 최종 sha256 앞 16자: `assistant-view-model.ts` `8646be3752307fa3`, `assistant-view-model.test.ts` `5581770e23444469`, `assistant-result.tsx` `0857829c3bd51b49`, `study-assistant.tsx` `d998b3f5b5a1c399`, `study-assistant.css` `33a98c7a2c502ce4`.
- 화면 확인은 세 가지다. 실제 `StudyAssistant`를 올린 페이지를 헤드리스 크롬 158(`HeadlessChrome/158.0.8127.18`)에서 연 확인 두 벌(실제 마우스와 Esc 키를 쓴 `m2-browser-check.txt` 93개, 실제 Tab·Space·Enter 키를 쓴 `m2-browser-check-keyboard.txt` 15개)과 서버 렌더 마크업 확인(`m2-render-check.txt` 27개)이다. 브라우저 확인에서 `/api/*`는 손으로 쓴 가짜 서버가 받는다(`m2-browser-page.harness.txt`). 실제 서버·모델·DB는 쓰지 않았다(지시에 따라 DB를 띄우지 않았고, 서버 계약은 M1의 시험이 맡는다).

#### E1. 요구사항 PASS/FAIL 표

단위 시험 확인 명령은 `npx vitest run app/assistant-view-model.test.ts --reporter=verbose`다(최종 트리, `m2-final-vitest-verbose.txt`, exit 0, `Tests  166 passed (166)`). 시험 이름은 `파일 › "묶음" › "시험"` 순서로 적었고 큰따옴표 안은 실제 이름이다. 묶음별 개수는 같은 출력에서 센 값이다(54+45+13+13+10+6+6+4+4+4+4+3 = 166). 브라우저·렌더 확인 이름은 해당 결과 파일의 PASS 줄 그대로다. 표의 시험과 확인은 모두 통과했다. 브라우저에서 확인하지 않은 것은 "STATIC"으로 따로 적었다.

| REQ | 상태 | 확인한 것 |
|---|---|---|
| REQ-ASSIST-023 | PASS | 단위: `app/assistant-view-model.test.ts` › "배지" 13개(순서는 "AI가 채움, 이미 있는 용어, 확인 필요", 빈칸 답이 하나라도 켜져 있으면 문제에 "AI가 채움"을 한 번만), › "값을 고치면 AI가 채움 표시가 꺼진다" 13개(뜻·답·빈칸 답은 고친 그 값의 표시만 끄고, 빈칸 수가 바뀌면 지워지는 빈칸 답과 표시를 함께 끄고, 낱말·선택·기존 문제 연결은 표시를 건드리지 않는다), › "AI가 채운 값 읽기" 4개(표시 칸이 없는 옛 초안은 모두 꺼진 값으로 읽는다). 브라우저: "용어 줄을 펼치면 aria-expanded=true이고 편집 칸이 보이며 'AI가 채움'이 칸 옆에도 있다", "뜻을 고치면 그 칸의 'AI가 채움' 표시가 줄·칸 모두에서 사라진다", "AI가 채운 값 개수 안내가 3개에서 2개로 줄어든다", "배지 글자 대비가 모두 4.5:1 이상"(ai 7.88, check 7.88, known 12.28), "배지는 글자로 구분된다", "채움 표시 칸이 없는 옛 초안도 던지지 않고 결과로 열리고 …". 저장 전에 고치거나 선택을 해제하기: 줄을 펼쳐 고치는 것은 위 확인, 선택 상자는 키보드 확인 "Space로 선택 상자가 켜지고 '선택한 N개' 숫자가 하나 늘며, 다시 누르면 꺼지고 원래 숫자로 돌아온다" |
| REQ-ASSIST-024 | PASS | 단위: › "다시 요청 메뉴" 10개(네 항목과 고정 순서, 항목마다 한 줄 안내, 규칙 모드와 AI 꺼짐은 메뉴 전체 막기, 규칙 모드 안내가 AI 꺼짐 안내보다 먼저, 채울 빈 답이 없으면 "문제 답 채우기"만 이유를 달아 막기, 고르지 않은 문제의 빈 답도 채울 대상으로 세기, 요청 내용이 빈 직접 입력은 이유 보이기). 브라우저: "다시 요청 단추는 결과에서만, 처음엔 접힘(aria-expanded=false)", "메뉴 항목 순서: 용어만 다시, 문제 답 채우기, 강의 노트만 다시, 직접 입력", "Esc(실제 키): 목록만 닫히고 서랍은 열려 있고 초점이 '다시 요청'으로 돌아온다", 직접 입력 칸(열림·빈 칸일 때 잠김과 이유·적으면 켜짐·Esc로 칸만 닫힘·적던 문구 유지), "직접 입력 보내기: kind=custom + 다듬은 command", "용어만 다시: kind=terms이고 command가 없다", "입력: 다시 요청 메뉴·탭·예시 칩이 없다". 키보드 확인: "Enter로 다시 요청 목록이 열리고 … 다음 Tab이 첫 항목 '용어만 다시'로 간다", "Tab을 세 번 더 누르면 네 번째 항목 '직접 입력'에 닿는다", "첫 항목에서 Enter를 누르면 kind=terms 요청이 가고 command는 없다". `empty` 상태의 조용한 "직접 입력" 단추는 결정 7과 한계 11에 적었다 |
| REQ-ASSIST-028 | PASS | 단위: › "화면 상태: 하나의 제목과 하나의 주 버튼" 54개(여덟 상태마다 제목·보조 문장·주 단추·이유 문구, "우선순위: 위에서부터 처음 맞는 것이 이긴다", "저장 버튼을 막는 이유는 정해진 순서로 하나만 보인다", `saved`의 "강의 노트 1개, 문제 3개, 용어 8개를 저장했어요."와 건너뛴 용어 문장). D2 표 문구 대조 `m2-final-d2-check.txt`: 한글 조각 33개 가운데 30개가 `app/assistant-view-model.ts`에 글자 그대로 있고, 없는 3개("개, 문제", "개, 용어", "개를 저장했어요.")는 `saved` 예시 문장의 조각이라 소스에서는 개수를 끼워 넣는 코드로 나뉘어 있다. 같은 문장은 위 단위 시험이 글자 그대로 단언한다. 브라우저: 여덟 상태(입력, 작업 중, 결과, 저장함, 실패, 빈 결과, AI 꺼짐, 사진만)를 모두 화면에 띄워 제목·보조 문장·주 단추를 읽었다("입력: 제목·보조 문장이 D2 문구와 같다", "실패: 보조 문장이 job.error이고 주 단추 '다시 시도'", "빈 결과: 보조 문장·주 단추 '다시 정리하기'(켜짐)·마지막 답 메모", "AI 꺼짐: 보조 문장과 주 단추 '다시 확인'", "사진만: 보조 문장과 주 단추 '글자 직접 입력하기'" 등), "작업 중: 문구·주 단추 없음", "제목 영역은 aria-live=polite이고 화면에 계속 있다", "결과: 주 단추 '선택한 6개 저장하기'. 뜻이 빈 용어(스레드)가 골라져 있어 잠기고 이유 문구가 aria-describedby로 이어진다" |
| REQ-ASSIST-029 | PASS | 단위: › "행 요약" 6개, › "시험 연결 선택" 4개, › "강의 노트와 시험 고치기" 3개, › "countItems" 4개, › "화면 상태" › "result"(제목의 개수, AI가 채운 값 안내, 저장 단추의 선택 개수), › "요청 본문" 6개. 서버 렌더(`m2-render-check.txt`, 마크업 구조만 봄): "묶음 제목 4개(강의 노트·용어·문제·시험)", "묶음 개수 표시가 4곳(1개·3개·3개·1개)", "체크박스는 일곱 개(시험 줄은 고르지 않는다)", "펼침 단추 8개 모두 aria-expanded=false". 브라우저: "결과: 묶음 제목(강의 노트·용어·문제·시험) 4개", "결과: 처음에는 모든 줄이 접혀 있다(편집 칸 안 보임)", "아래 주 단추 막대가 화면 맨 아래에 붙어 있다", "저장하기: action=commit 요청이 가고(고친 뜻이 실려 있고) '저장했어요' 화면이 된다", "입력: 다시 요청 메뉴·탭·예시 칩이 없다". 탭과 자동 전환 코드가 없다는 것은 E4의 grep |
| REQ-ASSIST-030 | PASS (읽기 프로그램 낭독은 Gap) | 브라우저(실제 마우스·키보드 입력, CDP): "제목 영역은 aria-live=polite이고 화면에 계속 있다", "작업 중으로 바뀌어도 초점이 제목 영역(.sheep-lead)으로 옮겨진다", "Esc(실제 키): 목록만 닫히고 … 초점이 '다시 요청'으로 돌아온다", "눌러지는 것(단추·요약·선택·줄·입력칸)이 모두 44x44px 이상", "닫기 단추가 44x44px", "메뉴 항목 높이가 48px 이상", "움직임 줄이기를 켜지 않았을 때만 전환이 있다(no-preference → 속성마다 0.15s)", "움직임 줄이기를 켜면 줄·단추 전환이 없다(0s)", "서랍 안에 CSS 애니메이션이 없다". 키보드 확인(15개): "결과 화면(줄이 접힌 채): Tab 순서가 문서 순서(읽는 순서)와 같고 빠진 요소가 없다"(22개), "입력 화면: …"(4개), "키보드로 닿은 모든 요소에 초점 고리(윤곽선 2px 이상)가 보인다"(계산된 `outline`이 모두 `solid 3px rgb(220, 113, 51)`, 전역 규칙 `app/globals.css:29`의 `:focus-visible`이고 새 CSS에 `outline: none`은 0개), "마지막 다음 Tab은 … 서랍 뒤 화면 요소로 새지 않는다", "Enter로 줄이 펼쳐지고 … 다음 Tab이 편집 칸 안으로 들어간다", "접힌 원문(요약 줄)에서 Enter를 누르면 펼쳐지고 다음 Tab이 안쪽 글 칸으로 간다". STATIC — 브라우저에서 확인하지 않음: 화면 읽기 프로그램이 제목 변경을 실제로 읽어 주는지(속성과 계속 화면에 있다는 것까지만 확인) |
| REQ-ASSIST-031 (화면) | PASS | 단위: › "다시 요청 메뉴" › "규칙 모드에서는 메뉴 전체를 막고 직접 고치라고 안내한다", "규칙 모드 안내가 AI 꺼짐 안내보다 먼저다", › "화면 상태" › "input" › "규칙 모드에서는 AI 꺼짐 표시가 있어도 무시한다", › "modeLabel" 4개. 브라우저: "기본 정리 모드: 칩 '기본 정리 모드', 다시 요청은 잠기고 안내 문구가 보인다", "기본 정리 모드 입력: 칩 '기본 정리 모드'". 안내 문구는 spec.md REQ-ASSIST-031의 문구와 글자 그대로 같다("기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.", `app/assistant-view-model.ts:16`) |

불변식 행:

| 항목 | 상태 | 근거 |
|---|---|---|
| C-03 새 의존성·시험 도구 없음 | PASS | `package.json`, `package-lock.json`, `vitest.config.ts`는 `git status`에 나타나지 않는다(E5). 브라우저 확인은 이미 설치된 `node_modules/.bin/esbuild`와 저장소 밖 헤드리스 크롬을 스크래치에서 썼고, 저장소에는 어떤 도구도 더하지 않았다 |
| C-09 `AssistantResume`와 세 이벤트 | PASS (보내는 시점은 코드 대조, 한계 8) | E4: 내보내는 이름 둘(`AssistantResume`, 기본 `StudyAssistant`)과 이벤트 `assistant-open`·`assistant-updated`·`assistant-committed`의 이름·`detail`·보내고 받는 줄 수(옛 5, 새 5)가 같고, 소비하는 세 곳(`app/layout.tsx:3`, `app/app-shell.tsx:6`, `app/notebook.tsx:16`)은 바뀌지 않았다. 브라우저: "assistant-open 이벤트(detail=id)로 지정한 대화가 열린다" |
| C-11 DDD | PASS | E6: 특성 시험 33개를 먼저 통과시키고(PRESERVE), 새 동작은 시험을 먼저 쓰고 RED 출력을 남긴 뒤 구현했다(IMPROVE) |
| D12 서랍 파일만 바꿈 | PASS | E5: 내 첫 산출물 이후 바뀐 추적 파일 7개가 모두 쓰기 허용 목록 안이다. 홈·문제 목록·강의·용어사전 화면과 `app/globals.css`는 그대로다 |
| 기존 시험 보존 | PASS | 기준선 `Tests  318 passed \| 36 skipped (354)`(`m2-preflight-vitest.txt`) → 지금 `Tests  484 passed \| 36 skipped (520)`(`m2-final-vitest.txt`). 시험 파일 +1개, 시험 +166개. 기존 시험 파일은 고치지 않았다(E5의 `older` 판정) |
| 린트 새 경고 없음 | PASS | 경고 9개 → 8개(`m2-preflight-lint.txt` → `m2-final-lint.txt`). 줄어든 것은 `app/study-assistant.tsx`의 `<img>` 경고 4개 → 3개(옛 인사말 이미지가 화면에서 없어짐)이고 나머지 5개(`app/glossary.tsx` 1, `app/lecture-editor.tsx` 2, `app/notebook.tsx` 2)는 그대로다. 새 `eslint-disable` 주석은 없다(옛 1, 새 1: 같은 기존 줄) |
| 빌드 | PASS | `npm run build:node` exit 0, `npm run build` exit 0, 두 빌드 뒤 `npm run typecheck` exit 0(E2). M1이 한계에 적은 "운영 빌드(`npm run build`)와 Cloudflare Sites 빌드는 돌리지 않았다" 가운데 빌드 부분을 닫는다. `cloudflare:workers` 런타임에서 실제로 실행해 보지는 않았다 |

#### E2. 전체 시험·타입 검사·린트·빌드

최종 트리에서 이 실행으로 얻은 값이다(`git rev-parse --short HEAD` = `f727f3d`, 2026-12-02 21:00~21:01).

```
$ npm run typecheck
> next typegen && tsc --noEmit
✓ Types generated successfully
exitcode=0      (m2-final-typecheck.txt)

$ npm run lint
> eslint . --ignore-pattern dist --ignore-pattern .next --max-warnings 9
✖ 8 problems (0 errors, 8 warnings)
exitcode=0      (m2-final-lint.txt)

$ npx vitest run
 Test Files  11 passed | 6 skipped (17)
      Tests  484 passed | 36 skipped (520)
exitcode=0      (m2-final-vitest.txt)

$ npm run build:node
✓ Compiled successfully in 2.3s
✓ Generating static pages using 11 workers (4/4) in 649ms
exitcode=0      (m2-final-build-node.txt)

$ npm run build
[5/5] build ssr environment...
  Generated standalone output in dist/standalone/
exitcode=0      (m2-final-build-sites.txt)

$ npm run typecheck      # 두 빌드 뒤에 Next 형식 생성 파일을 되돌리려고 다시 실행(2026-12-03 09:50)
✓ Types generated successfully
exitcode=0      (m2-final-typecheck-after-builds.txt)
```

시작 전 기준선(`f727f3d` + M1 변경, 내 변경 전): 시험 `Test Files  10 passed | 6 skipped (16)`, `Tests  318 passed | 36 skipped (354)`, 타입 검사 exit 0, 린트 `9 warnings`(`m2-preflight-*.txt`).

- 린트 경고 8개 가운데 5개(`app/glossary.tsx` 1, `app/lecture-editor.tsx` 2, `app/notebook.tsx` 2)는 기준선과 같다. 달라진 것은 `app/study-assistant.tsx`의 `<img>` 경고(`@next/next/no-img-element`)뿐이다: 기준선 4개(33·319·328·385줄) → 지금 3개(36·408·420줄). 기준선 385줄은 옛 인사말 이미지(78px, `.sheep-greeting`)라 새 화면에서 없어졌고, 나머지 셋(도우미 단추, 도움받기 단추, 머리글 아이콘 42px → 36px)은 기준선에도 있던 `<img>`가 줄만 옮겨진 것이다. 새 종류의 경고는 없다.
- 건너뛴 36개는 M1과 같은 `*.db.test.ts` 6개 파일이다. `TEST_DATABASE_URL`이 없고 지시에 따라 DB를 띄우지 않았다.
- 두 빌드 뒤에 새로워진 루트 항목은 `dist`(폴더 수정 21:01:28), `.next`(21:01:16), `next-env.d.ts`이고 모두 `.gitignore` 대상이다(`git check-ignore -v`로 확인). 추적 파일은 바뀌지 않았다(E5). `.vinext` 폴더는 이 저장소에 없다. `npm run build`는 이 환경에서 vinext 경로를 탔다(`m2-final-build-sites.txt` 4줄 `site-creator-vinext-starter@0.1.0 build`, 7줄 `[vinext] Tip: …`).
- `npm run build`(vinext) 출력에는 Vite·RSC·vinext 플러그인의 `[SOURCEMAP_BROKEN]` 경고와 `node_modules/vinext/…`를 가리키는 `[INEFFECTIVE_DYNAMIC_IMPORT]` 경고가 있다(종료 코드 0). 경고에 `app/` 파일 이름은 나오지 않고(내 파일은 번들 크기 줄에만 나온다), `npm run build:node` 출력에는 경고가 없다. 기준선 빌드가 없어 이 경고가 M2 이전에도 있었는지는 확인하지 못했다(한계 14).

#### E3. 건드린 파일의 적용 범위

확인 명령은 `npx vitest run app/assistant-view-model.test.ts --coverage`(대상은 `app/assistant-view-model.ts` 하나, `m2-final-coverage.txt`, exit 0)다.

```
Statements   : 100% ( 150/150 )
Branches     : 100% ( 170/170 )
Functions    : 100% ( 65/65 )
Lines        : 100% ( 107/107 )
```

- 처음 측정에서 분기 한 줄(`editProblemText`의 `?? ""` 대체값)이 비어 있었고, 시험 한 개를 더해 닫았다. 이 시험이 실제로 실패할 수 있는지는 변조로 확인했다(E6).
- `app/study-assistant.tsx`, `app/assistant-result.tsx`, `app/study-assistant.css`에는 줄 단위 적용 범위 수치가 없다. DOM 시험 도구를 더할 수 없고(C-03) vitest가 `{app,runtime,db}/**/*.test.ts`만 node 환경에서 돌리기 때문이다. 그 자리는 위의 브라우저 확인 108개(93+15)와 렌더 확인 27개가 대신하지만, 줄 단위 수치와 같은 증거는 아니다(한계 6).

#### E4. 경계 검사

명령과 출력은 `m2-final-static.txt`(스크립트 `m2-final-static.script.txt`)에 있다. 일치가 없어야 하는 검사는 `grep_exit=1`이다.

- 순수 모듈 경계: `grep -nE 'from "(react|next|lucide)|document\.|window\.|HTMLElement|navigator\.' app/assistant-view-model.ts` → 일치 없음. 가져오는 곳은 `./assistant-model`, `./glossary-model`, `./note` 세 곳뿐이다. 가져다 쓰는 곳(Ca)은 `app/study-assistant.tsx`, `app/assistant-result.tsx`와 시험 파일이다(결합 지표 I = Ce/(Ca+Ce) = 3/(2+3) = 0.6, 운영 코드 기준).
- 없애기로 한 것: `grep -nE 'setTab|data-tab|suggestions|exampleOpen|예시 원문 넣기'`를 새 화면 세 파일에 돌렸을 때 일치 없음. `.sheep-greeting`은 마크업 어디에도 없다(`grep -rn sheep-greeting app` 0건).
- 유니코드 이스케이프: 새로 쓴 소스·문서 7개에서 `\uXXXX` 일치 없음(한글은 모두 UTF-8 그대로).
- 이벤트와 내보내기(C-09): 새 파일 30·31·35·84·145·146·214줄, 옛 파일 27·28·32·73·124·125·202줄에서 세 이름과 `detail`이 같고, 보내고 받는 줄은 옛 5개·새 5개다. `AssistantResume`(옛 17줄 → 새 20줄), 기본 `StudyAssistant`(39 → 42)도 같다. 이벤트를 보내는 자리는 옛/새 모두 `accept(result); announceUpdate();` 다음이고 commit일 때만 `assistant-committed`를 보낸다.
- CSS(`m2-final-css-preserve.txt`, 규칙 단위 비교): HEAD 규칙 97개, 새 파일 110개. launcher·toast·탭 막대와 관계된 HEAD 규칙 10개 중 9개는 그대로, 본문이 달라진 것은 0개, 선택자가 사라진 것은 1개다(`.sheep-launcher img, .sheep-greeting img` → `.sheep-launcher img`, 본문 `object-fit:contain;flex-shrink:0;` 그대로, 위 `.sheep-greeting`이 사라진 것 때문). 줄 단위 비교(`m2-final-static.txt`)에서 지워진 launcher 관련 줄 1개가 나온 것이 이 규칙이다.
- `eslint-disable` 주석: 옛 1개, 새 1개(`app/study-assistant.tsx:388`, 기존 `no-img-element` 줄 그대로). `app/assistant-result.tsx`와 `app/assistant-view-model.ts`에는 0개.
- `@MX` 태그(`[AUTO]`, 한국어): `assistant-view-model.ts` NOTE 2, `assistant-result.tsx` NOTE 1, `study-assistant.tsx` NOTE 1. WARN·ANCHOR·TODO는 없다(파일당 한도 이내).
- 크기(단순함 점검): `app/study-assistant.tsx` 502 → 497줄, `app/study-assistant.css` 201 → 300줄(새 화면의 상태·묶음·배지·반응형 규칙), 새 파일 `assistant-view-model.ts` 299줄, `assistant-result.tsx` 154줄, 시험 883줄. `assistant-view-model.ts`가 내보내는 이름 55개 중 37개는 화면 두 파일이 쓰고, 18개는 모듈 안에서만 쓰며, 시험에서만 쓰는 것은 없다.
- 새 CSS의 `outline: none`/`outline: 0`은 0개다(전역 초점 고리를 지우지 않는다).
- 색(D4의 새 색을 만들지 않는다는 규칙, `m2-final-css-colors.txt`): 새 CSS의 16진수 색 12개 중 HEAD의 CSS나 `app/globals.css`에 없는 것은 0개이고, `rgb()`·`rgba()`·`hsl()`·`color-mix()`와 이름 있는 색 값은 쓰지 않았다. HEAD에 없던 사용자 정의 속성은 색이 아닌 간격 값 `--sheep-gutter` 하나다.

#### E5. 작업 트리

명령과 출력은 `m2-final-git.txt`(스크립트 `m2-final-git.script.txt`, 2026-12-03 10:10)다.

- `HEAD=f727f3d branch=main`, 스태시 0개, 스테이징된 파일 0개(`git diff --cached --name-only`). `git status --short`는 추적 파일 수정 16개(그중 `.moai/config/sections/llm.yaml`은 이 작업 밖의 기존 변경이고 나머지는 M1과 내 변경)와 새 항목 6개(`.claude/rules/moai/workflow/task-grading.md`, `.moai/specs/SPEC-ASSIST-002/`, `runtime/sites/assistant.test.ts`, 내가 만든 `app/` 파일 3개)를 보인다. `git diff --stat`의 마지막 줄은 `16 files changed, 2425 insertions(+), 452 deletions(-)`이고, 그중 내가 고친 추적 파일 4개(`app/study-assistant.tsx`, `app/study-assistant.css`, `CHANGELOG.md`, `README.md`)는 `433 insertions(+), 329 deletions(-)`다. 내가 만든 새 파일은 `app/assistant-result.tsx`, `app/assistant-view-model.ts`, `app/assistant-view-model.test.ts`다.
- 내 첫 산출물(`m2-preflight-typecheck.txt`, 2026-12-02 19:51:54)보다 새 파일 스캔: 추적 대상은 7개(`CHANGELOG.md`, `README.md`, `app/assistant-result.tsx`, `app/assistant-view-model.test.ts`, `app/assistant-view-model.ts`, `app/study-assistant.css`, `app/study-assistant.tsx`)로 모두 쓰기 허용 목록 안이다. git이 무시하는 새 파일 8개는 훅 기록(`.moai/evolution/telemetry/usage-2026-12-02.jsonl`, `usage-2026-12-03.jsonl`, `.moai/harness/usage-log.jsonl`, `.moai/lessons-inbox.jsonl`, `.moai/logs/agent-model-audit.jsonl`, `.moai/logs/preedit-session-guard.log`, `.moai/logs/trace-<세션>.jsonl`)과 생성 파일 `next-env.d.ts`다. 이 스캔의 제외 목록은 `.git`, `node_modules`, `.next`, `dist`, `.vinext`, `.wrangler`, `.moai/state`, `.claude/worktrees`, `*.tsbuildinfo`다(`m2-final-git.txt` 43줄).
- 읽기 전용·금지 파일 22개(`.moai/config/sections/llm.yaml`, `.claude/rules/moai/workflow/task-grading.md`, spec.md, 덧붙이기 전의 progress.md, M1의 소스·시험 12개, `app/globals.css`, `package.json`, `package-lock.json`, `vitest.config.ts`, `tsconfig.json`, `next.config.ts`)는 모두 내 첫 산출물보다 오래됐다(`older`). `runtime`, `db`, `.claude/agents`, `.claude/rules`, `.claude/skills`, `.claude/hooks` 아래에서 내 첫 산출물보다 새 파일은 0개다.
- 스캔을 한 번 잘못 했다. 앞 판(`m2-final-git-late-reference.txt`)은 기준 시각을 위임문 사본(20:19)으로 잡아 19:51~20:19 사이의 변경을 놓칠 수 있었다. 기준을 내 첫 산출물로 바꿔 다시 했고, 결과는 위와 같다. 앞 판은 이름을 바꿔 남겼다.

#### E6. DDD 경과와 RED 출력 (구현 전에 얻은 그대로)

ANALYZE: 옛 화면(`git show HEAD:app/study-assistant.tsx`)이 인라인으로 계산하던 값, 소비하는 세 곳, M1이 넘겨 준 계약, D2 표를 읽고 순수 함수 목록을 정했다. PRESERVE: 옛 화면의 계산을 옮긴 값을 특성 시험으로 먼저 고정했다. IMPROVE-1: 새 동작은 시험을 먼저 쓰고 RED를 남긴 뒤 구현했다. IMPROVE-2: 화면과 CSS는 헤드리스 크롬에서 확인하며 고쳤다.

```
PRESERVE  20:06:14  Tests  33 passed (33)                   exitcode=0  (m2-preserve-vitest.txt)
RED 1     20:15:31  Tests  120 failed | 34 passed (154)     exitcode=1  (m2-red-view-model.txt)
GREEN 1   20:17:37  Tests  12 failed | 142 passed (154)     exitcode=1  (m2-green-view-model-1.txt)
RED 2     20:22:03  Tests  12 failed | 153 passed (165)     exitcode=1  (m2-red-view-model-2.txt)
GREEN 2   20:22:12  Tests  165 passed (165)                 exitcode=0  (m2-green-view-model-2.txt)
```

- RED 1의 실패는 모두 아직 없는 함수 때문이다. `TypeError: assistantView is not a function` 35건, `requestMenu` 9건, `problemBadges` 7건, `termBadges` 5건 등이다.
- GREEN 1의 남은 12개는 옛 집계 함수(`uncertainCount` 4, `knownTermCount` 3, `possibleMatchCount` 2, `commitBlocked` 2, `blankTermCount` 1)를 시험하던 특성 시험이다. 새 모듈은 이 집계 함수를 내보내지 않고 기본 함수(`termKnown`, `termBlank`, `answerMissing`, `selectedCount`, `commitReason`)로 바꿨으므로(결정 5), 그 시험을 새 기본 함수로 같은 값을 고정하도록 다시 썼다(묶음 이름은 `특성 고정: 기존 화면의 파생값` 그대로).
- RED 2는 `canSave` 7개와 `canDelete` 5개를 구현 전에 먼저 쓴 것이다(`TypeError: canSave is not a function`, `canDelete is not a function`). GREEN 2에서 165개가 모두 통과했다.
- 시험 한 개(166번째)와 이름 바꾸기 한 건은 RED 출력이 없다. ① 20:22:32에 더한 `editProblemText` › "빈칸 수는 그대로인데 빈칸 답 목록이 짧은 낡은 초안은 모자란 칸을 빈 값으로 채운다"는 적용 범위의 분기 한 줄(E3)을 닫으려고 구현 뒤에 더했다. ② 20:31:11에 `const badge`를 `export const badgeText`로 바꿨다(동작은 그대로, 화면이 같은 문구를 쓰려는 것). 둘 다 시험·타입 검사가 통과했고, ①은 아래 변조 확인으로 실패할 수 있음을 보였다.

변조 확인(166번째 시험이 실제로 실패할 수 있는지): `m2-final-mutation-view-model.txt`. 저장소 파일은 건드리지 않고, 임시 설정(`m2-final-mutation.config.txt`)의 플러그인이 모듈 소스를 메모리에서만 바꾼다. 변조 전후 sha256 앞 16자는 `app/assistant-view-model.ts` `8646be3752307fa3`, 시험 파일 `5581770e23444469`로 같다.

```
(대조) 같은 문자열로 바꾸는 가짜 변조             Tests  166 passed (166)           control_exit=0
(변조) item.blankAnswers[n] ?? "" 의 ?? "" 를 뺌   FAIL  ... > editProblemText > 빈칸 수는 그대로인데 빈칸 답 목록이 짧은 낡은 초안은 모자란 칸을 빈 …
                                                    Tests  1 failed | 165 passed (166)   mutation_exit=1
(대조 다시) 변조 뒤에 또 가짜 변조                 Tests  166 passed (166)           control2_exit=0
```

- 첫 변조 시도는 무효였다(`m2-final-mutation-view-model-attempt1-invalid.txt`). Vitest 5가 변환된 모듈을 기본으로 디스크(`node_modules/.vitest-cache`)에 캐시하는 것을 몰라, 대조 실행이 변조된 캐시를 다시 썼다. 캐시 목록(manifest)이 가리키지 않는 고아 객체 한 개(내가 만든 것)를 확인하고 그것만 지웠고, 일반 설정으로 시험이 166개 모두 통과함을 다시 봤다. 다시 한 시도는 `--no-cache --fsModuleCache=false --fsModuleCachePath=<스크래치>`로 돌려 공유 캐시에 새 파일이 0개임을 확인했다.

화면·CSS(IMPROVE-2): 브라우저 확인을 돌리다 스크린샷 14장(`m2-shot-*.png`)을 직접 보고 CSS 결함 2종을 찾았다. 낡은 CSS에서의 실행은 `checks=90 failed=4`였다(`m2-browser-check-before-css-fix.txt`): 320px·390px에서 "새 대화" 단추 글자가 여러 줄로 꺾이고(`lines` 3과 2), 이유 문구의 한글 낱말이 줄 중간에서 끊겼다("선택을", "주세요."). CSS를 고친 뒤(머리글 단추 `flex-shrink: 0`과 `white-space: nowrap`, 한글 덩어리에 `word-break: keep-all; overflow-wrap: anywhere`) `checks=93 failed=0`이 됐다(`m2-browser-check.txt`). 그 밖에 브라우저 드라이버 쪽 가정이 틀려 FAIL이 난 적이 여러 번 있었고(터치 에뮬레이션, 선택자, 백드롭 클릭, 초점 기대, 전환 시간 분리, 서랍 크기) 그때마다 화면이 아니라 드라이버를 고쳤다.

키보드 확인도 첫 실행은 `checks=14 failed=3`이었고 모두 드라이버 가정 탓이었다(`m2-browser-check-keyboard-attempt1.txt`): 닫힌 `<details>` 안의 글 칸·파일 칸을 "키보드로 닿아야 하는 요소"에 잘못 넣었고, 모달 서랍이 마지막 요소 다음 Tab에서 브라우저 바탕을 한 번 거쳐 처음으로 돌아오는 것을 몰랐다. 고친 점은 `m2-browser-check-keyboard.patch.txt`에 있고, 다시 돌려 `checks=15 failed=0`이다. 첫 실행의 결과 파일은 같은 이름이라 두 번째 실행이 덮어썼다(FAIL 줄은 콘솔 출력을 옮겨 적어 남겼다).

#### E7. 막힌 일 보고

없다. 위임문의 기준선(Section A)이 모두 맞았고, 되돌려 물을 일이 없었다.

#### E8. 이 절

- 이 절은 `progress.md` 맨 끝에 덧붙였다. §F와 M1 절은 한 글자도 바꾸지 않았다(덧붙이기 전 백업과 앞 296줄이 같은지 `cmp`로 확인했다).
- `plan.md`, `acceptance.md`는 만들지 않았고 `spec.md`는 고치지 않았다(수정 시각 2026-12-02 17:49:46 그대로). `status:` 전환(`draft → in-progress`)은 하지 않았다. spec.md를 고칠 수 없고 커밋도 하지 않기 때문이다.
- `CHANGELOG.md`는 `[Unreleased]`에 8줄(Added 6줄, Changed 2줄), `README.md`는 "양 도우미와 LiteLLM" 절에 문단 1개(2줄)를 더했다. 이 파일들의 HEAD 대비 변경 줄은 모두 이 마일스톤에서 더한 것이다(`git diff -U0`로 확인).
- 에이전트·규칙·설정 파일(`.claude/**`, `.moai/config/**`)과 `.moai/research/*`, 다른 SPEC 폴더는 건드리지 않았다(E5).

#### 결정 (지시문이 여지를 둔 곳)

1. 화면이 어떤 상태인지는 순수 함수 `assistantView`가 정한다. D2의 우선순위(저장함 → 작업 중 → 결과 → 실패 → AI 꺼짐 → 사진만 → 빈 결과 → 입력)를 그대로 따르고, 결과가 있는데 작업이 실패했거나 AI가 응답하지 않으면 `result`에 머물며 `role="alert"` 알림과 보조 "다시 시도"/"다시 확인"을 둔다. 문구는 모두 이 모듈에 있다.
2. `app/assistant-result.tsx`를 따로 뒀다. 결과 목록(묶음·줄·배지·펼침, 154줄)을 `study-assistant.tsx`에 넣으면 요청·초점·상태 코드와 섞여 파일이 커지기 때문이다. 상태·요청·초점은 `study-assistant.tsx`, 결과 목록의 그림은 `assistant-result.tsx`가 맡는다. 위임문이 허용한 작은 도우미 파일이다.
3. 저장 단추가 막히는 이유는 정해진 순서로 하나만 보인다(`commitReason`): 선택한 것이 없음 → 초안을 아직 임시 저장하지 않음 → 시험 제목이 비어 있음 → 뜻이 빈 용어가 골라져 있음. 단추는 `disabled={busy || !!primary.reason}`이고 이유 문구는 `aria-describedby`로 단추에 이어진다.
4. 채움 표시의 뜻(REQ-ASSIST-023 해석): 표시는 "AI가 채운 이 값이 아직 그대로"라는 뜻이다. 값을 고치면 그 값의 표시만 끈다. `edit*` 함수만 값 칸을 바꾸고 `patch*`는 값 칸을 바꿀 수 없다(`@MX:NOTE`로 적었다). 표시는 값이 비어 있지 않을 때만 센다. 빈칸 수가 바뀌면 빈칸 답과 모든 표시를 지우고, 빈칸이 새로 생기면 일반 답과 그 표시를 지운다. 빈칸은 100개까지다.
5. 옛 화면이 쓰던 집계 함수는 새 모듈이 내보내지 않는다. 기본 함수 `termKnown`, `termBlank`, `answerMissing`, `selectedCount`, `commitReason`, `countItems`로 바꿨고, 옛 집계를 고정하던 특성 시험 12개를 그에 맞춰 다시 썼다(E6).
6. 실패한 작업의 "다시 시도"는 고친 내용이 있으면 먼저 저장하고 이어서 `resume`한다. 서버가 실패한 작업을 저장된 초안으로 다시 만들기 때문이다(M1 계약). 고친 것이 없으면 `resume`만 보낸다(브라우저: "다시 시도: 고친 게 없으면 바로 resume(id만)", "고친 내용이 있으면 먼저 저장(save)하고 이어서 resume한다").
7. `empty` 상태(요청은 돌았지만 찾은 것이 없음)에는 조용한 "직접 입력" 단추 하나를 둔다. D2 7번 행의 보조 문장("…하고 싶은 일을 직접 적어 보세요")이 입력 칸을 전제하기 때문이다. 네 항목 목록은 결과가 있을 때만 나온다. REQ-ASSIST-024의 "결과가 나오기 전에는 다시 요청 메뉴나 모듈을 고르는 선택지를 보여서는 안 된다"를 이 한 단추까지 막는 뜻으로 읽으면 이 단추를 빼야 한다. 판단이 갈리는 곳이라 한계 11에도 적었다.
8. 초점: 제목 영역 `.sheep-lead`(`tabIndex={-1}`, `aria-live="polite"`)는 항상 화면에 있고 글만 바뀐다. 상태가 바뀌어 초점이 서랍 밖으로 빠지면 제목 영역으로 옮긴다. 서랍을 열면 초점은 닫기 단추가 아니라 제목 영역에 있다. 닫기 단추의 `autoFocus`는 그대로 두었다. 열 때 머리글 단추가 잠깐 잠겨 초점이 빠지고 복구 효과가 제목으로 옮기는 것으로 코드를 읽었으며 따로 실험하지는 않았다.
9. Esc: 열린 다시 요청 목록이나 직접 입력 칸이 있으면 그것만 닫고 초점을 "다시 요청" 단추로 돌린다. 한글 조합 중의 Esc는 건드리지 않는다. 그 밖에는 서랍(`<dialog>`)의 기본 동작이다.
10. 시험 연결 선택 상자는 옛 화면처럼 문제 묶음 안(문제가 있을 때)에만 나온다. `git show HEAD:app/study-assistant.tsx`의 433~444줄이 같은 조건이다.
11. 요청 본문(`sendBody`): `organize`·`terms`·`answers`·`lecture`는 `kind`만 보내고 `command`는 보내지 않는다. `custom`은 `command`와 함께 보낸다. `draftBody`는 `save`와 `commit`을 만든다.
12. CSS: 한글 덩어리에는 `word-break: keep-all; overflow-wrap: anywhere`, "새 대화"에는 `white-space: nowrap`, 아래 단추 막대는 `padding-bottom: max(12px, env(safe-area-inset-bottom))`, 움직임은 `@media (prefers-reduced-motion: no-preference)` 안에서만 둔다. 제목은 `clamp(1.5rem, 5.6vw, 1.75rem)`(22px 이상), 주 단추는 최소 높이 52px, 누르는 곳은 44px 이상, 목록 항목은 48px 이상이다. 새 색은 만들지 않았다(E4).

#### 한계와 잔여 위험

1. 브라우저는 헤드리스 크롬 158 하나이고 기기 크기는 `Emulation`으로 흉내 냈다(320·390·768·1280px). 실제 휴대폰, Safari, Firefox에서는 보지 않았다. 터치는 `pointer: coarse` 규칙(촬영 단추)을 켜는 에뮬레이션뿐이다.
2. STATIC — 브라우저에서 확인하지 않음: `padding-bottom: max(12px, env(safe-area-inset-bottom))`의 `env()` 쪽 값. 헤드리스에서는 안전 영역이 0이라 12px 쪽만 계산된다. 소프트 키보드가 올라올 때 아래 막대의 위치도 보지 않았다.
3. STATIC — 화면 읽기 프로그램: `aria-live="polite"` 영역이 계속 화면에 있고 글만 바뀐다는 것(DOM)까지만 확인했다. VoiceOver·TalkBack·NVDA로 실제 낭독을 들어 보지는 않았다.
4. 초점 고리는 계산된 스타일(`solid 3px rgb(220, 113, 51)`)로 확인했고 눈으로 대비를 판정하지는 않았다. 스크린샷 14장은 직접 보고 결함 2종을 찾았지만 디자인 검토를 받은 것은 아니다(D12가 말한 "Toss-app" 같은 단순함은 주관이다).
5. Tab 순서는 줄이 접힌 결과 화면(22개)과 입력 화면(4개)에서만 끝까지 돌렸다. 줄을 펼친 상태와 다시 요청 목록이 열린 상태에서는 일부 이동(편집 칸 진입, 목록 첫 항목, 네 번째 항목)만 확인했다.
6. `app/study-assistant.tsx`, `app/assistant-result.tsx`, CSS에는 줄 단위 적용 범위 수치가 없다(DOM 시험 도구를 더할 수 없다, C-03). 브라우저 확인 108개와 렌더 확인 27개가 그 자리를 대신하지만 같은 증거는 아니다.
7. 가짜 서버로 확인했다. 실제 서버와 실제 모델(LiteLLM)을 거친 끝에서 끝까지 실행은 하지 않았다. 서버 쪽은 M1의 시험이 맡는다. DB 시험은 이번에도 건너뛰었다(36개 skipped).
8. C-09의 이벤트를 보내는 시점은 옛/새 코드를 줄 단위로 대조했을 뿐(같은 함수, 같은 순서) 브라우저에서 `assistant-updated`·`assistant-committed`가 몇 번 나오는지 세지 않았다. `assistant-open` 수신만 브라우저에서 확인했다.
9. 서랍을 열면 초점이 제목 영역에 있고 닫기 단추가 아니다(결정 8). 지시문은 닫기 단추의 `autoFocus` 유지만 말했고, 열 때 초점이 어디에 있어야 하는지는 spec.md에 없다.
10. 시험 연결 칸은 문제가 있을 때만 나온다(옛 화면과 같다, 결정 10). 시험만 있고 문제가 없는 결과에서는 연결할 수 없다. 옛 동작을 지킨 것이라 새 결함은 아니지만 쓰는 사람에게는 빈틈이다.
11. `empty` 상태의 "직접 입력" 단추(결정 7)가 REQ-ASSIST-024의 "결과가 나오기 전" 문구와 어긋나는지는 판단이 갈린다. 어긋난다고 보면 `app/study-assistant.tsx`의 `state === "empty" && mode.ai && …` 블록(453줄 근처) 하나를 빼면 되고, D2 7번 행의 보조 문장도 함께 고쳐야 한다.
12. D2 문구 대조에서 소스에 글자 그대로 없는 조각 3개는 `saved` 예시 문장의 조각이다(E1). 같은 문장은 시험에서 확인한다.
13. 팀에 다른 에이전트(`main`, `assist002-m1`)가 있었고, "내가 시작한 뒤 바뀐 파일"은 파일 수정 시각으로만 가렸다. 같은 내용으로 다시 쓴 파일은 구분하지 못한다. 읽기 전용·금지 파일 22개가 모두 내 시작보다 오래됐다는 것으로 대신했다.
14. `npm run build`(vinext) 출력의 `[SOURCEMAP_BROKEN]`·`[INEFFECTIVE_DYNAMIC_IMPORT]` 경고(E2)가 M2 이전에도 있었는지는 확인하지 못했다. 기준선 빌드를 돌리지 않았고(M1도 빌드를 돌리지 않았다), 경고는 `node_modules`의 플러그인을 가리킨다.

#### 브라우저 확인을 다시 돌리는 법

- 페이지: `m2-browser-page.harness.txt`를 `.tsx`로 복사해 `node_modules/.bin/esbuild <파일> --bundle --platform=browser --format=iife --jsx=automatic --outfile=page.js`로 묶고, `app/globals.css`와 `app/study-assistant.css`를 `<style>`로 넣은 `index.html`이 `page.js`를 부르게 한다. 시나리오는 주소 해시로 고른다: `#input`, `#inputRule`, `#result`(뒤에 `,others`를 붙이면 다른 대화가 있는 모양), `#legacy`, `#resultRule`, `#resultFailed`, `#resultDown`, `#working`, `#failed`, `#saved`, `#empty`, `#aiDown`, `#photoOnly`.
- 드라이버: `m2-browser-check.driver.txt`(마우스·화면·크기·대비·움직임)와 `m2-browser-check-keyboard.driver.txt`(Tab·Space·Enter)는 Node 24의 `WebSocket`으로 헤드리스 크롬을 CDP로 몬다. 환경변수 `SP`(페이지가 있는 폴더의 상위)와 크롬 경로(`CH`, 이 환경에서는 `~/.cache/ms-playwright/chromium_headless_shell-1254/…`), 필요한 라이브러리·한글 글꼴 경로는 이 환경에 맞춘 값이라 다른 곳에서는 고쳐야 한다. 결과는 각각 `m2-browser-check.txt`, `m2-browser-check-keyboard.txt`에 쓴다.
- 새 의존성은 더하지 않았다. `esbuild`는 저장소에 이미 설치된 것이고, 크롬과 글꼴은 저장소 밖에 있다.

#### 다음 단계(동기화)에 넘기는 것

- 코드·문서 변경은 모두 작업 트리에 있고 커밋이 없다. M2가 만든 것은 수정한 추적 파일 4개(`app/study-assistant.tsx`, `app/study-assistant.css`, `CHANGELOG.md`, `README.md`)와 새 파일 3개(`app/assistant-result.tsx`, `app/assistant-view-model.ts`, `app/assistant-view-model.test.ts`)이고, 이 절을 덧붙인 `progress.md`가 있다.
- 문서: `CHANGELOG.md`와 `README.md`는 이 마일스톤에서 고쳤다. SPEC 상태 전환과 `§E.3`·`§E.4` 신호 블록은 쓰지 않았다.
- 판단을 기다리는 것: 한계 9(열 때 초점 위치), 한계 11(`empty`의 "직접 입력" 단추).
