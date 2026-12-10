# 문제노트

문제, 빈칸별 답, 시험, 강의 노트와 용어사전을 관리합니다. [요구사항 명세](problem-notebook-spec.md)를 참고하세요.

| 환경 | 명령 또는 설정 | 데이터베이스 |
| --- | --- | --- |
| ChatGPT Sites | `npm run dev`, `npm run build` | Cloudflare D1 |
| 로컬 | `compose.yaml` 또는 `npm run dev:node` | 개발용 PostgreSQL |
| 미니서버 | `Dockerfile`, `deploy/k3s/` | 운영용 PostgreSQL |

화면과 입력 검증은 `app/`과 `runtime/`에서 공유합니다. API 경로는 같은 주소를 사용합니다. Vite는 Sites용 DB 연결과 인증을 선택하고, Next.js는 Node.js용 구성을 선택합니다. 환경마다 별도의 데이터베이스를 사용합니다.

## 로그인

로컬과 미니서버(Node.js)는 이메일과 비밀번호로 로그인합니다. 가입 화면은 없고 `scripts/create-user.mjs`로 계정을 만듭니다. 실행 명령은 [로컬 개발](#로컬-개발)과 [미니서버 k3s 배포](#미니서버-k3s-배포)에 있습니다.

- 비밀번호는 10자 이상 200자 이하이며, 터미널에서는 화면에 보이지 않게 입력받습니다.
- 같은 이메일로 다시 실행하면 비밀번호를 새로 정하고, 잠금과 기존 로그인을 해제합니다.
- 첫 계정은 로그인 도입 전에 저장한 데이터를 이어받습니다.
- 5번 틀리면 15분 동안 잠기고, 로그인은 30일 동안 유지됩니다.
- 로그인 쿠키에 `Secure`가 붙으므로, 다른 기기에서 접속할 때는 HTTPS를 써야 합니다.
- 로그인에 성공하면 페이지를 새로 읽어 첫 화면을 엽니다. 같은 탭에서 계정을 바꿀 때 앞 계정의 화면 상태를 새 계정 화면에 남기지 않기 위해서입니다. 앞 계정에서 저장 차례를 기다리던 [AI 모델](#계정별-ai-모델) 선택은 로그인 화면에서 보내지 않습니다.

ChatGPT Sites는 ChatGPT 로그인을 사용합니다.

## ChatGPT Sites 개발

`npm ci`로 의존성을 설치하고 `npm run dev`를 실행합니다. Sites 빌드는 `npm run build`를 사용합니다. D1 스키마는 `db/schema.ts`, 마이그레이션은 `drizzle/`에 있습니다.

## 로컬 개발

`compose.yaml`은 로컬 전용입니다. 운영(미니서버)은 k3s(`deploy/k3s/`)로 배포하며 이 파일을 쓰지 않습니다.

```sh
cp .env.example .env
# .env의 DB 접속 값을 입력합니다.
docker compose up --build -d
# 앱이 시작해 마이그레이션이 끝난 뒤 로그인 계정을 만듭니다.
docker compose exec notebook node scripts/create-user.mjs you@example.com
```

기본 접속 주소는 `http://127.0.0.1:8080`입니다(`.env`의 `NOTEBOOK_PORT`로 바꿉니다). 앱의 기본 실행 명령이 Drizzle 마이그레이션을 적용합니다.

DB는 둘 중 하나를 고릅니다. `.env`의 `COMPOSE_PROFILES`가 정합니다.

| 방식 | `.env` 설정 | 동작 |
| --- | --- | --- |
| 내장 DB (기본) | `COMPOSE_PROFILES=db`와 `POSTGRES_PASSWORD`, `DATABASE_URL`(`@db:5432`)을 `.env.example`대로 둡니다. | Postgres 컨테이너를 함께 띄웁니다. 데이터는 이름 있는 볼륨 `postgres_data`에 저장됩니다. |
| 이미 있는 Postgres | `COMPOSE_PROFILES` 줄을 지우고 `DATABASE_URL`을 그 DB 주소로 바꿉니다. | 내장 DB는 뜨지 않고 앱만 올라옵니다. |

이미 있는 Postgres를 쓸 때는 다음을 지킵니다.

- 문제노트 전용 DB를 먼저 만듭니다(`CREATE DATABASE problem_notebook_dev;`). 앱이 시작할 때 그 DB의 `public`과 `drizzle` 영역에 표를 만들기 때문에, 다른 프로젝트 DB와 섞이지 않게 합니다.
- 도커 안에서 내 PC의 Postgres를 가리키는 이름은 `host.docker.internal`입니다. 예: `postgresql://계정:비밀번호@host.docker.internal:5432/problem_notebook_dev`. 비밀번호에 `@ : / #`가 있으면 `%40`처럼 바꿔 씁니다.
- `COMPOSE_PROFILES`를 비웠는데도 내장 DB가 뜨면 셸에 `COMPOSE_PROFILES`가 남아 있는지 확인합니다.
- `.env`에 AI 설정(`LITELLM_*`)이 있으면 컨테이너로 그대로 전달됩니다. 컨테이너 안의 `127.0.0.1`은 컨테이너 자신이므로, 내 PC에서 도는 LiteLLM은 `host.docker.internal`로 적습니다. 닿지 않는 주소를 두면 도우미가 "AI 꺼짐"으로 AI 요청을 막습니다.

### 코드를 고치면서 보기 (compose watch)

`compose.dev.yaml`을 `compose.yaml` 위에 덮어쓰면 앱이 `next dev`로 떠서, 고친 파일이 바로 화면에 반영됩니다. 운영용 `Dockerfile`은 쓰지 않고, 의존성만 설치한 개발용 이미지를 따로 만듭니다.

```sh
docker compose -f compose.yaml -f compose.dev.yaml up --watch
```

- `--watch`는 `-d`와 함께 쓸 수 없어서 터미널 하나를 계속 씁니다. 백그라운드로 띄우려면 `docker compose -f compose.yaml -f compose.dev.yaml up -d`로 띄운 뒤, 다른 터미널에서 `docker compose -f compose.yaml -f compose.dev.yaml watch --no-up`을 실행합니다.
- `.env`에 `COMPOSE_FILE=compose.yaml:compose.dev.yaml`을 두면 `-f` 없이 `docker compose up --watch`만 써도 됩니다. 이 경우 같은 폴더의 모든 `docker compose` 명령이 개발용 설정을 함께 씁니다.
- `app/`, `components/`, `features/`, `hooks/`, `lib/`, `runtime/`, `db/`, `public/`의 파일은 컨테이너로 복사만 하고 `next dev`가 알아서 반영합니다. `next.config.ts`, `proxy.ts`, `tsconfig.json`, `postcss.config.mjs`, `drizzle-postgres/`가 바뀌면 컨테이너를 다시 시작하고(시작할 때 마이그레이션도 다시 적용합니다), `package.json`과 `package-lock.json`이 바뀌면 개발용 이미지를 다시 빌드합니다.
- DB는 위의 두 방식을 그대로 씁니다. 개발 서버가 만드는 `AGENTS.md` 같은 파일은 컨테이너 안에만 생겨서 저장소 폴더에는 남지 않습니다.

Node.js를 직접 실행할 때는 Node.js 24.7 이상이 필요합니다. 연결 가능한 개발용 PostgreSQL의 주소를 `DATABASE_URL`에 넣고 셸에 내보낸 뒤 `npm run db:migrate`, `node scripts/create-user.mjs you@example.com`, `npm run dev:node`를 차례로 실행합니다. PostgreSQL 스키마는 `db/postgres/schema.ts`에 있고, `npm run db:generate:postgres`로 변경분을 생성합니다.

### PostgreSQL 18로 옮기기 (기존 17 볼륨이 있을 때)

`compose.yaml`의 `db`는 `postgres:18-bookworm` 이미지를 쓰고, 이름 있는 볼륨 `postgres_data`를 `/var/lib/postgresql`에 붙입니다. 이전 설정(PostgreSQL 17)은 이 볼륨을 `/var/lib/postgresql/data`에 붙였습니다. 18 이미지는 데이터를 두는 위치가 바뀌어서, 17에서 쓰던 볼륨이 남아 있으면 `db` 컨테이너가 시작하자마자 오류로 끝납니다. 메이저 판이 바뀌면 디스크 저장 형식도 달라지므로 기존 볼륨은 그대로 쓸 수 없습니다. 아래 두 방법 가운데 하나를 고릅니다.

볼륨 이름은 `docker volume ls`로 확인합니다. 저장소 폴더 이름이 `problem-notebook`이면 `problem-notebook_postgres_data`이고, 아래 명령도 이 이름으로 적었습니다.

**데이터를 옮길 때 (덤프·복원)**

```sh
# 1. 앱과 DB 컨테이너를 멈춥니다. 볼륨은 남습니다.
docker compose down
# 2. 기존 볼륨을 17 이미지로 잠시 띄워, 모든 DB와 역할을 저장소 밖 파일로 덤프합니다.
docker run -d --name pn-pg17-dump -v problem-notebook_postgres_data:/var/lib/postgresql/data postgres:17-bookworm
until docker exec pn-pg17-dump pg_isready -q -U notebook; do sleep 1; done
docker exec pn-pg17-dump pg_dumpall -U notebook > ~/notebook-pg17.sql
docker stop pn-pg17-dump
docker rm pn-pg17-dump
# 3. 17 볼륨을 지웁니다. 데이터가 모두 지워지므로 덤프 파일이 제대로 만들어졌는지 먼저 확인합니다.
docker volume rm problem-notebook_postgres_data
# 4. 18 이미지로 DB만 새로 띄워 덤프를 넣은 뒤 앱을 띄웁니다.
docker compose up -d --wait db
docker compose exec -T db psql -U notebook -d postgres < ~/notebook-pg17.sql
docker compose up --build -d
```

4단계의 `psql`은 `role "notebook" already exists`와 `database "notebook" already exists` 오류를 한 번씩 보입니다. 18 이미지가 처음 시작할 때 이미 만든 역할과 DB를 덤프가 다시 만들려고 해서 나는 오류라 무시해도 됩니다. 덤프는 앱보다 먼저 넣습니다. 앱이 먼저 시작하면 빈 DB에 마이그레이션을 적용해 덤프의 테이블과 겹칩니다. 덤프 파일에는 DB 내용과 역할 비밀번호 해시가 들어 있으니, 복원을 확인한 뒤 지웁니다.

**데이터가 필요 없을 때 (볼륨 새로 만들기)**

```sh
docker compose down -v
docker compose up --build -d
```

> **주의**: `docker compose down -v`와 `docker volume rm`은 볼륨을 지웁니다. 볼륨에 저장된 문제, 시험, 강의 노트와 용어가 모두 사라지고 되돌릴 수 없습니다. 지워도 되는 데이터인지 확인한 뒤 실행합니다.

`image: postgres`처럼 태그를 붙이지 않은 이미지는 쓰지 않습니다. 태그를 빼면 그때그때의 최신 메이저 판(지금은 19)을 받으므로, 이미지를 새로 받는 순간 메이저 판이 바뀌어 위의 덤프·복원 없이는 기존 볼륨으로 시작하지 못합니다. 운영 DB와 같은 메이저 판을 쓰도록 `postgres:18-bookworm`처럼 판까지 적어 둡니다.

## 테스트

| 명령 | 하는 일 |
| --- | --- |
| `npm test` | DB 없이 실행합니다. `TEST_DATABASE_URL`이 없으면 DB 테스트(`*.db.test.ts`)를 건너뛴다는 경고를 한 번 보이고 나머지 테스트만 돌립니다. |
| `npm run test:db` | Docker로 일회용 PostgreSQL 18(`postgres:18-bookworm`) 컨테이너를 `127.0.0.1`의 빈 포트에 띄워 DB 테스트까지 모두 돌리고, 끝나면 컨테이너를 지웁니다. 데이터는 컨테이너 안의 임시 저장소(tmpfs)에만 둡니다. Docker가 필요합니다. |
| `npm run test:db -- --coverage` | 위와 같이 돌리면서 커버리지를 잽니다. `--` 뒤의 인자는 그대로 Vitest에 넘어갑니다. |

직접 준비한 PostgreSQL 18에서 테스트하려면 그 주소를 `TEST_DATABASE_URL`에 넣고 `npm test`를 실행합니다. 테스트는 시작할 때 이 DB에 마이그레이션을 적용하고 테스트 데이터를 씁니다. 셸에 내보낸 `DATABASE_URL`은 테스트가 쓰지 않습니다.

> **주의**: `TEST_DATABASE_URL`에는 내용이 지워지거나 바뀌어도 되는 테스트 전용 DB만 넣습니다. 개발 DB나 운영 DB의 주소를 넣으면 그 DB에 마이그레이션과 테스트 데이터가 들어갑니다.

`CI=true`인 환경에서는 `TEST_DATABASE_URL`이 없으면 테스트가 실패합니다. 커버리지 하한은 DB 테스트까지 모두 돌린 전체 실행을 기준으로 정한 값입니다. 일부 파일만 돌리거나 DB 테스트를 건너뛴 실행에 커버리지를 켜면 하한보다 낮게 나와 실패할 수 있으므로, 로컬에서는 `npm run test:db -- --coverage`로 잽니다.

## 타입 검사와 CI

`npm run typecheck`는 `next typegen`으로 `next-env.d.ts`와 `.next/types/`의 경로 타입을 Next 형식으로 다시 만든 뒤 `tsc --noEmit`을 실행합니다. Sites 빌드(`npm run build`)를 하고 나면 이 생성 파일이 vinext 형식으로 바뀌어 있어 `tsc --noEmit`만 돌리면 TS2305 오류가 날 수 있습니다. Sites 빌드 뒤의 타입 검사는 `npm run typecheck`로 하면 되고, 생성 파일을 손으로 지울 필요는 없습니다. 커밋 전 훅의 `moai gate`는 지금 판(moai-adk 3.1.2)에서 `npx eslint .`과 `npm test`를 실행하고, 타입 검사는 하지 않습니다(설정에 켜져 있는 ast-grep 검사 단계가 실제로 도는지는 확인하지 못했습니다). 이 `eslint .`에는 경고 상한이 없어서, 경고 9건 상한은 `npm run lint`와 CI에서만 적용됩니다. 다른 판의 `moai gate`가 TS2305 오류로 커밋을 막으면 `npm run typecheck`를 한 번 실행한 뒤 다시 커밋합니다.

CI(`.github/workflows/ci.yml`)는 `main` push와 pull request마다 `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:coverage`(PostgreSQL 18 서비스 컨테이너) → `npm run build:node` → `npm run build`를 차례로 실행하고, 별도 잡에서 레지스트리에 올리지 않고 Docker 이미지를 빌드만 합니다.

## 양 도우미와 LiteLLM

미니서버 앱 서버가 LiteLLM Proxy의 Chat Completions를 호출합니다. 로컬 개발은 `.env`, k3s는 `problem-notebook` Secret에 값을 넣습니다.

| 설정 | 값 |
| --- | --- |
| `LITELLM_BASE_URL` | 앱 컨테이너 또는 Pod에서 접근할 수 있는 LiteLLM 주소. 예시 `http://litellm:4000` |
| `LITELLM_MODEL` | 기본 모델. 관리자 설정이 없는 계정이 쓰는 LiteLLM 모델 별칭 |
| `LITELLM_API_KEY` | 기본 모델, 사진 모델, 관리자가 계정에 정하는 모델이 모두 허용된 문제노트 전용 키. 키 인증을 사용하는 경우 설정 |
| `LITELLM_VISION_MODEL` | 사진에서 글자를 알아볼 수 있는 모델 별칭. 모든 계정이 함께 씀. 선택 사항 |

대화, 사진, 원문과 등록 초안은 앱 DB에 저장합니다. LiteLLM 연결이 없는 환경과 ChatGPT Sites에서는 붙여넣기 원문을 기본 규칙으로 나누는 모드를 제공합니다. 시험과 강의, 문제는 미리 확인한 항목을 한 트랜잭션으로 저장합니다.

원문을 붙여넣고 "정리하기"를 한 번 누르면 강의 노트, 용어, 문제를 한꺼번에 나눠 결과 화면에 보여 줍니다. 시험은 원문이 시험을 분명히 밝힐 때만 만듭니다. 원문에 용어 뜻이나 문제 답이 없으면 모델이 채우고, 채운 값에는 "AI가 채움" 표시가 붙으니 저장하기 전에 확인하거나 고치세요. 결과가 나온 뒤에는 "다시 요청" 메뉴에서 용어만 다시, 문제 답 채우기, 강의 노트만 다시, 직접 입력 가운데 하나를 골라 이어서 요청할 수 있습니다. 모델이 연결되지 않은 기본 정리 모드에서는 "정리하기"가 단순한 규칙으로 원문을 나누며, "다시 요청"은 쓸 수 없습니다.

### 계정별 AI 모델

관리자는 계정마다 쓸 수 있는 텍스트 모델을 정할 수 있습니다. 미니서버(Node.js)에만 있는 기능이며, ChatGPT Sites는 그대로입니다.

- 관리자 설정이 없는 계정은 기본 모델(`LITELLM_MODEL`)을 씁니다.
- 관리자 설정이 있는 계정은 관리자가 정한 목록 안의 모델만 씁니다. 목록에 기본 모델을 넣지 않으면 그 계정은 기본 모델을 쓰지 않습니다.
- 사용자는 AI 지시문 화면의 **AI 모델**에서 목록 안의 모델을 고릅니다. 고를 수 있는 모델이 2개 이상일 때만 보이고, 고르면 곧바로 저장하고 고르기 바로 아래 줄에 결과를 알립니다. 저장하지 못하면 고르기 전 모델로 되돌립니다. 고른 모델이 없거나 목록에서 빠지면 목록의 첫 항목을 씁니다.
- 서버는 고른 모델을 저장할 때마다 그 계정의 목록에 있는지 확인하고, 도우미 작업을 실행하거나 다시 시도할 때마다 DB에 저장된 설정으로 모델을 다시 정합니다. 브라우저가 보낸 모델 이름은 쓰지 않습니다. 도우미의 AI 연결 상태도 그 계정이 다음 작업에 쓸 모델로 확인합니다.
- 사진 모델(`LITELLM_VISION_MODEL`)을 설정했다면, 사진이 있는 작업은 계정 설정과 관계없이 그 모델로 보냅니다.
- LiteLLM 키는 `LITELLM_API_KEY` 하나이므로, 관리자가 계정에 정하는 모델을 이 키로 모두 부를 수 있어야 합니다. LiteLLM이 그 모델의 요청을 거절하면 다른 모델로 다시 부르지 않고, 다른 실패와 같은 안내로 작업을 끝냅니다.
- 관리자 설정으로 AI를 켤 수는 없습니다. `LITELLM_BASE_URL`이나 `LITELLM_MODEL`이 비어 있으면 모든 계정이 기본 정리 모드로 동작합니다.

설정은 관리자의 웹 화면이나 관리자 스크립트로 보고, 정하고, 지웁니다. 두 방법은 같은 DB 표와 같은 규칙을 씁니다.

#### 웹 화면 "계정 AI 모델"

관리자로 로그인하면 메뉴에 **계정 AI 모델**이 보입니다(휴대폰에서는 **더보기** 안). 계정마다 지금 쓰일 모델과 고른 모델을 보고, 쓸 모델을 체크한 뒤 기본 모델을 정해 저장하거나, 확인을 거쳐 기본 모델로 되돌립니다.

- 체크 목록은 LiteLLM의 모델 목록(`/v1/models`)과 그 계정에 이미 있는 이름을 합친 것입니다. 목록을 읽지 못하면 이미 있는 이름만 보이며, 저장과 되돌리기는 할 수 있습니다.
- LiteLLM 목록에 없는 이름이 있어도 저장하고 경고를 보여 줍니다.
- 저장하면 그 계정의 목록을 통째로 바꿉니다. 사용자가 고른 모델이 새 목록에 있으면 그대로 두므로, 기본 모델을 바꿔도 그 계정의 지금 쓰일 모델은 바뀌지 않을 수 있습니다.
- 계정 만들기와 비밀번호, 관리자 지정은 화면에 없습니다. 계정은 `scripts/create-user.mjs`로 만듭니다.

#### 관리자 지정 (한 번)

관리자는 서버 설정 `ADMIN_EMAILS`에 로그인 이메일을 적어 정합니다. 여럿이면 쉼표로 잇고, 대소문자와 앞뒤 공백은 무시합니다. 값이 없거나 비면 아무도 관리자가 아닙니다.

미니서버(k3s)에서는 Secret `problem-notebook`에 키 하나만 더합니다. 다른 키는 그대로 남습니다. 이 기능을 처음 배포할 때는 `main`에 병합하기 전에 더해 두면, 배포로 새로 뜨는 Pod가 읽습니다.

```sh
kubectl -n problem-notebook patch secret problem-notebook --type merge \
  -p '{"stringData":{"ADMIN_EMAILS":"you@example.com"}}'
```

Secret을 `--from-env-file`로 통째로 다시 만들면 그 파일에 없는 키가 지워지므로 쓰지 않습니다. 환경 변수는 Pod가 시작할 때만 읽히므로, 배포한 뒤에 값을 더하거나 바꾸면 다시 시작합니다.

```sh
kubectl -n problem-notebook rollout restart deploy/problem-notebook
# 메뉴가 보이지 않으면 컨테이너에 들어간 값을 확인합니다.
kubectl -n problem-notebook exec deploy/problem-notebook -c notebook -- printenv ADMIN_EMAILS
```

로컬(compose)에서는 `.env`에 `ADMIN_EMAILS=you@example.com`을 적고 `docker compose up -d`로 컨테이너를 다시 만듭니다.

#### 관리자 스크립트

`scripts/set-user-models.mjs`는 `scripts/create-user.mjs`와 같은 방식으로 앱 컨테이너 안에서 실행합니다. `ADMIN_EMAILS`가 없어도 쓸 수 있습니다.

| 명령 | 하는 일 |
| --- | --- |
| `node scripts/set-user-models.mjs 이메일` | 허용 모델, 고른 모델, 지금 쓰일 모델을 보여 줍니다. 아무것도 바꾸지 않습니다. |
| `node scripts/set-user-models.mjs 이메일 모델,모델,…` | 허용 모델 목록을 통째로 바꿉니다. 첫 항목이 기본 선택이고, 사용자가 고른 모델이 새 목록에 없으면 그 선택을 지웁니다. |
| `node scripts/set-user-models.mjs 이메일 --reset` | 관리자 설정을 지워 기본 모델로 되돌립니다. |

```sh
# 로컬(compose)
docker compose exec notebook node scripts/set-user-models.mjs you@example.com auto,strong
# 미니서버(k3s)
kubectl -n problem-notebook exec -it deploy/problem-notebook -c notebook -- node scripts/set-user-models.mjs you@example.com auto,strong
```

- 이메일은 가입된 계정이어야 합니다. 모델은 LiteLLM에 등록한 모델 별칭을 쉼표로 이어 적습니다. 이름은 영문·숫자로 시작하고 영문·숫자와 `.` `_` `-` `:` `/` `@`만 쓰며 128자 이하이고, 대소문자를 구분합니다. 계정마다 20개까지 정할 수 있고, 겹친 이름은 처음 것만 남깁니다.
- 잘못된 입력이나 가입되지 않은 이메일은 DB를 바꾸지 않고 종료 코드 1로 끝납니다.
- 컨테이너 환경에 `LITELLM_BASE_URL`이 있으면 저장하기 전에 LiteLLM의 모델 목록과 대조해, 목록에 없는 이름이 있거나 목록을 읽지 못하면 경고합니다. 목록에서 숨긴 모델도 부를 수 있으므로 경고만 하고 저장은 합니다. 잘못 적은 이름이 저장되면 그 모델을 쓰는 작업은 다시 지정할 때까지 실패하므로, 경고가 나오면 이름을 확인해 다시 지정합니다.
- 출력에는 LiteLLM 키와 `DATABASE_URL`을 넣지 않습니다.

## 미니서버 k3s 배포

운영은 Argo CD GitOps로 배포합니다. `main`에 병합하면 곧 운영 배포가 됩니다. 접속 지점, 계정, 주소, 포트 번호는 공개 저장소라 적지 않습니다. 서비스 주소는 `notebook.daeho.shop`입니다.

### 흐름

1. PR이 `main`에 병합되고 CI(`.github/workflows/ci.yml`)가 통과합니다.
2. CD(`.github/workflows/cd.yml`)가 그 커밋의 이미지를 비공개 GHCR 패키지 `ghcr.io/antam2010/problem-notebook`에 `sha-<40자리 커밋>` 태그로 올립니다. 같은 태그가 이미 있으면 다시 빌드하지 않고 그 이미지를 씁니다.
3. CD가 `deploy/k3s/kustomization.yaml` 이미지 항목의 `newTag`·`digest` 두 줄을 바꾼 갱신 커밋을 `main`에 남깁니다. 이 커밋은 워크플로를 다시 부르지 않습니다.
4. Argo CD가 `main`의 `deploy/k3s`를 읽어 `problem-notebook` 네임스페이스에 동기화합니다(자동 동기화, selfHeal 켬, prune 끔, 실패 시 다시 시도 3번).
5. 새 Pod는 초기화 컨테이너가 DB 마이그레이션을 마친 뒤 시작하고, 동기화 뒤에는 확인 Job(`deploy/k3s/smoke-job.yaml`)이 상태 확인 경로를 봅니다.

GitHub에는 클러스터 자격 증명이 없고, 클러스터에는 GitHub 쓰기 자격 증명이 없습니다. Argo CD는 Git의 `main`만 보고 CI 결과를 기다리지 않습니다.

### 사용자 단계 (github.com)

- US-1 패키지 쓰기 권한: 프로필 → Packages → `problem-notebook` → Package settings → Manage Actions access → Add repository → `antam2010/problem-notebook`. 저장소를 추가한 것만으로는 올릴 수 없으니, 추가한 저장소의 Role을 반드시 Write로 바꿉니다.
- US-2 자동 갱신 스위치: 저장소 Settings → Secrets and variables → Actions → Variables에서 저장소 변수 `CD_ENABLED`를 `true`로 둡니다(아래 K1).
- US-3 Argo CD 화면: ssh 터널로 `argocd-server`의 HTTP NodePort를 자기 PC로 가져와 브라우저로 엽니다. 터널 목적지는 접속 지점의 `localhost`가 아니라 클러스터 노드 주소이고, HTTPS NodePort는 연결이 끊깁니다. 관리자 비밀번호는 사용자만 다룹니다.
- US-4 화면 동기화: kubectl로 수동 동기화를 걸 수 없을 때 화면의 Sync 버튼을 누릅니다.
- US-5 연습과 되돌리기: 되돌리기 PR 병합, `CD_ENABLED` 끄고 켜기, 수동 실행(`gh workflow run cd.yml` 또는 Actions 화면의 Run workflow 버튼)은 사용자가 직접 합니다. `cd.yml`에는 GitHub의 승인 단계가 없습니다.

### 관리자 초기 설정 (한 번)

1. `kubectl config current-context`로 대상 클러스터를 확인하고 `problem-notebook` 네임스페이스를 만듭니다.
2. Git에 포함되지 않는 `.env.k3s`에 `DATABASE_URL`을 설정하고 Secret `problem-notebook`을 만듭니다. `DATABASE_URL`의 호스트에는 Pod에서 접근할 수 있는 운영 PostgreSQL 주소를 씁니다.
3. 이미지를 받을 Secret `ghcr-pull`을 네임스페이스에 둡니다. Deployment와 확인 Job이 `imagePullSecrets`로 이 이름을 씁니다. 두 Secret은 Git과 Argo CD 밖에서 관리자만 다룹니다.
4. 네임스페이스에 Pod Security `restricted` 라벨을 붙입니다.
5. `deploy/argocd/appproject.yaml`과 `deploy/argocd/application.yaml`을 적용합니다. 두 객체는 Argo CD가 관리하지 않으므로, 이 파일을 고쳐 병합해도 클러스터에는 저절로 들어가지 않습니다. 고칠 때마다 관리자가 다시 적용합니다.

```sh
kubectl config current-context
kubectl create namespace problem-notebook
kubectl -n problem-notebook create secret generic problem-notebook \
  --from-env-file=.env.k3s --dry-run=client -o yaml | kubectl apply -f -
kubectl label --overwrite namespace problem-notebook pod-security.kubernetes.io/enforce=restricted
kubectl apply -f deploy/argocd/appproject.yaml
kubectl apply -f deploy/argocd/application.yaml
```

### 스위치

| # | 스위치 | 끄면 | 바꾸는 사람 |
| --- | --- | --- | --- |
| K1 | 저장소 변수 `CD_ENABLED`. `true`일 때만 자동 실행이 갱신 커밋을 남깁니다 | 게시는 계속되지만 새 이미지가 `main`에 기록되지 않습니다. 다른 매니페스트 변경은 Argo CD가 계속 동기화하고, 수동 실행은 스위치와 관계없이 돕니다 | 사용자(github.com) |
| K2 | Application의 자동 동기화. `spec.syncPolicy`에서 `automated`와 `retry`를 지워 끕니다 | Argo CD가 클러스터를 바꾸지 않고 selfHeal도 멈춥니다 | 관리자(kubectl). `deploy/argocd/application.yaml`도 같게 맞춥니다 |

### 되돌리기

R1과 R2는 같은 절차를 따릅니다.

1. K1을 끕니다. 저장소 변수 `CD_ENABLED`를 `false`로 바꿉니다.
2. 끝나지 않은 CD 실행이 없을 때까지 기다립니다. 아래 명령이 `0`이어야 합니다. 이미 대기에 들어간 갱신이 되돌린 뒤에 돌아 되돌림을 덮지 않게 하려는 것입니다.
3. 되돌립니다.
   - R1: 갱신 커밋을 `git revert`한 PR을 병합합니다. 이미지 항목만 바꾼 커밋이라 게시·갱신은 건너뛰고, Argo CD가 이전 이미지로 동기화합니다.
   - R2: 이전 코드 커밋으로 고정 실행을 시작합니다. 이미지가 이미 있으면 다시 빌드하지 않습니다.
4. 원인을 고친 커밋이 `main`에 들어온 뒤에만 K1을 다시 켭니다. 되돌린 이미지는 K1이 꺼져 있는 동안 유지됩니다. K1이 꺼진 동안 들어온 커밋은 자동으로 기록되지 않으므로, 고친 커밋은 수동 실행(`gh workflow run cd.yml --ref main -f commit=<고친 커밋의 40자리 SHA>`)으로 올리거나 K1을 켠 뒤의 다음 병합으로 올립니다.

```sh
gh run list --workflow cd.yml --json status --jq '[.[] | select(.status != "completed")] | length'
gh workflow run cd.yml --ref main -f commit=<이전 코드 커밋의 40자리 SHA>
```

DB는 되돌리지 않습니다. 이전 이미지로 되돌리더라도 DB 스키마 변경은 따로 관리합니다.

### 비상 절차

1. 관리자가 K2로 자동 동기화를 끕니다. 자동 동기화가 켜진 동안에는 selfHeal이 손으로 바꾼 것을 Git대로 되돌립니다.
2. `kubectl -n problem-notebook rollout undo deployment/problem-notebook`으로 이전 판으로 돌립니다.
3. 원인을 고친 커밋이나 이미지 항목 되돌림으로 Git을 운영과 맞춥니다.
4. 자동 동기화를 다시 켜고 Synced·Healthy를 확인합니다.

장애 시 `kubectl -n problem-notebook logs deployment/problem-notebook -c migrate`로 마이그레이션 로그를 확인합니다.

### 로컬 점검

PR을 올리기 전에 매니페스트, Argo CD 객체, 워크플로를 검사합니다. CI의 `deploy-check` 잡도 같은 스크립트를 씁니다. `yq`와 `kubectl`(또는 `kustomize`)이 필요합니다.

```sh
deploy/ci/check-manifests.sh
```

모두 지키면 `check-manifests: ok`, 어기면 규칙마다 `check-manifests: FAIL <규칙>: <원인>` 줄이 나옵니다.

### 첫 계정 만들기

처음 배포한 뒤 로그인 계정을 만듭니다. 비밀번호는 실행하면 입력받습니다.

```sh
kubectl -n problem-notebook exec -it deploy/problem-notebook -c notebook -- node scripts/create-user.mjs you@example.com
```

계정마다 쓸 수 있는 AI 모델도 같은 방식으로 `scripts/set-user-models.mjs`를 실행해 정합니다. 아래처럼 이메일만 주면 지금 설정을 보여 주며, 모델 목록 지정과 `--reset`은 [계정별 AI 모델](#계정별-ai-모델)을 참고합니다.

```sh
kubectl -n problem-notebook exec -it deploy/problem-notebook -c notebook -- node scripts/set-user-models.mjs you@example.com
```

웹 화면에서 정하려면 [관리자 지정](#관리자-지정-한-번)을 한 번 해 둡니다.

