# SPEC-DEPLOY-001 인수 기준

> - 대상: spec.md §4의 요구사항 21개. 인수 기준은 25개이고, 모든 요구사항에 하나 이상 걸려 있다(§3 추적표).
> - 형식: 인수 기준마다 Given / When(검증 명령이나 행동) / Then(관찰할 수 있는 기대 결과)으로 적는다. 요구사항 문구는 spec.md에만 둔다.
> - Tier L: plan-auditor 통과 기준 0.85, 요구사항·인수 기준 한도 각 25개.
> - 횟수 표기: "다시 시도 N번"은 첫 시도 뒤의 횟수이고, 합계가 필요한 곳에는 "모두 합쳐"를 함께 적는다(spec.md §2.3).
> - 0.5.0: 2회차 감사 전 보조 검토(FO-PLAN-2)의 결함을 반영했다. 반영 내역은 progress.md §E.1에 있다.
> - 0.6.0: 계획 감사 2회차 결함 D18~D20·D24·D25를 반영했다(AC-DEPLOY-002·010·013·017, §5.1). 반영 내역은 progress.md §E.1에 있다.
> - 0.7.0: 교차 확인 3회차 결함 D29를 반영했다(AC-DEPLOY-002 위반 사례 ㉣, §4, §5.1). 반영 내역은 progress.md §E.1에 있다.
> - 0.8.0: run 진입 계획 감사(review-4)의 결함 D31·D32·D33을 반영했다(AC-DEPLOY-001·005·017·023, §3, §4, §5.1). 반영 내역은 progress.md §E.1에 있다.
> - 0.9.0: AC-DEPLOY-021 1단계 셸 추적 검색에 `image-exists-test.sh`의 `xtrace` 누출 시험 사례 이름 줄 한 줄만 예외로 두고, 그 이유와 유효 조건(사례가 있고 통과할 것)을 적었다(사용자 결정 2026-12-08). 제품 스크립트와 `cd.yml`은 예외 없이 0줄이다.
> - 0.11.0(2026-12-09, sync 단계 정정): D21을 반영해 AC-DEPLOY-025에 REQ-DEPLOY-021의 절별 내용을 확인하는 명령 20~28번(`problem-notebook-spec.md` §5 포함)을 더하고, 절과 명령 번호의 대응을 §3.1에 두었다. 새 인수 기준 ID는 없다. AC-DEPLOY-013 1단계 ㉮를 "실제 `application.yaml`에서 `syncPolicy` 블록을 지운 것"으로 고쳤다(M4 4-5 뒤 실제 파일은 켠 뒤 상태다, progress.md M4 4-5). ㉯·㉰의 뜻은 그대로다.

## 1. 공통 전제

- **증거 위치**: 모든 출력은 `V=.moai/state/verify/<run-세션>`에 남긴다(git 제외). 출력이 길면 파일로 돌리고 종료 코드와 끝부분만 인용한다. 실행한 명령 문자열을 남기는 기록은 `$V/cmd/`에, 증거 폴더를 다시 검색한 결과는 `$V/scan/`에 둔다. 증거 폴더를 검색하는 명령은 이 두 폴더를 뺀다(`--exclude-dir=cmd --exclude-dir=scan`). 검색 명령 자신과 그 결과가 다시 걸리지 않게 하려는 것이다.
- **세 단계**
  - 1단계(병합 전): 작업 트리와 PR의 CI에서 확인한다. run 단계 완료 판정이다.
  - 2단계(병합 뒤 운영 전환): plan.md M4의 순서대로 확인한다. 운영 연습 네 가지(자동 동기화 꺼진 상태, selfHeal, 되돌리기, 스위치·실패)를 포함한다.
  - 3단계(sync): 문서를 확인한다.
- **표기**: `M`은 SPEC PR의 병합 커밋, `B`는 M에 대한 갱신 커밋, `M2`·`B2`는 M4 4-5의 병합 커밋과 그 갱신 커밋이다. `I1`·`I2`는 B·B2가 기록한 이미지 digest다. 갱신 커밋은 자동 갱신이나 고정 실행이 `main`에 남긴 커밋이다. 다만 AC-DEPLOY-016·022의 `B`는 AC-DEPLOY-022를 통과한 감독 동기화가 적용한 갱신 커밋이다. 첫 감독 동기화가 통과하면 M에 대한 갱신 커밋과 같고, 실패해 원인을 고친 뒤 다시 감독 동기화했다면 그때 적용한 갱신 커밋이다(spec.md REQ-DEPLOY-014). 그때는 뒤 인수 기준의 `I1`도 그 B의 digest다.
- **관리자 명령**: "(관리자)"가 붙은 명령은 오케스트레이터가 단계마다 사용자 승인을 받은 뒤 mini-server-01에서 관리자 kubectl로 실행한다. Secret 값과 Argo CD 관리자 비밀번호는 읽지 않는다.
- **판정**: Then의 모든 항목이 참일 때만 통과다. 명령을 돌리지 않았거나 출력을 남기지 않은 항목은 통과가 아니라 미확인이다. "보조 확인(합격 조건 아님)"은 판정에 넣지 않고 progress.md §E.2에 기록만 한다.
- **검사 스크립트 시험의 사례**: 시험은 저장소의 실제 파일(`deploy/k3s/`, `deploy/argocd/`, `.github/workflows/`)을 임시 폴더에 복사해 사례를 만들고, 사례 파일을 저장소에 따로 두지 않는다. 위반 사례는 정상 사례(실제 파일, 또는 실제 파일에서 만든 정상 사례)에서 정확히 한 곳만 바꾼 것이다. 위반 사례는 0이 아닌 종료 코드와, 어긴 규칙 이름(design.md §3.8 표의 `규칙` 칸)을 담은 원인 줄 `check-manifests: FAIL <규칙>: <원인>`이 함께 나와야 통과다. 종료 코드가 0이 아니어도 그 규칙 이름의 원인 줄이 없으면 통과가 아니다. 정상 사례는 종료 코드 0이고 `FAIL` 줄이 없어야 통과다.
- **글자 검색**: 파일 내용을 글자로 찾는 명령은 주석을 뺀 부분(`^[^#]*`처럼 `#` 앞에서 끝나는 식)이나 `yq`로 읽은 YAML 값에만 건다. 주석과 증거 폴더의 명령 기록이 걸리지 않게 하려는 것이다.

## 2. 인수 기준

### AC-DEPLOY-001 — 병합 뒤 게시 (REQ-DEPLOY-001) · 1·2단계

- **Given** 1단계: `cd.yml`, `ci.yml`, `deploy/ci/check-manifests.sh`. 2단계: US-1·US-2가 끝나고 SPEC PR이 `main`에 병합되어(M) CI가 `push` 이벤트로 성공했다
- **When**
  - 1단계: `deploy/ci/check-manifests.sh; echo "exit=$?"`를 실행하고, 시험이 `wf-trigger` 위반 사례(복사한 `ci.yml`의 `name: CI`만 다른 이름으로 바꾼 것)에 같은 검사를 돌린다
  - 1단계: `yq`로 `decide` 단계의 `env` 값, `publish`의 두 checkout(`ref`·`path`), 빌드 단계의 컨텍스트, 존재 확인 단계가 부르는 스크립트 경로를 읽고, 시험이 `wf-source` 위반 사례 둘에 같은 검사를 돌린다. ㉠은 `publish`의 빌드 소스용 checkout에서 `ref` 줄을 지운 것(그 checkout이 기본값인 `main`의 머리 커밋을 받는다), ㉡은 `decide`의 `github.event.workflow_run.head_sha`를 `github.sha`로 바꾼 것이다
  - 2단계: `gh run list --workflow cd.yml --limit 5 --json databaseId,createdAt,headSha,event,conclusion > "$V/cd-runs.json"`
  - 2단계: 그 실행의 로그를 `gh run view <id> --log > "$V/cd-run-M.log"`로 받아 게시 줄과 digest 줄을 읽는다
- **Then**
  - 1단계: 검사가 `exit=0`이고, `cd.yml`의 `workflow_run.workflows`가 `ci.yml`의 `name`(`CI`) 하나를 가리킨다. 위반 사례는 §1의 조건대로 `wf-trigger` 원인 줄과 함께 거절된다.
  - 1단계: `decide`는 대상 커밋을 자동 실행이면 `github.event.workflow_run.head_sha`, 수동 실행이면 `inputs.commit`으로 정하고(두 글자가 `decide` 단계의 `env` 값에 있다), `cd.yml`의 주석을 뺀 값에 `github.sha`가 없다. `publish`의 checkout은 둘이고 `path`가 서로 다르다. 빌드 소스용은 `ref`가 `${{ needs.decide.outputs.commit }}`이고 빌드는 그 `path`를 빌드 컨텍스트로 쓴다. 스크립트용은 `ref`가 없고 존재 확인은 그 `path` 아래의 `deploy/ci/image-exists.sh`를 부른다. 위반 사례 ㉠·㉡은 §1의 조건대로 `wf-source` 원인 줄과 함께 거절된다.
  - 2단계: M의 CI가 끝난 뒤에 만들어진(`createdAt`) CD 실행이 하나 있고 결론이 `success`다. 그 실행의 `headSha`는 기록만 한다(`workflow_run` 실행의 `headSha` 값은 확인하지 않았다).
  - 2단계: 게시 잡 로그에 `ghcr.io/antam2010/problem-notebook:sha-<M의 40자리>`와 `sha256:`으로 시작하는 64자리 digest가 있다.
  - 2단계: 갱신 잡이 받은 digest가 게시 잡의 digest와 같다.

### AC-DEPLOY-002 — pull request·포크·실패한 CI·`main` 밖 수동 실행은 게시하지 않음 (REQ-DEPLOY-002) · 1·2단계

- **Given** `cd.yml`과, 운영 전환 뒤 처음 열린 같은 저장소 브랜치의 pull request(M4 4-5의 PR)
- **When**
  - 1단계: `deploy/ci/check-manifests.sh`의 워크플로 검사로 `decide` 잡 조건과 `publish`·`bump`의 `needs`·`if`를 읽고, 시험이 `wf-decide` 위반 사례 네 개에 같은 검사를 돌린다. ㉠은 자동 조건에서 head 저장소 조건 하나를 지운 것, ㉡은 수동 조건(`github.ref == 'refs/heads/main'`)을 지운 것, ㉢은 `bump`의 `needs`에서 `decide`를 지운 것(`publish`만 남아 `decide`에는 간접으로만 이어진다), ㉣은 수동 조건 묶음에서 `github.event_name == 'workflow_dispatch'`를 지운 것(수동 조건이 이벤트 종류 없이 자동 조건 묶음과 OR로만 이어진다)이다
  - 2단계: PR을 열기 전에 `gh run list --workflow cd.yml --limit 20 --json databaseId,createdAt,headSha,event,conclusion > "$V/cd-runs-before.json"`을 남긴다
  - 2단계: 그 PR의 CI가 끝난 뒤 같은 명령으로 `"$V/cd-runs-after.json"`을 남기고, 두 목록을 비교해 새로 생긴 실행마다 `gh run view <id> --json jobs`를 읽는다
  - 2단계: (읽기) `gh api /user/packages/container/problem-notebook/versions --paginate --jq '.[].metadata.container.tags[]' > "$V/ghcr-tags.txt"`로 패키지 태그 목록을 받고 `grep -c "sha-<PR head의 40자리>" "$V/ghcr-tags.txt"`를 센다. gh 인증에 `read:packages` 범위가 없어 이 호출이 실패하면 이 항목은 미확인이다
  - 2단계: `git fetch origin main && git log origin/main --author='github-actions' --grep '<PR head의 40자리>' --format=%H | wc -l`
