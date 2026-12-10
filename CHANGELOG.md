# 변경 기록

이 저장소의 주요 변경을 적는다. 형식은 Keep a Changelog를 따른다. 아직 버전 번호를 붙인 릴리스는 없다.

## [Unreleased]

### Added

- 관리자가 웹에서 계정별 AI 모델을 정하는 "계정 AI 모델" 화면을 더했다(SPEC-ASSIST-004). 서버 설정 `ADMIN_EMAILS`에 적은 이메일만 관리자이고, 값이 없으면 아무도 관리자가 아니다. 계정별 허용 모델과 기본 모델을 저장하거나 기본값으로 되돌린다. 미니서버(Node.js)에만 있다.
- 로드맵 ① 기반 정리(SPEC-INFRA-001)를 마쳤다. 인수 기준 16개를 모두 통과했다(작업 트리에서 확인한 15개, 첫 push 뒤 CI에서 확인한 1개).
- Vitest 5.1.2와 `@vitest/coverage-v8` 5.1.2로 테스트 환경을 만들었다. 두 패키지는 정확한 판으로 고정했다. 설정은 Sites 빌드 설정을 불러오지 않는 독립 파일 `vitest.config.ts`이고, 공통 준비 코드는 `test/`에 있다.
- 테스트 명령을 더했다. `npm test`는 DB 없이 돌고, `TEST_DATABASE_URL`이 없으면 DB 테스트를 건너뛴다는 경고를 한 번 보인다. `npm run test:coverage`는 커버리지를 함께 재고, `npm run test:db`는 일회용 PostgreSQL 18 컨테이너를 띄워 DB 테스트까지 돌린다.
- 지금 동작을 고정하는 테스트 6개 파일, 51개를 더했다.
  - DB 없이 도는 테스트: 문제 붙여넣기 분리와 빈칸 답 검사(`app/note.test.ts`), 양 도우미 규칙 모드(`app/assistant-model.test.ts`), 일괄 저장이 만드는 SQL 문장 목록(`runtime/assistant-store.test.ts`)
  - PostgreSQL 18에서 도는 테스트: 문제 수정·삭제의 revision 409 흐름(`runtime/node/notes.db.test.ts`), 시험 출제 번호 검사(`runtime/node/study.db.test.ts`), 양 도우미 일괄 저장(`runtime/node/assistant.db.test.ts`)
- `scripts/test-db.sh`를 더했다. 일회용 `postgres:18-bookworm` 컨테이너를 `127.0.0.1`의 빈 포트에 띄우고, 어떤 경로로 끝나든 컨테이너를 지운다. 게시한 포트가 호스트에서 응답하지 않으면 컨테이너를 새로 띄워 다른 포트를 받는다(처음 띄우는 것까지 합쳐 최대 3번).
- 커버리지 하한을 두었다. 줄 59%, 함수 59%, 분기 41%, 문장 55%로, PostgreSQL 18과 함께 돌린 전체 실행의 측정값을 정수로 내린 값이다.
- CI 워크플로 `.github/workflows/ci.yml`을 더했다. `main` push, pull request, 수동 실행 때 `npm ci` → lint → 타입 검사 → 테스트와 커버리지(PostgreSQL 18 서비스 컨테이너) → Node 빌드 → Sites 빌드를 차례로 실행한다. 별도 잡에서 Docker 이미지를 빌드하고 빌드 컨텍스트를 검사하며, 이미지는 레지스트리에 올리지 않는다.
- 타입 검사 명령 `npm run typecheck`(`next typegen && tsc --noEmit`)를 더했다. Sites 빌드 뒤에도 생성 파일을 지우지 않고 그대로 타입 검사를 할 수 있다.
- 양 도우미 창을 한 화면으로 다시 짰다(SPEC-ASSIST-002). 원문을 붙여넣고 "정리하기"를 한 번 누르면 강의 노트·용어·문제를 한꺼번에 나눠 결과 화면에 보여 준다. 시험은 원문이 시험을 분명히 밝힐 때만 만든다.
  - 결과 화면은 찾은 항목을 강의 노트·용어·문제·시험 묶음으로 나눠 묶음마다 개수를 보이고, 항목마다 선택 상자와 펼쳐서 고치는 한 줄 요약을 둔다. 화면 아래에 붙은 "선택한 N개 저장하기" 단추 하나로 일괄 저장한다.
  - 원문에 없어 AI가 채운 용어 뜻과 문제 답(빈칸 답 포함)에 "AI가 채움" 배지를 단다. "이미 있는 용어", "확인 필요"도 색에만 기대지 않고 글자 배지로 보이며, 값을 고치면 그 값의 "AI가 채움" 표시는 사라진다.
  - 결과가 나온 뒤 "다시 요청" 메뉴에서 "용어만 다시", "문제 답 채우기", "강의 노트만 다시", "직접 입력" 가운데 하나를 골라 이어서 요청한다. 모델이 없는 기본 정리 모드에서는 쓸 수 없고, 그 이유를 화면에 보인다.
  - 모든 단추·메뉴·선택 상자를 키보드만으로 쓸 수 있다. 상태 제목이 바뀌면 화면 읽기 프로그램에 알리고, "다시 요청" 메뉴는 Esc로 닫히며 닫힌 뒤 초점이 "다시 요청" 단추로 돌아온다. 누르는 영역은 가로세로 44px 이상이고, 움직임 줄이기를 켜 두면 화면 전환 효과를 쓰지 않는다.
