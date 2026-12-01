# 변경 기록

이 저장소의 주요 변경을 적는다. 형식은 Keep a Changelog를 따른다. 아직 버전 번호를 붙인 릴리스는 없다.

## [Unreleased]

### Added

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

### Changed

- 로컬 `compose.yaml`의 `db` 이미지를 `postgres:18-bookworm`으로 올리고, 이름 있는 볼륨을 `/var/lib/postgresql`에 붙였다.
  - **주의**: PostgreSQL 17에서 쓰던 볼륨이 남아 있으면 `db` 컨테이너가 시작하자마자 끝난다. 먼저 `README.md`의 "PostgreSQL 18로 옮기기" 절차에 따라 덤프·복원하거나 볼륨을 새로 만든다.
- `npm run lint`가 보고하는 문제를 26건(오류 11, 경고 15)에서 오류 0건, 경고 9건으로 줄였다. 경고가 9건을 넘으면 실패하도록 `--max-warnings 9`를 붙였다. 오류 11건은 화면 동작이 바뀌지 않도록 규칙 이름과 이유를 적은 disable 주석으로 처리했고, 이 가운데 7곳의 코드 개선은 후속 작업으로 남겼다.
- `README.md`에 PostgreSQL 18 이전, 테스트, 타입 검사와 CI 안내를 더했다.
- `.gitignore`에 테스트 산출물 폴더 `/.vitest/`를 더했다.

### Security

- `.dockerignore`를 넓혔다. MoAI·Claude Code 도구 파일, 저장소 관리 파일, 루트 문서와 배포·예제 폴더, 생성물과 테스트 산출물, 그리고 어느 깊이에 있든 로컬 비밀 파일(`.env*`, `.dev.vars*`, `*.pem`)이 Docker 빌드 컨텍스트에 들어가지 않는다.
- CI 워크플로는 저장소 읽기 권한(`contents: read`)만 쓰고 비밀값을 쓰지 않는다.