- **Then**
  - 1단계: `decide` 조건에서 자동 실행의 네 조건(결론 `success`, 이벤트 `push`, 브랜치 `main`, head 저장소 = `github.repository`)은 `github.event_name == 'workflow_run'`과, 수동 실행의 조건(`github.ref`가 `refs/heads/main`)은 `github.event_name == 'workflow_dispatch'`와 각각 같은 AND 묶음 안에 있다. 조건의 글자가 있어도 자기 이벤트 종류와 묶이지 않았으면 통과가 아니다(`workflow_run` 실행의 `github.ref`는 기본 브랜치 `main`이라, 묶이지 않은 수동 조건은 자동 실행에서 늘 참이다). `publish`와 `bump`는 각자 `needs` 목록에 `decide`를 직접 둔다. `bump`가 `publish`를 거쳐서만 `decide`에 이어지는 간접 의존은 통과가 아니다(`needs` 문맥에는 직접 의존한 잡의 출력만 들어간다). 그래서 `decide`의 조건이 거짓이면 두 잡은 돌지 않고, `bump`는 `decide`의 출력을 읽는다. ㉠·㉡·㉢·㉣은 모두 `wf-decide` 원인 줄과 함께 거절된다.
  - 2단계: 두 목록을 비교해 새로 생긴 CD 실행이 없거나, 있다면 그 실행의 게시·갱신 잡이 모두 `skipped`다.
  - 2단계: 태그 목록에 그 PR head의 `sha-` 태그가 없고(`0`), `main`에 그 head를 원본으로 적은 갱신 커밋이 없다(`0`).
- 보조 확인(합격 조건 아님): 다른 계정의 포크에서 온 pull request가 있으면 같은 관찰을 한다. 포크의 실행은 head 저장소 조건에서 걸러진다. `main`이 아닌 브랜치에서 시작한 수동 실행은 일부러 만들지 않고 1단계의 정적 확인으로 갈음한다.

### AC-DEPLOY-003 — 태그 규칙, 존재 확인, 재사용, 커밋별 게시 (REQ-DEPLOY-003) · 1·2단계

- **Given** 1단계: `cd.yml`, `deploy/ci/check-manifests.sh`, `deploy/ci/image-exists.sh`와 가짜 레지스트리(토큰 발급과 매니페스트 `HEAD`를 흉내 내는 로컬 시험 서버). 2단계: M4 4-1의 첫 CD 실행(태그 `sha-<M>`이 아직 없음)과 M4 4-6의 M2 수동 실행(태그가 이미 있음)
- **When**
  - 1단계: `deploy/ci/check-manifests.sh; echo "exit=$?"`를 실행하고, 시험이 같은 워크플로 검사를 네 사례에 돌린다. ㉮는 실제 `cd.yml`에서 이미지 태그 값 하나를 `:latest`로 바꾼 위반 사례, ㉯는 실제 `cd.yml`에 `latest`와 `:latest`가 든 한국어 주석 줄만 더한 정상 사례(실제 파일에는 이미 `runs-on: ubuntu-latest`가 있다), ㉰는 빌드 단계의 `if`를 `${{ !cancelled() }}`로 바꾼 위반 사례, ㉱는 `publish`의 `cancel-in-progress`를 `true`로 바꾼 위반 사례다
  - 1단계: 시험이 `image-exists.sh`를 가짜 레지스트리에 대고 여덟 경우로 실행한다. 매니페스트 응답 200·404·401·403·429·500, 토큰 발급 401, 닫힌 포트다
  - 1단계: `yq '.jobs.publish' .github/workflows/cd.yml`로 게시 잡의 `concurrency`, 단계별 `if`, `continue-on-error`를 읽는다
  - 2단계: 첫 CD 실행과 M2 수동 실행의 게시 잡 로그에서 존재 확인 줄, 태그 줄, 이미지 라벨(게시 잡 안의 `docker buildx imagetools inspect` 출력)을 읽는다
- **Then**
  - 1단계: 검사 스크립트가 `exit=0`이다. ㉮는 `wf-latest`, ㉰는 `wf-step-conditions`, ㉱는 `wf-concurrency` 원인 줄과 함께 거절되고(§1의 위반 사례 조건), ㉯는 `exit=0`이다. 실행기 이름과 주석에는 걸리지 않는다.
  - 1단계: 200은 `exists=true`, 404는 `exists=false`이고 둘 다 종료 코드 0이다. 나머지 여섯 경우는 0이 아닌 종료 코드와 원인 한 줄로 끝나고 `exists=` 출력을 남기지 않는다.
  - 1단계: 빌드 단계의 `if`는 존재 확인 단계의 출력 `exists`를 `== 'false'`로, 재사용 줄 단계의 `if`는 `== 'true'`로 비교한다. 로그인·푸시 단계에는 `if`가 없거나 같은 방식의 비교만 있다. 이 단계들의 `if`에는 상태 함수(`always()`, `success()`, `failure()`, `cancelled()`)가 없고, 존재 확인 단계에 `continue-on-error`가 없다.
  - 1단계: 게시 잡의 `concurrency` 그룹 이름에 대상 커밋(`decide`의 출력 `commit`)이 들어가고 `cancel-in-progress`가 `false`다.
  - 2단계: 첫 CD 실행의 존재 확인 줄이 HTTP 404와 `exists=false`이고(spec.md A11), 빌드와 푸시가 돌았으며, 올린 태그는 `sha-<M의 40자리>` 하나뿐이다.
  - 2단계: 라벨 `org.opencontainers.image.source`가 `https://github.com/antam2010/problem-notebook`, `org.opencontainers.image.revision`이 그 커밋이다.
  - 2단계: M2 수동 실행의 존재 확인 줄이 HTTP 200과 `exists=true`이고(A11), 게시 잡은 "이미 있음, 재사용" 줄을 남기고 빌드·푸시하지 않으며, digest가 M2 자동 실행 때와 같다.

### AC-DEPLOY-004 — 원하는 이미지 기록 (REQ-DEPLOY-004) · 2단계

- **Given** AC-DEPLOY-001의 CD 실행
- **When**
  - `git fetch origin main && git log -3 --format='%H %an %s' origin/main > "$V/main-log.txt"`
  - `git show --stat <B>`, `git show <B> -- deploy/k3s/kustomization.yaml`
- **Then**
  - M 바로 다음 커밋 B의 작성자가 `github-actions[bot]`이다.
  - B가 바꾼 파일은 `deploy/k3s/kustomization.yaml` 하나이고, 바뀐 줄은 이미지 항목의 `newTag`·`digest` 두 줄뿐이다.
  - `newTag`는 `sha-<M>`, `digest`는 AC-DEPLOY-001의 digest다.
  - 커밋 메시지에 M과 digest가 있다.

### AC-DEPLOY-005 — 갱신 순서 (REQ-DEPLOY-005) · 1단계

- **Given** 시험이 만드는 임시 git 저장소: 커밋 C1 → C2 → C3, 이미지 항목에 C2가 기록되어 있다. 그리고 기록된 커밋을 풀 수 없는 임시 저장소 둘이 있다. 하나는 이미지 항목의 `newTag`가 그 저장소에 없는 커밋의 `sha-<40>`이고, 다른 하나는 어느 커밋과도 맞지 않는 옛 7자리다(얕은 이력에서 기록된 커밋이 빠진 경우와 같은 상황)
- **When**
  - `deploy/ci/test/`의 시험이 `bump-image.sh apply`를 자동 모드로 대상 C1, C2, C3에 대해 차례로 실행한다
  - 시험이 기록된 커밋을 풀 수 없는 두 저장소에서 `bump-image.sh apply`를 자동 모드로, 그 저장소의 머리 커밋을 대상으로 실행한다
  - `yq`로 `decide`·`bump`의 checkout 입력을 읽고, 시험이 `wf-source` 위반 사례(`bump`의 checkout에서 `fetch-depth: 0` 줄을 지운 것)에 검사 스크립트를 돌린다
- **Then**
  - C1(조상): 종료 코드 0, "건너뜀" 줄, 새 커밋 없음, 이미지 항목 그대로.
  - C2(같음): 종료 코드 0, 커밋 없음.
  - C3(자손): 종료 코드 0, 갱신 커밋 하나, 이미지 항목이 C3의 값.
  - 기록이 옛 7자리 태그(`f3caf2b` 형식)일 때도 같은 판정을 한다(시험 사례 하나).
  - 기록된 커밋을 풀 수 없는 두 경우: 종료 코드 1, 기록된 커밋을 풀 수 없다는 원인 줄, 새 커밋과 push 없음, 이미지 항목 그대로다. 풀지 못한 것을 조상 아님으로 읽어 갱신하지 않는다.
  - `decide`와 `bump`의 checkout은 `fetch-depth: 0`이다. 위반 사례는 §1의 조건대로 `wf-source` 원인 줄과 함께 거절된다.

### AC-DEPLOY-006 — 갱신 경합과 다시 시도 (REQ-DEPLOY-006) · 1단계

- **Given** 시험용 bare 저장소(가짜 원격)와, push 직전마다 다른 커밋을 원격 `main`에 넣고 받은 push 수를 세는 장치
- **When**
  - 시험이 세 경우로 `bump-image.sh apply`를 실행한다. (가) 첫 push만 거절된다. (나) 처음 세 push가 거절되고 네 번째 push는 받아들여진다. (다) 네 push가 모두 거절된다(첫 시도와 다시 시도 3번)
  - `yq '.jobs.bump.concurrency' .github/workflows/cd.yml`을 읽고, 시험이 `wf-concurrency` 위반 사례(`bump`의 `queue: max` 줄만 지운 것)에 검사 스크립트를 돌린다
- **Then**
  - (가) 첫 번째 다시 시도(모두 합쳐 두 번째 push)에서 성공하고, 원격 `main`에서 끼어든 커밋 위에 갱신 커밋이 쌓인다. 끼어든 커밋이 사라지지 않고 강제 push가 없다.
  - (나) 세 번째 다시 시도(모두 합쳐 네 번째 push)에서 성공하고 종료 코드는 0이다.
  - (다) 장치가 센 push가 4번이고, 그 뒤 0이 아닌 종료 코드로 끝나며, 원격에 갱신 커밋이 없다.
  - `concurrency`에 그룹 이름 `problem-notebook-image-bump`, `cancel-in-progress: false`, `queue: max`가 있다. 위반 사례는 `wf-concurrency` 원인 줄과 함께 거절된다.
  - spec.md A12가 틀린 것으로 드러나면 이 기대는 A12의 주석 회차에서 A12 증거와 함께 고친다. 그 전에는 `queue: max`가 없는 상태를 통과로 치지 않는다.
- 보조 확인(합격 조건 아님): 운영 전환 뒤 연달아 병합된 두 PR의 갱신 커밋이 쌓인 것을 관찰하면 기록한다. 대기한 실행의 시작 순서는 보장되지 않으므로(design.md §4) 순서는 판정하지 않는다.

### AC-DEPLOY-007 — 다시 돌지 않음, 이미지 항목만 바꾼 커밋, 부모 없는 커밋 (REQ-DEPLOY-007) · 1·2단계