- 화면 상태를 정하는 순수 함수 모듈 `app/assistant-view-model.ts`와 그 시험 166개(`app/assistant-view-model.test.ts`)를 더했다.
- 계정별 AI 모델 권한(SPEC-ASSIST-003)을 더했다. 관리자가 계정마다 쓸 수 있는 텍스트 모델을 정하고, 사용자는 그 안에서 고른다. 인수 기준 16개를 모두 통과했다. 미니서버(Node.js)에만 있고 ChatGPT Sites와 D1 스키마는 바뀌지 않는다.
  - 관리자 스크립트 `scripts/set-user-models.mjs`를 더했다. `scripts/create-user.mjs`처럼 앱 컨테이너 안에서 실행한다. 이메일만 주면 허용 모델·고른 모델·지금 쓰일 모델을 보여 주고, `모델,모델,…`을 주면 허용 목록을 통째로 바꾸며(첫 항목이 기본 선택이고, 새 목록에 없는 고른 모델은 지운다), `--reset`을 주면 설정을 지워 기본 모델로 되돌린다. 잘못된 입력과 가입되지 않은 이메일은 DB를 바꾸지 않고 종료 코드 1로 끝낸다. `LITELLM_BASE_URL`이 있으면 저장하기 전에 LiteLLM 모델 목록과 대조해 경고만 하고, LiteLLM 키와 `DATABASE_URL`은 출력하지 않는다.
  - AI 지시문 화면에 "AI 모델" 고르기를 더했다. 고를 수 있는 모델이 2개 이상일 때만 보이고, 고르면 곧바로 저장하고 고르기 바로 아래 줄에 결과를 알린다. 저장하지 못하면 고르기 전 모델로 되돌린다. 폭 860px 이하에서는 목록 보기에만 보인다.
  - 계정별 설정을 담는 PostgreSQL 표 `assistant_models`(허용 목록 `text[]`와 고른 모델)와 마이그레이션 `drizzle-postgres/0005_assistant_models.sql`을 더했다. 계정을 지우면 설정도 함께 지워진다.
  - 모델 규칙 모듈 `runtime/assistant-models.ts`(이름 규칙, 목록 정리, 지금 쓰일 모델 정하기, LiteLLM 모델 목록 대조)와 시험 `runtime/assistant-models.test.ts`, `runtime/node/assistant-models.db.test.ts`를 더했다.
  - CI의 `Docker build` 잡에, 이미지 안에서 관리자 스크립트가 사용법을 출력하고 종료 코드 1로 끝나는지 보는 단계를 더했다.
- 운영 배포를 Argo CD GitOps로 자동화했다(SPEC-DEPLOY-001). 요구사항 21개, 인수 기준 25개다. 2026-12-09부터 `main` 병합이 곧 운영 배포다.
  - CD 워크플로 `.github/workflows/cd.yml`을 더했다. `main` push의 CI(`name: CI`)가 성공하면 `decide` → `publish` → `bump` 순서로 돈다. `publish`는 비공개 GHCR 패키지 `ghcr.io/antam2010/problem-notebook`에 `sha-<40자리 커밋>` 태그가 있는지 먼저 확인하고, 없을 때만 빌드해 올린다. `bump`는 `deploy/k3s/kustomization.yaml` 이미지 항목의 `newTag`·`digest`를 바꾼 갱신 커밋을 `main`에 push한다. 수동 실행(`workflow_dispatch`, 입력 `commit`)으로 특정 코드 커밋을 고정할 수 있다.
  - 자동 갱신 스위치로 저장소 변수 `CD_ENABLED`를 둔다. `true`일 때만 자동 실행이 갱신 커밋을 남기고, 수동 실행은 스위치와 관계없이 돈다.
  - `deploy/ci/`에 배포 스크립트와 시험을 더했다. `check-manifests.sh`(매니페스트·Argo CD 객체·워크플로 검사), `image-exists.sh`(태그 존재 확인), `bump-image.sh`(갱신 판정과 순서 보호, push 다시 시도 3번), `test/`의 시험이다.
  - Argo CD 객체 `deploy/argocd/appproject.yaml`(출처는 이 저장소, 대상은 `problem-notebook` 네임스페이스, 클러스터 범위 리소스 거부, 네임스페이스 리소스는 Deployment·Service·Ingress·Job만)과 `deploy/argocd/application.yaml`(이 저장소 `main`의 `deploy/k3s`, 자동 동기화 selfHeal 켬·prune 끔·retry 3번)을 더했다.
  - `deploy/k3s/kustomization.yaml`, Ingress `deploy/k3s/ingress.yaml`(`notebook.daeho.shop`), 동기화 뒤 확인 Job `deploy/k3s/smoke-job.yaml`(Argo CD PostSync 훅)을 더했다.
  - CI에 `deploy-check` 잡을 더했다. `deploy/ci/check-manifests.sh`로 매니페스트를 검사하고 읽기 권한만 쓴다.

### Changed

- 로컬 `compose.yaml`의 `db` 이미지를 `postgres:18-bookworm`으로 올리고, 이름 있는 볼륨을 `/var/lib/postgresql`에 붙였다.
  - **주의**: PostgreSQL 17에서 쓰던 볼륨이 남아 있으면 `db` 컨테이너가 시작하자마자 끝난다. 먼저 `README.md`의 "PostgreSQL 18로 옮기기" 절차에 따라 덤프·복원하거나 볼륨을 새로 만든다.
- `npm run lint`가 보고하는 문제를 26건(오류 11, 경고 15)에서 오류 0건, 경고 9건으로 줄였다. 경고가 9건을 넘으면 실패하도록 `--max-warnings 9`를 붙였다. 오류 11건은 화면 동작이 바뀌지 않도록 규칙 이름과 이유를 적은 disable 주석으로 처리했고, 이 가운데 7곳의 코드 개선은 후속 작업으로 남겼다.
- `README.md`에 PostgreSQL 18 이전, 테스트, 타입 검사와 CI 안내를 더했다.
- `.gitignore`에 테스트 산출물 폴더 `/.vitest/`를 더했다.
- SPEC-ASSIST-001의 D7(용어 뜻은 원문에 적힌 것만 쓰고, 없으면 비워 둔다)을 SPEC-ASSIST-002의 D9로 대신했다. 원문에 용어 뜻이나 문제 답이 없으면 모델이 채우고 채운 값에는 "AI가 채움" 표시를 달며, 저장하기 전에 고치거나 선택을 해제할 수 있다. 원문에 적힌 값은 적힌 그대로 옮긴다.
- 양 도우미 창에서 채팅·등록 초안 탭, 탭 자동 전환, "예시 원문 넣기" 단추를 없앴다. 이전에 만든 초안은 채움 표시 없이 그대로 열린다.
- 관리자 설정이 없는 계정은 지금처럼 `LITELLM_MODEL`(기본 모델)을 쓴다. 서버는 도우미 작업을 실행하거나 다시 시도할 때마다 DB 값으로 그 계정의 모델을 다시 정하고, 브라우저가 보낸 모델 이름은 쓰지 않는다. 도우미의 AI 연결 상태 확인도 그 계정이 다음 작업에 쓸 모델로 하며, 실제 확인은 모델 이름마다 30초에 한 번이다. 사진 모델 `LITELLM_VISION_MODEL`과 LiteLLM 키 `LITELLM_API_KEY`는 지금처럼 모든 계정이 함께 쓴다. 키는 관리자가 계정에 정하는 모델을 모두 부를 수 있어야 한다.
- AI 지시문 API(`/api/prompts`)의 읽기와 저장 응답에 `models`(고를 수 있는 모델과 지금 쓰일 모델)를 더하고, 저장 요청에 고른 모델을 보내는 `{model}` 모양을 더했다. 지시문 저장의 동작과 응답의 `prompts` 칸은 그대로다.
- 로그인에 성공하면 페이지를 새로 읽어 첫 화면을 연다(`app/login/page.tsx`). 같은 탭에서 계정을 바꿀 때 앞 계정의 화면 상태를 새 계정 화면에 남기지 않기 위해서다. 앞 계정에서 저장 차례를 기다리던 "AI 모델" 선택은 로그인 화면에서 보내지 않는다(`app/prompt-settings.tsx`).
- 운영 이미지(`Dockerfile`)에 관리자 스크립트와 모델 규칙 모듈을 넣고, `compose.yaml`에 스크립트 실행 명령을 주석으로 적었다.
- `README.md`에 계정별 AI 모델 절과 로그인 뒤 새로 읽기 안내를 더하고, `problem-notebook-spec.md`를 v0.13으로 올렸으며, `.env.example`의 LiteLLM 설명에 기본 모델의 뜻을 적었다.
- `deploy/k3s/deployment.yaml`을 운영 객체와 맞췄다. Pod에 `imagePullSecrets: ghcr-pull`과 운영에 있던 AppArmor 설정을 넣었다(SPEC-DEPLOY-001).
- 배포 문서를 Argo CD GitOps 기준으로 고쳤다. `README.md`의 "미니서버 k3s 배포" 절(흐름, 사용자 단계, 관리자 초기 설정, 스위치 K1·K2, 되돌리기 R1·R2, 비상 절차, 로컬 점검, 첫 계정 만들기), `.moai/project/tech.md`·`product.md`·`structure.md`, `problem-notebook-spec.md` §5다. `tech.md` §3.9의 server-mini2 kustomize·자체 실행기·`v*` 태그 결정은 대체되었다는 기록으로 남겼다. 문서의 로그인 설명도 이메일·비밀번호 방식으로 고쳤다.