- **Given** 1단계: 임시 저장소의 커밋들. P는 이미지 항목 두 줄만 바꾼 커밋, Q는 이미지 항목과 다른 파일을 함께 바꾼 커밋, P′는 P만 담은 브랜치를 `main`에 병합한 두 부모 병합 커밋, Q′는 다른 파일도 바꾼 브랜치를 병합한 두 부모 병합 커밋, Z는 저장소의 첫 커밋(부모 없음, `main`에서 도달 가능)이다. 2단계: AC-DEPLOY-004의 갱신 커밋 B
- **When**
  - 1단계: 시험이 `bump-image.sh classify`를 자동 모드로 P·Q·P′·Q′·Z에, 수동 모드로 P·P′·Z에 실행한다
  - 1단계: `cd.yml`에서 `publish`·`bump`가 `decide`의 판정으로 건너뛰는지 읽는다(검사 스크립트의 `wf-decide` 규칙)
  - 2단계: `gh run list --commit <B> --json databaseId,workflowName > "$V/runs-on-B.json"`
- **Then**
  - 자동 모드: P·P′는 "이미지 항목만"으로 판정되어 건너뜀 줄과 종료 코드 0으로 끝나고, 게시·갱신이 건너뛴다. Q·Q′는 진행으로 판정된다(종료 코드 0, 건너뜀 줄 없음).
  - 수동 모드: P·P′는 종료 코드 1로 거절되고, 그 이미지를 만든 코드 커밋을 고르라는 줄이 나온다.
  - Z는 두 모드 모두 종료 코드 1로 거절되고, 부모가 없어 판정할 수 없다는 줄이 나온다. 판정할 수 없는 커밋을 진행으로 치지 않는다.
  - `runs-on-B.json`이 빈 배열(`[]`)이다. B 때문에 CI나 CD가 새로 돌지 않았다.
  - 갱신 잡이 push에 쓰는 자격 증명은 `GITHUB_TOKEN`이다(`cd.yml` 정적 확인, 검사 스크립트의 `wf-bump` 규칙).

### AC-DEPLOY-008 — kustomize 묶음과 이미지 고정 (REQ-DEPLOY-008) · 1단계

- **Given** M1(렌더 부분)과 M3을 마친 작업 트리
- **When**
  - `kubectl kustomize deploy/k3s > "$V/render.yaml"`(또는 `kustomize build deploy/k3s`)
  - `yq '.. | select(has("image")) | .image' "$V/render.yaml"`
  - `yq 'select(.kind == "Job") | .spec.template.metadata.labels' "$V/render.yaml"`와 `yq 'select(.kind == "Service") | .spec.selector' "$V/render.yaml"`
  - `deploy/ci/check-manifests.sh; echo "exit=$?"`
  - 시험: 매니페스트 규칙마다 위반 사례 하나(§5.1의 `no-remote`·`no-secret`·`no-common-labels`·`image-entry`·`render`·`image-pin`·`smoke-labels`)에 검사 스크립트를 실행한다
  - `yq '.jobs."deploy-check"' .github/workflows/ci.yml | grep -nE '^[^#]*(continue-on-error|\|\|[[:space:]]*true|;[[:space:]]*true|set \+e)'`
  - `git diff origin/main...HEAD -- .github/workflows/ci.yml | grep -cE '^-[^-]'`
- **Then**
  - 렌더가 성공하고 이미지 세 개(`migrate`, `notebook`, 확인 Job)가 모두 `ghcr.io/antam2010/problem-notebook`과 `@sha256:<64자리>`를 담는다. `:latest`가 없다.
  - 확인 Job Pod 라벨이 Service 선택자의 키·값 쌍을 모두 담지 않는다. 지금 선택자 `app.kubernetes.io/name: problem-notebook`과 같은 쌍이 Job Pod 라벨에 없다.
  - 검사 스크립트가 `exit=0`이다.
  - 위반 사례 일곱 개가 모두 §1의 위반 사례 조건(그 규칙 이름의 원인 줄)으로 거절된다.
  - `ci.yml`에 `deploy-check` 잡이 있고 권한이 `contents: read`다. 그 잡에 `continue-on-error`가 없고 단계가 종료 코드를 삼키지 않는다(grep 결과 없음). 그래서 검사 스크립트가 실패하면 잡이 실패한다.
  - `ci.yml`의 diff에 지운 줄이 없다(`0`). 기존 `Verify`·`Docker build` 잡과 권한은 그대로이고 더한 줄만 있다.

### AC-DEPLOY-009 — 배포 경로는 Argo CD 하나 (REQ-DEPLOY-009) · 1단계

- **Given** 작업 트리
- **When**
  - `test -e deploy/k3s/deploy.sh; echo "exists=$?"`
  - `grep -rnE '^[^#]*kubectl([[:space:]]+[^[:space:]]+)*[[:space:]]+(apply|create|replace|patch|set|rollout|delete|edit|scale)([[:space:]]|$)' .github/ deploy/ scripts/ > "$V/kubectl-mutations.txt"; wc -l < "$V/kubectl-mutations.txt"`
    - 이 식은 `kubectl`과 동사 사이의 플래그와 값(`-n x`, `--context=x` 등)을 허용하고, `^[^#]*`로 `#` 뒤의 주석에 든 줄을 뺀다. 범위는 워크플로와 스크립트가 있는 `.github/`, `deploy/`, `scripts/`이고 README는 뺀다.
    - 줄 잇기(`\`)로 동사를 다음 줄에 쓴 명령은 이 식이 보지 못한다. 그런 명령은 코드 검토에서 본다.
    - 2026-12-05 작업 트리(`8cde045`)에서는 3줄이 나오고, 모두 지울 파일 `deploy/k3s/deploy.sh`의 줄이다.
- **Then**
  - `exists=1`이다(파일 없음).
  - 일치 줄이 `0`이다. 저장소의 워크플로와 스크립트는 클러스터를 바꾸지 않는다.
  - README의 비상 절차는 AC-DEPLOY-025가 확인한다.

### AC-DEPLOY-010 — 운영 객체 입양 (REQ-DEPLOY-010) · 1·2단계

- **Given** M1의 매니페스트(이미지 항목 = 운영 이미지 `f3caf2b`와 AS-1에서 읽은 digest)
- **When**
  - (관리자, AS-1) `kubectl -n problem-notebook get deployment,service,ingress -o yaml --show-managed-fields > "$V/live.yaml"`(Secret은 받지 않는다)
  - `kubectl kustomize deploy/k3s > "$V/render.yaml"`와 `yq 'select(.kind == "Deployment" or .kind == "Job") | .spec.template.spec.imagePullSecrets[].name' "$V/render.yaml"`
  - (관리자, AS-2) `kubectl kustomize deploy/k3s | kubectl diff -f - > "$V/adopt-diff.txt"; echo "exit=$?"` — 렌더는 오케스트레이터 PC나 서버 임시 폴더에서 한다. 종료 코드는 0 차이 없음, 1 차이 있음, 1보다 큼 오류로 읽는다(spec.md A14 ①)
  - `adopt-diff.txt`에서 바뀐 줄(`+`·`-`로 시작하는 줄, 머리 줄 `---`·`+++` 제외)을 뽑고, 아래 기록용 필드의 줄을 뺀다
    - `metadata.generation` 줄
    - `kubectl.kubernetes.io/last-applied-configuration` 주석의 키 줄과 그 값 줄
  - 관리자 대조(spec.md A2): `live.yaml`의 `metadata.managedFields`에서 관리자가 `kubectl-client-side-apply`가 아니고 `subresource`가 `status`가 아닌 항목을 `yq`로 뽑아 `"$V/other-managers.yaml"`에 두고, 그 항목의 `fieldsV1`에 있는 필드마다 운영 값과 렌더 값을 대조해 `"$V/other-managers-check.txt"`에 `<종류>/<이름> <필드 경로> <관리자> same|missing|different`를 한 줄씩 적는다
  - M4 4-3 (관리자): 감독 동기화가 적용할 리비전(처음에는 `main`의 B)을 `git archive <리비전> deploy/k3s | tar -x -C "$TMP"`로 꺼내 `kubectl kustomize "$TMP/deploy/k3s"`로 렌더하고, 위 diff와 관리자 대조를 그 렌더로 다시 한다(`"$V/adopt-diff-B.txt"`, `"$V/other-managers-check-B.txt"`). 렌더는 AS-2와 같은 곳에서 한다
  - 첫 감독 동기화 직후 (관리자) `kubectl -n problem-notebook rollout history deployment/problem-notebook`과 Application의 `status.sync.status`
- **Then**
  - 렌더의 `imagePullSecrets` 출력이 `ghcr-pull` 두 줄이다(Deployment와 확인 Job).
  - `exit=1`이다. 차이가 있고 오류는 없다. 바뀐 줄이 있는데 종료 코드가 0이거나, 바뀐 줄이 없는데 1이면 A14 ①이 틀린 것이므로 통과로 치지 않는다.
  - 기록용 필드를 뺀 나머지 바뀐 줄은 모두 둘 가운데 하나다. ① Deployment 두 컨테이너(`migrate`, `notebook`)의 `image:` 줄, ② 새 확인 Job 객체의 줄. `imagePullSecrets`, Service, Ingress, 환경 변수, 상태 확인 설정, 자원 값의 줄은 없다.
  - 목록 밖의 기록용 필드가 보이면 통과로 치지 않는다. 그 필드와 이유를 progress.md에 적고, 목록에 더할지 정하는 주석 회차를 연다.
  - `live.yaml`에 `managedFields` 항목이 하나 이상 있다(A14 ③). `other-managers-check.txt`의 줄은 모두 `same`이다. 예외는 필드 경로 `metadata.annotations."deployment.kubernetes.io/revision"` 하나이고, 그 필드를 가진 관리자가 누구든 뺀다(관리자 이름으로 가리지 않는다, spec.md A2). `missing`이나 `different`가 있으면 통과로 치지 않고, 그 필드와 관리자를 progress.md에 적은 뒤 매니페스트에 넣을지 정하는 주석 회차를 연다(A2). 그 필드가 `adopt-diff.txt`에 보였는지도 함께 적는다(A14 ②).
  - M4 4-3에서 다시 한 대조도 위 세 조건을 만족한다. 바뀐 `image:` 줄의 값은 그 리비전의 이미지다.
  - 첫 감독 동기화 직후 Application이 `Synced`이고, rollout revision이 9에서 10으로 한 번만 올랐다.

### AC-DEPLOY-011 — Application 정의와 관리 주체 (REQ-DEPLOY-011) · 1·2단계

- **Given** `deploy/argocd/application.yaml`과 AS-4로 적용한 AppProject·Application
- **When**
  - 1단계: 검사 스크립트의 Argo CD 객체 검사. 시험은 `app-source` 위반 사례(`targetRevision`만 `HEAD`로 바꾼 것)에도 같은 검사를 돌린다
  - 2단계: (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.spec.project} {.spec.source.repoURL} {.spec.source.path} {.spec.source.targetRevision} {.spec.destination.server} {.spec.destination.namespace}'`
  - 2단계: (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.metadata.annotations.argocd\.argoproj\.io/tracking-id}'`와 `kubectl -n argocd get appproject problem-notebook -o jsonpath='{.metadata.annotations.argocd\.argoproj\.io/tracking-id}'`
- **Then**
  - 1단계: 검사가 `exit=0`이고, 위반 사례는 `app-source` 원인 줄과 함께 거절된다.
  - 출력이 `problem-notebook https://github.com/antam2010/problem-notebook.git deploy/k3s main https://kubernetes.default.svc problem-notebook`이다.
  - 클러스터 객체의 필드가 Git의 `deploy/argocd/application.yaml`과 같다.
  - Application과 AppProject 객체 모두 추적 표지가 비어 있다. 다른 Application이 두 객체를 관리하지 않는다.

### AC-DEPLOY-012 — 자동 동기화 (REQ-DEPLOY-012) · 2단계

- **Given** M4 4-5에서 자동 동기화를 켠 Application과, 그 PR의 병합으로 생긴 갱신 커밋 B2
- **When**
  - (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.spec.syncPolicy}'`
  - (관리자) 자동 동기화를 켠 뒤 3분 간격으로 최대 네 번 `{.status.sync.revision} {.status.sync.status} {.status.health.status}`를 읽는다
  - (관리자, 연습) `kubectl -n problem-notebook label service problem-notebook app.kubernetes.io/name=drill --overwrite` 뒤 3분 안에 라벨을 다시 읽는다
- **Then**
  - `syncPolicy`에 `automated.selfHeal: true`가 있고 `automated.prune`은 `false`이거나 없으며 `retry.limit`이 `3`이다.
  - 사람이 동기화하지 않았는데 리비전이 B2가 되고 `Synced Healthy`가 된다.
  - Service 라벨이 다시 `problem-notebook`으로 돌아온다.

### AC-DEPLOY-013 — 실패한 동기화와 다시 시도 (REQ-DEPLOY-012) · 1·2단계

- **Given** 자동 동기화와 retry(첫 시도 뒤 3번)가 켜진 운영, 그리고 M4 4-7의 스위치·실패 연습. `CD_ENABLED`는 M4 4-6에서 `false`로 꺼 두었다. 연습 커밋은 둘이다
  - X: 확인 Job의 공개 확인 경로를 없는 경로로 바꾸고, Deployment 객체 자체의 `metadata.annotations`에 연습 표지(예: `problem-notebook.drill/marker: x`)를 더한다. Pod 템플릿(`spec.template`)은 건드리지 않는다.
  - Y: 확인 경로를 되돌리고 연습 표지 값을 `y`로 바꾼다. 표지는 지우지 않고 남긴다(plan.md M4 4-7).
  - 확인 경로는 확인 Job의 환경 변수 값이고, CI의 확인 코드 시험은 대상 주소와 경로를 스스로 주입하므로(AC-DEPLOY-023) X·Y도 CI를 통과한다.
- **When**
  - 1단계: 검사 스크립트의 `app-sync` 규칙을 세 사례에 돌린다. ㉮ 실제 `application.yaml`에서 `spec.syncPolicy` 블록을 지운 것(design.md §3.4의 처음 상태, 정상 사례. M4 4-5 뒤의 실제 파일은 켠 뒤 상태이므로 지운 복사본으로 만든다), ㉯ ㉮에 M4 4-5의 변경(`automated`의 `selfHeal: true`·`prune: false`와 `retry`)만 더한 정상 사례, ㉰ ㉯에서 `prune` 값만 `true`로 바꾼 위반 사례
  - 2단계: M4 4-5 PR의 `deploy/argocd/application.yaml`에서 `yq '.spec.syncPolicy.retry.limit'`를 읽고, 그 PR의 CI에서 `deploy-check` 잡의 결론을 읽는다
  - 2단계: (관리자) X 병합 뒤 1분 간격으로 `kubectl -n argocd get application problem-notebook -o jsonpath='{.status.operationState.operation.sync.revision} {.status.operationState.operation.initiatedBy.automated} {.status.operationState.phase} {.status.operationState.retryCount} {.status.sync.status}'`를 읽는다
  - 2단계: (관리자) 같은 동안 `kubectl -n problem-notebook get pod -l app.kubernetes.io/name=problem-notebook -o jsonpath='{.items[*].metadata.uid}'`와 `kubectl -n problem-notebook get deployment problem-notebook -o jsonpath='{.metadata.annotations.deployment\.kubernetes\.io/revision} {.status.readyReplicas}'`를 읽는다
  - 2단계: Y를 병합한 뒤 같은 값을 읽는다
- **Then**
  - 1단계: ㉮·㉯는 `exit=0`이고, ㉰는 `app-sync` 원인 줄과 함께 거절된다. 검사 스크립트는 design.md §3.4의 두 상태만 받는다.
  - 2단계: 4-5 PR의 `retry.limit`이 `3`이고 그 PR의 `deploy-check`가 `success`다.
  - X 병합 뒤 사람이 시작하지 않은 operation(`initiatedBy.automated`가 `true`)이 X의 리비전(`operation.sync.revision`)으로 시작된다.
  - 그 operation은 `retryCount`가 정확히 `3`인 채로 `Failed`가 되어 끝나고(X는 늘 실패하므로 다시 시도를 모두 쓴다, spec.md A13), Y를 병합할 때까지 `phase`가 `Failed`로 남는다. X에 대해 새 operation이 시작되지 않는다.
  - X·Y 동안 `notebook` Pod의 uid와 Deployment의 `deployment.kubernetes.io/revision` 값이 연습 전과 같고 `readyReplicas`가 1이다. 워크로드는 그대로다. `metadata.generation`은 주석 변경으로도 오를 수 있어 판정에 쓰지 않는다.
  - Y 병합 뒤 사람이 시작하지 않은 operation이 Y의 리비전으로 `Succeeded`가 되어 끝난다.
- A13이 틀린 경우: `retryCount`가 3이 아니거나 X로 새 operation이 시작되면 통과로 치지 않고, 관찰값을 progress.md에 적은 뒤 spec.md A13의 주석 회차를 연다.
- 미확인 조건: X 병합 뒤 10분 안에 자동 operation이 시작되지 않으면 연습을 멈춘다. 멈춰도 Y를 병합해 확인 경로를 되돌리고 `CD_ENABLED`를 `true`로 되돌린다(plan.md M4 4-7). 이 인수 기준과 AC-DEPLOY-023의 2단계는 미확인으로 남고, 수동 동기화로 대신하지 않는다. 이 연습은 REQ-DEPLOY-012의 자동 다시 시도를 보려는 것이고, `spec.syncPolicy.retry`가 사람이 시작한 동기화에도 쓰이는지는 확인하지 않았기 때문이다.

### AC-DEPLOY-014 — 스위치 K1: `CD_ENABLED` (REQ-DEPLOY-013) · 1·2단계

- **Given** 1단계: `cd.yml`. 2단계: M4 4-6에서 `CD_ENABLED`를 `false`로 끈 상태로 한 AC-DEPLOY-013의 연습
- **When**
  - 1단계: `bump` 잡 조건과 `publish` 잡 조건을 읽고, 시험이 `wf-switch` 위반 사례(`bump`의 `vars.CD_ENABLED == 'true'`를 `vars.CD_ENABLED != 'false'`로 바꾼 것)에 검사 스크립트를 돌린다
  - 2단계: 커밋 X·Y에 대한 CD 실행의 잡 결과와 `main`의 이미지 항목을 읽는다
- **Then**
  - `bump` 조건은 "수동 실행이거나 `vars.CD_ENABLED == 'true'`"이고, `publish` 조건에는 `CD_ENABLED`가 없다. 위반 사례는 `wf-switch` 원인 줄과 함께 거절된다.
  - X·Y에 대해 게시 잡은 `success`, 갱신 잡은 `skipped`이고, 이미지 항목과 Deployment 이미지는 연습 전과 같다.
  - 연습을 마치거나 멈춘 뒤 `CD_ENABLED`가 다시 `true`다(설정 화면 확인).

### AC-DEPLOY-015 — 스위치 K2: 자동 동기화 꺼짐 (REQ-DEPLOY-013) · 2단계

- **Given** AS-4로 자동 동기화 없이 만든 Application과, 이미 `main`에 있는 갱신 커밋 B
- **When**
  - (관리자) Application의 `{.status.sync.status}`, Deployment 이미지, rollout revision을 읽는다
  - (관리자, 연습) Service 라벨 `app.kubernetes.io/name`을 `drill`로 바꾸고 4분 뒤 다시 읽은 다음, 손으로 원래 값으로 되돌린다
- **Then**
  - Application은 `OutOfSync`이고, Deployment 이미지는 `f3caf2b`이며 rollout revision은 9 그대로다.
  - 4분 뒤에도 라벨이 `drill`이다. Argo CD가 되돌리지 않았다.
  - 연습 뒤 라벨이 `problem-notebook`이다.

### AC-DEPLOY-016 — 첫 배포 감독 (REQ-DEPLOY-014) · 2단계

- **Given** AC-DEPLOY-015를 마친 상태
- **When**
  - Application의 `metadata.creationTimestamp`와 `git log -1 --format=%cI <M>`을 비교한다
  - 감독 동기화마다 그 전에 (관리자) 리소스별 상태 `{range .status.resources[*]}{.kind} {.name} {.status}{"\n"}{end}`와 `{.spec.syncPolicy}`를 저장한다. Service나 Ingress가 `OutOfSync`이면 사용자가 화면 diff로 차이를 보고 결과를 progress.md에 적는다
  - 감독 동기화마다 (관리자 또는 사용자 화면) 수동 동기화를 한 뒤 `{.status.operationState.operation.initiatedBy.automated} {.status.operationState.phase} {.status.sync.revision}`과 AC-DEPLOY-022의 확인을 본다
  - progress.md에 기록한 시각 순서(감독 동기화마다 상태 저장과 수동 동기화, AC-DEPLOY-022 통과, 자동 동기화 켜기)를 본다
- **Then**
  - Application은 M이 병합된 뒤에 만들어졌다.
  - 첫 감독 동기화 전 Deployment는 `OutOfSync`다.
  - 그 밖에 `OutOfSync`인 리소스는 Service·Ingress뿐이고, 그렇다면 화면 diff의 차이는 추적 표지뿐이다.
  - 확인 Job은 목록에 없거나, 있다면 동기화 상태 값이 비어 있다(훅은 동기화 상태를 갖지 않는다, spec.md A10).
  - 감독 동기화 operation은 모두 사람이 시작했다(`initiatedBy.automated`가 `true`가 아님). 그 가운데 AC-DEPLOY-022를 통과한 것은 `Succeeded`로 끝났고 리비전이 B다(§1 표기).
  - 감독 동기화마다 상태 저장이 수동 동기화보다 앞서고, 저장한 `syncPolicy`에 `automated`가 없다. 자동 동기화는 AC-DEPLOY-022가 통과한 뒤에 켜졌다.

### AC-DEPLOY-017 — 토큰 범위와 빌드 중 자격 증명 (REQ-DEPLOY-015) · 1단계

- **Given** `cd.yml`, `ci.yml`, `deploy/ci/image-exists.sh`와 가짜 레지스트리
- **When**
  - 검사 스크립트의 워크플로 검사(또는 yq)로 잡별 `permissions`, 게시 잡의 단계 순서와 단계별 `env`, 잡 수준 `env`, checkout 입력, 갱신 잡의 단계, `secrets.` 참조를 읽는다
  - 시험이 위반 사례 네 개에 검사 스크립트를 돌린다. `wf-permissions`(`bump`에 `packages: write` 한 줄을 더함), `wf-credentials`(존재 확인 단계의 토큰 `env`를 잡 수준으로 옮김), `wf-bump`(`bump`에 `npm ci` 단계 하나를 더함), `wf-secrets`(`secrets.GITHUB_TOKEN` 하나를 다른 비밀값 이름으로 바꿈)
  - 시험이 `image-exists.sh`를 있음·없음·오류 경우에 격리 환경으로 실행한다. 격리 환경은 빈 임시 `HOME`·`TMPDIR`, 빈 임시 `GITHUB_OUTPUT`·`GITHUB_ENV` 파일, 가짜 토큰 문자열, 가짜 bearer 토큰을 발급하는 가짜 레지스트리, `PATH` 맨 앞에 둔 `curl` 대역(받은 인자를 시험 작업 폴더의 파일에 적은 뒤 진짜 `curl`을 부른다)이다. 실행 전에 표지 파일 `$MARK`를 만든다
  - 실행 뒤 `find "$HOME_T" "$TMPDIR_T" /tmp -newer "$MARK" -type f -exec grep -l -e "$FAKE_TOKEN" -e "$FAKE_BEARER" {} +`로 가짜 문자열이 든 새 파일을 찾는다
- **Then**
  - 최상위 `permissions`는 `{}`다. `decide`는 `contents: read`, `publish`는 `contents: read`와 `packages: write`, `bump`는 `contents: write`만 가진다.
  - 게시 잡에서 두 checkout, 존재 확인, 이미지 빌드, 로그인·푸시 단계는 이 순서로 놓인다. 이 순서는 상대적인 순서이고(두 checkout 사이의 순서는 따지지 않는다), 재사용 줄 단계(AC-DEPLOY-003)는 존재 확인과 로그인·푸시 사이에 둔다.
  - 게시 잡의 YAML에서 `secrets.GITHUB_TOKEN`이나 `github.token`을 적어 넘기는 곳은 존재 확인 단계와 로그인·푸시 단계의 단계 수준 `env`뿐이다. 잡 수준 `env`와 빌드 단계에는 없다. checkout이 `token` 입력의 기본값으로 받기에만 쓰고 단계 끝에 지우는 토큰은 YAML에 적히지 않으므로 이 항목의 대상이 아니다(design.md §3.7).
  - 게시 잡의 두 checkout은 모두 `persist-credentials: false`다.
  - 존재 확인 단계는 `GITHUB_ENV`에 쓰지 않는다.
  - 위반 사례 네 개는 각 규칙 이름의 원인 줄과 함께 거절된다.
  - 시험에서 `find` 결과가 없고, 임시 `HOME`·`TMPDIR`에 새 파일이 없다.
  - `curl` 대역의 인자 기록에 가짜 토큰과 가짜 bearer 문자열이 없다(토큰은 표준 입력으로만 넘긴다).
  - 임시 `GITHUB_ENV`가 비어 있고, `GITHUB_OUTPUT`에는 `exists=` 한 줄만 있다(오류 경우에는 아무 줄도 없음).
  - 표준 출력·표준 오류·`GITHUB_OUTPUT` 어디에도 가짜 토큰 문자열과 가짜 bearer 문자열이 없다.
  - 갱신 잡에 `setup-node`, `npm`, `docker build` 단계가 없다.
  - `secrets.` 참조는 `secrets.GITHUB_TOKEN` 말고 없다.
  - `ci.yml`의 모든 잡 권한이 `contents: read`다.

### AC-DEPLOY-018 — 자체 실행기·클러스터 자격 증명 없음 (REQ-DEPLOY-016) · 1·2단계

- **Given** 작업 트리, 그리고 운영 전환 전후의 `argocd` 네임스페이스
- **When**
  - 1단계: `yq '.jobs[]."runs-on"' .github/workflows/*.yml | sort -u > "$V/runs-on.txt"`, 그리고 시험이 `wf-runner` 위반 사례(`cd.yml`의 한 잡 `runs-on`을 사용자 정의 라벨 `mini-server-01`로 바꾼 것)에 검사 스크립트를 돌린다
  - 1단계: `grep -rniE '^[^#]*(kubeconfig|certificate-authority|client-key)' .github/ deploy/`
  - 2단계: (관리자) `kubectl -n argocd get secrets -l argocd.argoproj.io/secret-type=repository -o name`와 `-l argocd.argoproj.io/secret-type=repo-creds -o name`(이름만, 운영 전환 전후)
  - 2단계: A4 확인(spec.md §2.2, 비밀값을 읽지 않음). AS-4 전 `repo-creds` Secret 이름의 줄 수와, AS-4 뒤 (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.status.sync.status} {.status.conditions[*].type}'`
  - 2단계: (사용자, US-3) Argo CD 화면의 저장소 목록(Settings의 Repositories)에서 `https://github.com/antam2010/problem-notebook.git` 항목이 있는지 보고 progress.md에 적는다
- **Then**
  - `runs-on.txt`의 값이 모두 `ubuntu-`로 시작하는 GitHub 호스티드 라벨이다. `self-hosted`나 사용자 정의 라벨이 없다. 위반 사례는 `wf-runner` 원인 줄과 함께 거절된다.
  - kubeconfig류 검색 결과가 없다.
  - 저장소 자격 증명 Secret 이름 목록이 운영 전환 전후로 같다. 이 저장소를 위해 새로 만든 것이 없다.
  - `repo-creds` Secret 줄 수가 0이다. 0이 아니면, 사용자가 Argo CD 화면에서 이 저장소 주소와 겹치는 템플릿이 없다고 확인한 기록이 progress.md에 있다.
  - 저장소 목록에 이 저장소 주소의 항목이 없다는 사용자 기록이 progress.md에 있다. 이름만 보는 Secret 목록으로는 같은 주소로 이미 등록된 `repository` Secret을 가려내지 못하기 때문이다. 항목이 있으면 통과로 치지 않고 사용자가 처리를 정한다.
  - AS-4 뒤 동기화 상태가 `Unknown`이 아니고 조건에 `ComparisonError`가 없다.
  - 자격 증명 없이 Application이 `Synced`다(AC-DEPLOY-016).

### AC-DEPLOY-019 — AppProject 경계와 Pod Security (REQ-DEPLOY-017) · 1·2단계

- **Given** `deploy/argocd/appproject.yaml`, AS-3·AS-4를 마친 클러스터
- **When**
  - 1단계: 검사 스크립트의 AppProject 검사. 시험은 위반 사례 두 개에 같은 검사를 돌린다. ㉠ `clusterResourceBlacklist` 항목을 지운 것, ㉡ `namespaceResourceWhitelist`에 `apps/ReplicaSet`을 더한 것
  - 2단계: (관리자) `kubectl -n argocd get appproject problem-notebook -o yaml > "$V/appproject.yaml"`
  - 2단계: (관리자) `kubectl get namespace problem-notebook -o jsonpath='{.metadata.labels.pod-security\.kubernetes\.io/enforce}'`
  - (관리자, AS-3의 라벨 적용 뒤) 특권 컨테이너를 가진 Pod 매니페스트를 `kubectl -n problem-notebook apply --dry-run=server -f -`로 보낸다
  - AS-3의 `kubectl label --dry-run=server` 출력
- **Then**
  - 1단계 검사와 2단계 객체 모두에서 `sourceRepos`가 이 저장소 하나, `destinations`가 `https://kubernetes.default.svc`의 `problem-notebook` 하나, `clusterResourceWhitelist`가 비어 있고 `clusterResourceBlacklist`가 `group: '*'`, `kind: '*'` 항목 하나이며, `namespaceResourceWhitelist`가 Deployment·Service·Ingress·Job 네 개다(ReplicaSet·Pod 없음).
  - ㉠은 `appproject-cluster`, ㉡은 `appproject-scope` 원인 줄과 함께 거절된다.
  - 라벨 값이 `restricted`다.
  - 특권 Pod 요청이 PodSecurity `restricted` 위반으로 거절된다.
  - AS-3의 dry-run 출력에 운영 Pod에 대한 위반 경고가 없다.

### AC-DEPLOY-020 — 추적하지 않는 Secret은 지우지 않음 (REQ-DEPLOY-018) · 1·2단계

- **Given** 첫 동기화 전에 (관리자) 두 Secret의 `{.metadata.uid} {.metadata.resourceVersion}`을 기록했다(값은 읽지 않음)
- **When**
  - 1단계: `grep -rnE '^[[:space:]]*kind:[[:space:]]*Secret[[:space:]]*$' deploy/k3s deploy/argocd`. 매니페스트 원본만 본다. `deploy/ci/`의 검사 스크립트와 `deploy/ci/test/`의 시험은 보지 않는다
  - 2단계: 첫 동기화 뒤와 B2 동기화 뒤 (관리자) 같은 두 값과 `{.metadata.annotations.argocd\.argoproj\.io/tracking-id}`를 읽는다
  - 2단계: (관리자) Application `status.resources`에서 `kind`가 `Secret`인 항목을 센다
- **Then**
  - grep 결과가 없다.
  - 두 Secret의 `uid`와 `resourceVersion`이 기록과 같다.
  - 추적 표지가 비어 있다.
  - Application 리소스 목록에 Secret이 없다.

### AC-DEPLOY-021 — 로그와 비밀번호 (REQ-DEPLOY-018) · 1·2단계

- **Given** 작업 트리, 그리고 운영 전환 동안의 CD 실행과 확인 Job
- **When**
  - 1단계: `grep -nE '^[^#]*(\bset[[:space:]]+-[A-Za-z]*x|\bset[[:space:]]+-o[[:space:]]+xtrace|\bbash[[:space:]]+-[A-Za-z]*x)' deploy/ci/*.sh deploy/ci/test/*.sh .github/workflows/cd.yml > "$V/scan/xtrace.txt"`. `set -x`, `set -euxo pipefail` 같은 묶음 플래그, `set -o xtrace`, `bash -x`를 모두 잡고, `cd.yml`의 `run:` 블록도 본다
  - 1단계: 그 결과를 예외 줄과 나머지로 나눠 센다. 예외 줄 수는 `grep -cE "^deploy/ci/test/image-exists-test\.sh:[0-9]+:run_case 'xtrace \(bash -x로 불러도 토큰이 찍히지 않음\)' xtrace_case$" "$V/scan/xtrace.txt"`, 나머지 줄 수는 같은 정규식에 `-v`를 더한 `grep -vcE`로 센다
  - 1단계 예외의 이유와 범위: `deploy/ci/test/image-exists-test.sh`의 `xtrace` 사례는 제품 스크립트 `image-exists.sh`를 일부러 `bash -x`로 불러, 셸 추적을 켜고 불러도 토큰과 bearer 토큰이 찍히지 않음을 증명하는 누출 시험이다(REQ-DEPLOY-018, AC-DEPLOY-017). 위 검색에 걸리는 것은 이 사례의 이름 문자열이 든 `run_case` 줄 하나다. 예외는 이 한 줄만 파일 이름과 줄 내용 전체로 고정해 빼고, 줄 번호는 보지 않는다. 제품 스크립트(`deploy/ci/*.sh`)와 `cd.yml`에는 예외가 없다. 같은 시험 파일의 다른 줄이나 다른 시험 파일에 새로 생긴 셸 추적 줄은 나머지로 센다
  - 1단계 예외의 유효 조건: 이 예외는 `xtrace` 사례가 있고 통과하는 동안에만 유효하다. `bash deploy/ci/test/image-exists-test.sh > "$V/image-exists-test.txt"`(AC-DEPLOY-017과 같은 시험)를 돌리고 `grep -c '^PASS: xtrace ' "$V/image-exists-test.txt"`로 통과 줄을 센다
  - 2단계: 운영 전환 동안의 CD 실행 로그를 모두 `gh run view <id> --log > "$V/run-<id>.log"`로 받고, (관리자) 확인 Job 로그를 받아 `grep -nE 'eyJ|postgres://|postgresql://|DATABASE_URL=|LITELLM_API_KEY|BEGIN |ghp_|github_pat_|ghs_'`로 찾는다. 결과는 `$V/scan/`에 쓴다
  - 2단계: `grep -rn --exclude-dir=cmd --exclude-dir=scan 'argocd-initial-admin-secret' "$V"`
- **Then**
  - 1단계 예외 줄 수가 `1`, 나머지 줄 수가 `0`이고, 시험 출력의 `xtrace` 통과 줄 수가 `1`이다. 사례를 지우거나 이름을 바꾸거나 같은 줄을 하나 더 두면 예외 줄 수가 `1`이 아니게 되어 이 기준이 실패하므로, 그때는 이 기준을 함께 고친다.
  - 2단계의 두 검색 결과가 없다.

### AC-DEPLOY-022 — 첫 동기화 뒤 확인 통과 (REQ-DEPLOY-019) · 2단계

- **Given** AC-DEPLOY-016의 감독 동기화 가운데 B(§1 표기)를 적용한 것
- **When**
  - (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.status.sync.status} {.status.health.status} {.status.sync.revision} {.status.operationState.phase}'`
  - (관리자) `kubectl -n problem-notebook get job problem-notebook-smoke -o jsonpath='{.status.succeeded}'`와 그 로그
  - (관리자) `kubectl -n problem-notebook get pod -l app.kubernetes.io/name=problem-notebook -o jsonpath='{.items[*].status.containerStatuses[?(@.name=="notebook")].imageID}'`
  - `git show <status.sync.revision>:deploy/k3s/kustomization.yaml | yq '.images[0].digest'`
  - 오케스트레이터 PC: `curl -sS -w ' %{http_code}' https://notebook.daeho.shop/api/healthz`
- **Then**
  - 출력이 `Synced Healthy <B> Succeeded`다.
  - 확인 Job의 `succeeded`가 `1`이고, 로그는 확인마다 한 줄씩 세 줄이며 모두 성공이다.
  - Pod `imageID`의 digest가 `status.sync.revision`(= B)의 이미지 항목 digest와 같다(REQ-DEPLOY-019).
  - `curl` 출력이 `ok 200`이다.

### AC-DEPLOY-023 — 확인 실패 (REQ-DEPLOY-019) · 1·2단계

- **Given** 1단계: 확인 Job 매니페스트에서 꺼낸 확인 코드와, 경로별로 받은 요청 수를 세는 로컬 시험 서버. 시험은 코드만 꺼내고, 확인 대상 주소와 경로는 매니페스트의 값을 읽지 않고 환경 변수로 주입한다. 그래서 매니페스트의 확인 경로를 바꾼 연습 커밋 X에서도 이 시험은 통과한다. 시도별 제한 시간(5초)과 다시 시도 간격(3초)은 확인 코드의 고정값을 그대로 쓴다(design.md §3.5). 확인은 셋이다. ⓐ 클러스터 안 상태 확인(200과 `ok`), ⓑ 공개 상태 확인(200과 `ok`), ⓒ 로그인 화면(200). 시험 서버는 정상 대상(200 `ok`)과 실패 대상 다섯 가지(200이지만 본문이 `ok`가 아님, 503 `unavailable`, 404, 닫힌 포트, 요청을 받고 30초 동안 답하지 않는 응답 지연)를 흉내 낸다. 2단계: AC-DEPLOY-013의 커밋 X와 그 자동 operation
- **When**
  - 1단계: 시험이 실패 대상마다 겨냥한 확인 하나에만 그 대상을 주고, 나머지 두 확인에는 정상 대상을 주어 실행한다. 겨냥하는 확인은 본문 다름 → ⓐ·ⓑ 각각, 503 → ⓐ·ⓑ·ⓒ 각각, 404 → ⓐ·ⓑ·ⓒ 각각, 닫힌 포트 → ⓐ·ⓑ·ⓒ 각각, 응답 지연 → ⓑ이다(실패 실행 열두 번). 응답 지연 실행은 시작부터 끝날 때까지 걸린 시간을 잰다
  - 1단계: ⓒ에만 본문 다름 대상을 준 실행 한 번과, 세 확인 모두 정상 대상인 실행 한 번을 더한다
  - 2단계: (관리자) X의 operation 동안 확인 Job 상태와 로그, Application `operationState`, `notebook` Pod uid를 읽는다
- **Then**
  - 1단계: 실패 실행 열두 번은 모두 0이 아닌 종료 코드와, 겨냥한 확인의 이름이 든 실패 줄 하나로 끝난다. 응답 본문 전체나 헤더를 출력하지 않는다.
  - 1단계: HTTP로 답하는 실패 대상(본문 다름, 503, 404)에서는 겨냥한 확인의 경로가 받은 요청이 6번이다(첫 시도 뒤 5번 다시 시도).
  - 1단계: 응답 지연 실행에서도 ⓑ의 경로가 받은 요청이 6번이고(시도마다 5초 제한 시간에 걸려 다음 시도로 간다), 실행은 60초 안에 끝난다. design.md §3.5의 계산으로는 6×5 + 5×3 = 45초다. 그래서 응답하지 않는 대상에서도 확인 코드가 기한 전에 실패 줄을 남긴다.
  - 1단계: ⓒ에만 본문 다름 대상을 준 실행과 모두 정상인 실행은 종료 코드 0이다. 로그인 확인은 상태 코드만 본다.
  - 2단계: 확인 Job이 실패하고 그 자동 operation이 `Failed`가 되며, Deployment는 `Healthy`로 남고 `notebook` Pod uid가 그대로다(AC-DEPLOY-013과 같은 관찰).

### AC-DEPLOY-024 — 되돌리기 (REQ-DEPLOY-020) · 1·2단계

- **Given** 1단계: 임시 저장소 시험. 2단계: 자동 동기화가 켜진 운영에서 B(I1) 다음에 B2(I2)가 배포된 상태(M4 4-6)
- **When**
  - 1단계: 시험이 수동 모드로 `bump-image.sh classify`를 잘못된 대상 넷으로 실행한다. 40자리가 아닌 값, `main`에서 도달할 수 없는 커밋, 이미지 항목만 바꾼 커밋(AC-DEPLOY-007의 P), 부모 없는 커밋(AC-DEPLOY-007의 Z)이다
  - 2단계(R1): 되돌리기 절차(design.md §5.2)를 따른다. `CD_ENABLED`를 `false`로 바꾸고, `gh run list --workflow cd.yml --json status --jq '[.[] | select(.status != "completed")] | length'`가 `0`인 것을 기록한 뒤, `git revert <B2>`를 PR로 `main`에 넣고(병합 커밋 R), R에 대한 CI·CD 실행(`decide`의 건너뜀 줄 포함), Application 리비전, Pod `imageID`를 읽는다
  - 2단계(R2): `CD_ENABLED`는 `false`인 채로 같은 값이 `0`인 것을 다시 기록하고, 사용자 승인을 받아 `gh workflow run cd.yml --ref main -f commit=<M2>`를 실행한 뒤 같은 값을 읽는다
- **Then**
  - 1단계: 네 입력 모두 0이 아닌 종료 코드와 원인 한 줄로 끝나고 아무것도 바뀌지 않는다. 이미지 항목만 바꾼 커밋의 원인 줄은 그 이미지를 만든 코드 커밋을 고르라고 알린다.
  - R1: R을 병합할 때 `CD_ENABLED`가 `false`였고 끝나지 않은 CD 실행 수가 `0`이었다(기록).
  - R에 대해 CI는 돌고, CD의 `decide`가 R을 첫 부모 기준으로 이미지 항목만 바꾼 병합 커밋으로 판정해 게시·갱신 잡이 모두 `skipped`다. 이미지 항목이 I1로 돌아가고, Argo CD가 사람 손 없이 R로 동기화해 Pod digest가 I1이 된다.
  - R2: 고정 실행을 시작할 때 `CD_ENABLED`가 `false`였고 끝나지 않은 CD 실행 수가 `0`이었다(기록).
  - 수동 실행 뒤 `github-actions[bot]`의 고정 커밋이 생기고 Pod digest가 I2로 돌아온다. 그 고정 커밋에 대한 워크플로 실행은 없다.
  - `CD_ENABLED`는 M4 4-7이 끝나거나 멈출 때까지 `false`로 두었다가 `true`로 되돌린다(AC-DEPLOY-014에서 확인).

### AC-DEPLOY-025 — 문서 정합 (REQ-DEPLOY-021) · 3단계

- **Given** sync 단계를 마친 작업 트리. `T=.moai/project/tech.md`, `P=.moai/project/product.md`, `S=.moai/project/structure.md`, `N=problem-notebook-spec.md`, `R=README.md`다. 절 범위는 제목의 번호(`^## 2\.` 등)로 자르므로, sync 단계는 대상 절의 제목 글을 바꾸더라도 번호는 그대로 둔다
- **범위와 예외**(spec.md REQ-DEPLOY-021)
  - 대상 절은 REQ-DEPLOY-021이 꼽은 절이다. README는 배포 절의 제목이 바뀔 수 있어 파일 전체를 센다. 2026-12-05 기준으로 README의 옛 표현은 모두 배포 절(`:157`, `:173`, `:174`)에 있다.
  - 예외 E1: `tech.md` §3.9는 대체된 결정의 기록이라 옛 표현을 세지 않는다. 대신 `대체`가 있어야 한다(14번).
  - 예외 E2: 옛 표현을 세는 절 범위(1·2·3·4·9·10번)에서는 `대체`나 `은퇴`가 함께 든 줄을 세지 않는다. 지난 결정이나 은퇴한 파일을 밝히는 줄이기 때문이다. `product.md`의 표 행(5~8번)은 한 줄이 한 행이라 이 예외를 두지 않는다.
  - 범위 밖: spec.md §7 "배포와 무관한 문서 절의 로그인 설명"에 꼽은 줄.
- **When** 아래 명령을 모두 실행한다. 1~19번의 "지금"은 2026-12-05 작업 트리(`8cde045`)에서, 20~28번의 "지금"은 sync 단계 문서 수정 전인 2026-12-09 작업 트리(`fad7bbd`)에서 잰 값이다. 20~28번은 REQ-DEPLOY-021의 절별 내용을 절마다 확인하고, 절과 명령 번호의 대응은 §3.1에 있다
  - 옛 표현(지금 상태를 말하는 문장)
    1. tech.md §2: `sed -n '/^## 2\./,/^## 3\./p' "$T" | grep -vE '대체|은퇴' | grep -cE 'HTTP Basic|NOTEBOOK_(USER|PASSWORD)'` — 지금 2(`:62`, `:63`)
    2. tech.md §4: `sed -n '/^## 4\./,/^## 5\./p' "$T" | grep -vE '대체|은퇴' | grep -cE 'HTTP Basic|NOTEBOOK_(USER|PASSWORD)|운영 배포 SPEC에서 정한다'` — 지금 3(`:178`, `:179`, `:210`)
    3. tech.md §5: `sed -n '/^## 5\./,/^## 6\./p' "$T" | grep -vE '대체|은퇴' | grep -cE 'HTTP Basic|배포 워크플로의 권한은 로드맵 6에서 정한다'` — 지금 2(`:218`, `:229`)
    4. tech.md §7: `sed -n '/^## 7\./,/^## 8\./p' "$T" | grep -vE '대체|은퇴' | grep -cE '아직 없다|self-hosted|server-mini2|v\*. 태그|deploy\.sh.를 손으로'` — 지금 4
    5. product.md 로드맵 6: `grep -E '^\| 6 \|' "$P" | grep -cE 'server-mini2|self-hosted'` — 지금 1
    6. product.md OI-02: `grep -E '^\| OI-02 \|' "$P" | grep -c 'LiteLLM이 이미 있는지'` — 지금 1
    7. product.md OI-04: `grep -E '^\| OI-04 \|' "$P" | grep -c '서브도메인을 정해야 한다'` — 지금 1
    8. product.md OI-05: `grep -E '^\| OI-05 \|' "$P" | grep -c '운영 배포 SPEC의 선행 조건이다'` — 지금 1
    9. structure.md §5: `sed -n '/^## 5\./,/^## 6\./p' "$S" | grep -vE '대체|은퇴' | grep -cE 'server-mini2|self-hosted|deploy\.sh'` — 지금 4
    10. problem-notebook-spec.md §5: `sed -n '/^## 5\./,/^## 6\./p' "$N" | grep -vE '대체|은퇴' | grep -cE 'HTTP Basic|미정|운영 환경에서 지정'` — 지금 2(`:72`, `:75`)
    11. README: `grep -cE 'deploy/k3s/deploy\.sh|docker push' "$R"` — 지금 3
  - 있어야 할 내용
    12. README·tech.md·structure.md: `grep -c 'Argo CD' "$R" "$T" "$S"` — 지금 각 0
    13. product.md 표: `grep -E '^\| 6 \|' "$P" | grep -c 'Argo CD'`, `grep -E '^\| OI-02 \|' "$P" | grep -c 'ai-gateway'`, `grep -E '^\| OI-04 \|' "$P" | grep -c 'notebook.daeho.shop'` — 지금 모두 0
    14. tech.md §3.9: `sed -n '/^### 3\.9 /,/^### 3\.10 /p' "$T" | grep -c '대체'` — 지금 0
    15. structure.md §5: `sed -n '/^## 5\./,/^## 6\./p' "$S" | grep -c 'deploy/argocd'` — 지금 0
    16. README 관리자 초기 설정과 사용자 단계: `grep -c 'deploy/argocd/appproject.yaml' "$R"`, `grep -c 'Manage Actions access' "$R"` — 지금 0, 0
    17. README 두 스위치: `grep -c 'CD_ENABLED' "$R"`(K1), `grep -c 'automated' "$R"`(K2, `spec.syncPolicy.automated`를 지우는 절차) — 지금 0, 0
    18. README 되돌리기: `grep -c 'git revert' "$R"`(R1), `grep -c 'gh workflow run cd.yml' "$R"`(R2), `grep -cE 'CD_ENABLED.*false' "$R"`(K1 끄기), `grep -c 'gh run list --workflow cd.yml' "$R"`(끝나지 않은 실행 확인) — 지금 모두 0
    19. README 비상 절차: `grep -c 'rollout undo' "$R"` — 지금 0
  - 절별 내용(REQ-DEPLOY-021 "절별 내용")
    20. README GitOps 흐름·관리자 초기 설정·로컬 점검·첫 계정: `grep -c 'ghcr.io/antam2010/problem-notebook' "$R"`(게시), `grep -c 'kustomization.yaml' "$R"`(갱신 커밋의 대상), `grep -c 'deploy/argocd/application.yaml' "$R"`, `grep -c 'ghcr-pull' "$R"`(Secret), `grep -c 'pod-security.kubernetes.io/enforce' "$R"`(PSA 라벨), `grep -c 'deploy/ci/check-manifests.sh' "$R"`, `grep -c 'scripts/create-user.mjs' "$R"` — 지금 0, 0, 0, 0, 0, 0, 4
    21. tech.md §2 로그인: `sed -n '/^## 2\./,/^## 3\./p' "$T" | grep -c '이메일'` — 지금 1
    22. tech.md §3.9 지금의 결정: `sed -n '/^### 3\.9 /,/^### 3\.10 /p' "$T"`의 출력에서 `grep -c 'Argo CD'`, `grep -c 'deploy/k3s'`, `grep -c '갱신 커밋'` — 지금 0, 1, 0
    23. tech.md §4 마이그레이션: `sed -n '/^## 4\./,/^## 5\./p' "$T" | grep -cE 'init 컨테이너|초기화 컨테이너'` — 지금 2
    24. tech.md §5 인증과 CD 권한: `sed -n '/^## 5\./,/^## 6\./p' "$T"`의 출력에서 `grep -c '이메일'`, `grep -c 'cd\.yml'`, `grep -c 'packages: write'`, `grep -c 'contents: write'` — 지금 3, 0, 0, 0
    25. tech.md §7 현재와 목표: `sed -n '/^## 7\./,/^## 8\./p' "$T"`의 출력에서 `grep -c 'cd\.yml'`, `grep -c 'Argo CD'`, `grep -c '갱신 커밋'` — 지금 0, 0, 0
    26. product.md 로드맵 6·OI-05: `grep -E '^\| 6 \|' "$P" | grep -c '워커'`, `grep -E '^\| OI-05 \|' "$P" | grep -c '선행 조건이 아니'` — 지금 1, 0
    27. structure.md §5 구성: `sed -n '/^## 5\./,/^## 6\./p' "$S"`의 출력에서 `grep -c 'deploy/ci'`, `grep -c 'kustomization.yaml'`, `grep -c 'ingress.yaml'`, `grep -c 'smoke-job.yaml'`, `grep -c 'Argo CD'` — 지금 모두 0
    28. problem-notebook-spec.md §5: `sed -n '/^## 5\./,/^## 6\./p' "$N"`의 출력에서 `grep -c 'Argo CD'`, `grep -c 'ghcr.io/antam2010/problem-notebook'`, `grep -c 'notebook.daeho.shop'`, `grep -c '이메일'`, `grep -c 'DATABASE_URL'` — 지금 0, 0, 0, 0, 1
- **Then**
  - 1~11번은 모두 `0`이다.
  - 12번은 세 문서에서 각각 1 이상이고, 13번의 세 값은 모두 `1`이다.
  - 14~28번의 값은 모두 1 이상이다. 20~28번처럼 한 번호에 명령이 여럿이면 각 명령의 값이 1 이상이어야 한다.
  - 이미 1 이상인 값(21·23·24·26번의 일부, 20번의 `scripts/create-user.mjs`, 28번의 `DATABASE_URL`)은 sync 단계에서 그 내용을 지우지 않았음을 확인하는 몫이다.

## 3. 추적표

| 요구사항 | 인수 기준 |
|---|---|
| REQ-DEPLOY-001 | AC-DEPLOY-001 |
| REQ-DEPLOY-002 | AC-DEPLOY-002 |
| REQ-DEPLOY-003 | AC-DEPLOY-003 |
| REQ-DEPLOY-004 | AC-DEPLOY-004 |
| REQ-DEPLOY-005 | AC-DEPLOY-005 |
| REQ-DEPLOY-006 | AC-DEPLOY-006 |
| REQ-DEPLOY-007 | AC-DEPLOY-007 |
| REQ-DEPLOY-008 | AC-DEPLOY-008 |
| REQ-DEPLOY-009 | AC-DEPLOY-009, AC-DEPLOY-025 |
| REQ-DEPLOY-010 | AC-DEPLOY-010 |
| REQ-DEPLOY-011 | AC-DEPLOY-011 |
| REQ-DEPLOY-012 | AC-DEPLOY-012, AC-DEPLOY-013 |
| REQ-DEPLOY-013 | AC-DEPLOY-014, AC-DEPLOY-015 |
| REQ-DEPLOY-014 | AC-DEPLOY-016 |
| REQ-DEPLOY-015 | AC-DEPLOY-017 |
| REQ-DEPLOY-016 | AC-DEPLOY-018 |
| REQ-DEPLOY-017 | AC-DEPLOY-019 |
| REQ-DEPLOY-018 | AC-DEPLOY-020, AC-DEPLOY-021 |
| REQ-DEPLOY-019 | AC-DEPLOY-022, AC-DEPLOY-023 |
| REQ-DEPLOY-020 | AC-DEPLOY-001, AC-DEPLOY-024 |
| REQ-DEPLOY-021 | AC-DEPLOY-025(절별 대응은 §3.1) |

### 3.1 REQ-DEPLOY-021 절별 대응

REQ-DEPLOY-021의 "절별 내용"과 운영 사실을 대상 절마다 AC-DEPLOY-025의 명령 번호로 잇는다. 옛 표현은 지금 상태를 말하는 문장이 운영 사실과 어긋나지 않는지를, 있어야 할 내용은 절별 내용을 본다.

| 대상 절 | 절별 내용 | 옛 표현(0이어야 함) | 있어야 할 내용(1 이상) |
|---|---|---|---|
| README k3s 배포 절 | GitOps 흐름, 사용자 단계, 관리자 초기 설정, 두 스위치, 되돌리기, 비상 절차, 로컬 점검, 첫 계정 | 11 | 12, 16, 17, 18, 19, 20 |
| `tech.md` §2 | 이메일·비밀번호 로그인, Basic 변수 없음 | 1 | 21 |
| `tech.md` §3.9 | 지금의 결정과 대체 기록 | 없음(예외 E1) | 12, 14, 22 |
| `tech.md` §4 | Basic 변수 행 없음, init 컨테이너 마이그레이션 | 2 | 23 |
| `tech.md` §5 | 이메일·비밀번호 로그인, `cd.yml` 잡별 권한 | 3 | 24 |
| `tech.md` §7 | 현재의 CD 워크플로와 Argo CD, 목표의 게시 → 갱신 커밋 → 동기화 | 4 | 25 |
| `product.md` 로드맵 6 행 | CD 부분 끝남, 워커 등 남음 | 5 | 13, 26 |
| `product.md` OI-02 행 | `ai/ai-gateway`, 모델·제공자 미결 | 6 | 13 |
| `product.md` OI-04 행 | `notebook.daeho.shop` | 7 | 13 |
| `product.md` OI-05 행 | 선행 조건이 아니게 됨 | 8 | 26 |
| `structure.md` §5 | `deploy/k3s` kustomize 구성, `deploy/argocd`·`deploy/ci`, Argo CD 배포 | 9 | 12, 15, 27 |
| `problem-notebook-spec.md` §5 | Argo CD GitOps, GHCR 패키지, `notebook.daeho.shop`, `DATABASE_URL` Secret, 이메일·비밀번호 로그인 | 10 | 28 |

- 12번은 README·`tech.md`·`structure.md` 파일 전체를 세므로 절 하나에 묶이지 않는다. 절 범위의 확인은 22·25·27번이 맡는다.

## 4. 경계 상황

| 경계 상황 | 인수 기준 |
|---|---|
| 연달아 들어온 병합과 push 경합 | AC-DEPLOY-005(순서), AC-DEPLOY-006(경합) |
| push 다시 시도의 경계(네 번째 push에서 성공, 네 push 모두 거절) | AC-DEPLOY-006 |
| 대기 중인 갱신을 늦게 대기한 실행이 밀어내는 일(대기 한도 안) | AC-DEPLOY-006 |
| revert로 되돌리기 | AC-DEPLOY-024, AC-DEPLOY-007(이미지 항목만 바꾼 커밋) |
| 병합 커밋의 분류(첫 부모 기준)와 부모 없는 커밋 | AC-DEPLOY-007, AC-DEPLOY-024 |
| 수동 실행 대상이 이미지 항목만 바꾼 커밋 | AC-DEPLOY-007, AC-DEPLOY-024 |
| `main`이 아닌 ref에서 시작한 수동 실행 | AC-DEPLOY-002 |
| `main` push의 CI가 실패하거나 취소됨 | AC-DEPLOY-002(1단계) |
| 되돌리기(R1·R2)와 자동 갱신의 겹침 | AC-DEPLOY-024 |
| 같은 커밋의 게시가 겹침(자동과 수동) | AC-DEPLOY-003 |
| CI 워크플로 이름이 바뀜 | AC-DEPLOY-001 |
| 동기화 실패와 다시 시도 | AC-DEPLOY-013 |
| PostSync 확인 실패 | AC-DEPLOY-023, AC-DEPLOY-013 |
| 연습 중단(X 뒤 10분 안에 자동 operation 없음) | AC-DEPLOY-013, AC-DEPLOY-014 |
| 훅 리소스의 동기화 상태(A10) | AC-DEPLOY-016, AC-DEPLOY-013 |
| 두 스위치 | AC-DEPLOY-014(K1 `CD_ENABLED`), AC-DEPLOY-015(K2 자동 동기화 꺼짐) |
| 추적하지 않는 Secret | AC-DEPLOY-020 |
| 포크 pull request의 게시·갱신 시도 | AC-DEPLOY-002 |
| 갱신 커밋이 CI·CD를 다시 부르는지 | AC-DEPLOY-007 |
| 첫 배포 감독과, 감독 동기화가 실패한 뒤 다시 감독 동기화 | AC-DEPLOY-016, AC-DEPLOY-015, AC-DEPLOY-022 |
| 같은 커밋의 재게시 | AC-DEPLOY-003 |
| 레지스트리 존재 확인의 있음·없음·오류 | AC-DEPLOY-003, AC-DEPLOY-017 |
| 실행기 이름·주석에 든 `latest` | AC-DEPLOY-003 |
| `kubectl diff`의 기록용 필드 | AC-DEPLOY-010 |
| 운영 객체에만 있는 필드(손으로 덧붙인 필드) | AC-DEPLOY-010 |
| 옛 7자리 태그가 기록된 상태 | AC-DEPLOY-005 |
| 잘못된 수동 실행 입력 | AC-DEPLOY-024 |
| 확인 Job Pod가 Service 트래픽을 받는 일 | AC-DEPLOY-008 |
| 같은 주소로 이미 등록된 Argo CD 저장소 | AC-DEPLOY-018 |
| 게시 잡의 빌드 소스: 대상 커밋이 `main`의 머리 커밋과 다를 때(연달아 들어온 병합, 이전 커밋으로 수동 실행), 이 SPEC 병합 전의 코드 커밋 | AC-DEPLOY-001 |
| 얕은 이력, 기록된 커밋을 풀 수 없을 때(이력에 없는 커밋, 맞지 않는 옛 7자리) | AC-DEPLOY-005 |
| 확인 대상이 응답하지 않음(시도별 제한 시간과 180초 기한) | AC-DEPLOY-023 |

## 5. 품질 게이트

### 5.1 1단계 게이트 (run 단계 완료)

- 1단계 몫이 있는 인수 기준이 모두 통과한다.
- 셸 검사: `deploy/ci/`의 스크립트와 `deploy/ci/test/`의 셸 시험은 `.sh`로 끝나고, 셸 시험 파일이 하나 이상 있다. 가짜 레지스트리와 로컬 시험 서버 같은 시험 도우미는 Node(`.mjs`)로 쓰고 shellcheck 대상이 아니다. `shellcheck deploy/ci/*.sh deploy/ci/test/*.sh` 결과가 0건이다.
- PR의 CI에서 기존 `Verify`·`Docker build` 잡과 새 `deploy-check` 잡이 모두 성공한다.
- 앱 코드와 빌드 입력이 바뀌지 않았다: `git diff --stat origin/main...HEAD -- app features runtime db drizzle-postgres scripts Dockerfile .dockerignore package.json package-lock.json` 결과가 없다.
- 스크립트 분기마다 시험이 하나 이상 있다.
  - `bump-image.sh`: 형식 오류, 도달 불가, 부모 없는 커밋, 이미지 항목만 바뀐 커밋(단일 부모와 병합 커밋, 자동은 건너뜀·수동은 거절), 다른 파일도 바꾼 병합 커밋, 조상, 같음, 자손, push 한 번 거절 뒤 성공, 처음 세 push 거절 뒤 네 번째 성공, 네 push 모두 거절(첫 시도와 다시 시도 3번), 옛 7자리 기록, 기록된 커밋을 풀 수 없음(이력에 없는 커밋의 `sha-<40>`, 맞지 않는 옛 7자리. 종료 코드 1).
  - `image-exists.sh`: 있음(200), 없음(404), 오류(매니페스트 401·403·429·500, 토큰 발급 401, 닫힌 포트), 그리고 파일·`GITHUB_ENV`·`curl` 인자·출력에 토큰을 남기지 않음(AC-DEPLOY-017).
  - `check-manifests.sh`: 정상 사례는 실제 저장소 파일 전체, `cd.yml`에 `latest`·`:latest`가 든 한국어 주석만 더한 것(AC-DEPLOY-003 ㉯), `application.yaml`의 두 상태(AC-DEPLOY-013 ㉮ 실제 파일에서 `syncPolicy` 블록을 지운 처음 상태, ㉯ 켠 뒤 상태)다. 위반 사례는 design.md §3.8의 규칙마다 하나 이상이고, 모두 §1의 위반 사례 조건으로 판정한다.

    | 규칙 | 위반 사례(정상 사례에서 바꾸는 한 곳) | 인수 기준 |
    |---|---|---|
    | `no-remote` | `kustomization.yaml`의 `resources`에 원격 주소 하나를 더함 | AC-DEPLOY-008 |
    | `no-secret` | `deployment.yaml` 끝에 `kind: Secret` 문서 하나를 더함 | AC-DEPLOY-008 |
    | `no-common-labels` | `kustomization.yaml`에 `commonLabels`를 더함 | AC-DEPLOY-008 |
    | `image-entry` | 이미지 항목의 `newTag`를 `latest`로 바꿈 | AC-DEPLOY-008 |
    | `render` | `resources`의 한 항목을 없는 파일 이름으로 바꿈 | AC-DEPLOY-008 |
    | `image-pin` | `migrate` 컨테이너의 이미지를 이미지 자리가 아닌 `busybox:1.36`으로 바꿈 | AC-DEPLOY-008 |
    | `smoke-labels` | 확인 Job의 Pod 라벨 `app.kubernetes.io/name` 값을 `problem-notebook`으로 바꿈 | AC-DEPLOY-008 |
    | `appproject-cluster` | `clusterResourceBlacklist` 항목을 지움 | AC-DEPLOY-019 |
    | `appproject-scope` | `namespaceResourceWhitelist`에 `apps/ReplicaSet`을 더함 | AC-DEPLOY-019 |
    | `app-source` | `targetRevision`을 `HEAD`로 바꿈 | AC-DEPLOY-011 |
    | `app-sync` | 켠 뒤 상태(AC-DEPLOY-013 ㉯)에서 `prune`을 `true`로 바꿈 | AC-DEPLOY-013 |
    | `wf-trigger` | `ci.yml`의 `name`을 다른 이름으로 바꿈 | AC-DEPLOY-001 |
    | `wf-decide` | 자동 조건의 head 저장소 조건을 지움, 수동 조건을 지움, `bump`의 `needs`에서 `decide`를 지움, 수동 조건 묶음에서 `github.event_name == 'workflow_dispatch'`를 지움(네 사례) | AC-DEPLOY-002 |
    | `wf-source` | `publish`의 빌드 소스용 checkout에서 `ref` 줄을 지움, `decide`의 `github.event.workflow_run.head_sha`를 `github.sha`로 바꿈, `bump`의 checkout에서 `fetch-depth: 0` 줄을 지움(세 사례) | AC-DEPLOY-001, AC-DEPLOY-005 |
    | `wf-permissions` | `bump`에 `packages: write`를 더함 | AC-DEPLOY-017 |
    | `wf-runner` | 한 잡의 `runs-on`을 `mini-server-01`로 바꿈 | AC-DEPLOY-018 |
    | `wf-concurrency` | `bump`의 `queue: max`를 지움, `publish`의 `cancel-in-progress`를 `true`로 바꿈(두 사례) | AC-DEPLOY-006, AC-DEPLOY-003 |
    | `wf-credentials` | 존재 확인 단계의 토큰 `env`를 잡 수준으로 옮김 | AC-DEPLOY-017 |
    | `wf-step-conditions` | 빌드 단계의 `if`를 `${{ !cancelled() }}`로 바꿈 | AC-DEPLOY-003 |
    | `wf-latest` | 이미지 태그 값 하나를 `:latest`로 바꿈 | AC-DEPLOY-003 |
    | `wf-switch` | `bump`의 `vars.CD_ENABLED == 'true'`를 `vars.CD_ENABLED != 'false'`로 바꿈 | AC-DEPLOY-014 |
    | `wf-bump` | `bump`에 `npm ci` 단계를 더함 | AC-DEPLOY-017 |
    | `wf-secrets` | `secrets.GITHUB_TOKEN` 하나를 다른 비밀값 이름으로 바꿈 | AC-DEPLOY-017 |

  - 확인 코드: AC-DEPLOY-023의 실행 열네 번(실패 열두 번, 로그인 확인에만 본문 다름을 준 한 번, 모두 정상인 한 번). 대상 주소와 경로는 시험이 주입하고, 시도별 제한 시간과 간격은 확인 코드의 값을 그대로 쓴다.
- plan.md §K mx_plan의 태그가 모두 있다(`grep -rn '@MX:' .github/workflows/cd.yml .github/workflows/ci.yml deploy/`). MX 태그의 합격 판정은 이 게이트에서 한 번 한다(plan.md §K).

### 5.2 2단계 게이트 (운영 전환)

- 2단계 몫이 있는 인수 기준이 모두 통과한다.
- 운영 연습 네 가지(자동 동기화 꺼진 상태, selfHeal, 되돌리기, 스위치·실패)의 기록이 progress.md §E.2에 있다.

### 5.3 3단계 게이트 (sync)

- AC-DEPLOY-025가 통과하고 sync-auditor의 판정을 받는다.

### 5.4 감사 기준

- plan-auditor 통과 기준은 0.85다(Tier L).

### 5.5 TRUST 5

| 항목 | 이 SPEC에서 |
|---|---|
| Tested | 스크립트 분기 시험, 검사 규칙별 위반 사례, 정적 검사, 운영 연습 |
| Readable | 한국어 주석, 상태 줄만 쓰는 출력 |
| Unified | shellcheck, 기존 워크플로 관례(잡·단계 이름은 짧은 영어) |
| Secured | 잡별 토큰 범위, 빌드 중 자격 증명 없음, AppProject 경계, PSA `restricted`, 비밀값은 Git 밖, 로그 점검 |
| Trackable | 갱신 커밋 메시지(원본 커밋과 digest), Conventional Commits, 증거 경로 |

## 6. 완료 정의

- spec.md의 요구사항 21개가 모두 인수 기준으로 확인되었다(§3 추적표).
- 1·2·3단계 게이트를 통과했다.
- 운영이 첫 배포 시점의 최신 `main`으로 바뀌었고, 그 뒤 병합이 사람 손 없이 배포되는 것을 한 번 이상 관찰했다.
- 남은 위험이 spec.md §6과 같거나 줄었다.
- progress.md §E.2·§E.3·§E.4가 작성되었다.