### Removed

- 손 배포 스크립트 `deploy/k3s/deploy.sh`를 은퇴시켰다. 비상시에는 README의 kubectl 절차를 쓴다(SPEC-DEPLOY-001).

### Security

- `DATABASE_URL`이 잘못되었거나 연결에 실패할 때 서버 스크립트(`scripts/migrate-postgres.mjs`, `scripts/create-user.mjs`)와 앱 서버(`db/postgres/index.ts`의 `getConnection()`)가 비밀번호를 로그에 남기지 않는다. 지금까지는 해석하지 못한 주소가 오류 객체의 `input` 속성으로 통째로 로그에 찍혔고, 인코딩하지 않은 특수 문자가 든 비밀번호는 호스트 이름·DB 이름·옵션 이름으로 잘려 오류 문구에 섞일 수 있었다. 스크립트는 이제 연결하기 전의 실패에 오류 코드만, 연결한 뒤의 마이그레이션 실패에는 원인 문구와 SQLSTATE를 남기고 0이 아닌 코드로 끝난다. 앱 서버는 주소를 해석한 결과를 검사해, 해석하지 못하거나 비밀번호가 잘린 흔적이 있으면 주소 없이 퍼센트 인코딩을 안내하는 오류를 던진다. 정상 주소, 퍼센트 인코딩한 비밀번호, 여러 호스트 목록은 그대로 쓸 수 있다.
- `.dockerignore`를 넓혔다. MoAI·Claude Code 도구 파일, 저장소 관리 파일, 루트 문서와 배포·예제 폴더, 생성물과 테스트 산출물, 그리고 어느 깊이에 있든 로컬 비밀 파일(`.env*`, `.dev.vars*`, `*.pem`)이 Docker 빌드 컨텍스트에 들어가지 않는다.
- CI 워크플로는 저장소 읽기 권한(`contents: read`)만 쓰고 비밀값을 쓰지 않는다.
- 계정별 모델 권한은 서버가 지킨다. 모델 저장은 로그인한 계정의 행에서 이름이 허용 목록에 있을 때만 바꾸는 갱신 문장 하나로 처리하고, 목록에 없거나 그 계정에 관리자 설정이 없으면 아무것도 바꾸거나 만들지 않고 400으로 거절한다. 텍스트 모델을 정할 수 없는 계정의 작업은 LiteLLM을 부르지 않고 실패하며, 기본 정리 모드 결과로 바꾸지 않는다.
- CD 워크플로는 잡마다 권한을 따로 준다. 최상위는 `permissions: {}`이고, 쓰기 권한은 게시 잡의 `packages: write`와 갱신 잡의 `contents: write`뿐이다. 자격 증명은 `GITHUB_TOKEN` 하나이고 PAT·저장소 비밀값·자체 실행기를 쓰지 않는다. 빌드 단계에는 자격 증명이 없다(SPEC-DEPLOY-001).
- 네임스페이스 `problem-notebook`에 Pod Security `restricted` 라벨을 적용했다. Secret `problem-notebook`·`ghcr-pull`은 Git과 Argo CD 밖에서 관리자만 다룬다(SPEC-DEPLOY-001).
