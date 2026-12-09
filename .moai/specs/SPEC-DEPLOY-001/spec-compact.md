# SPEC-DEPLOY-001 요약 (run 단계용)

> spec.md §2.2·§2.3·§3·§4·§7과 acceptance.md §1·§2에서 뽑았다(spec.md 0.11.0 기준. 0.11.0에서 REQ-DEPLOY-021의 절별 내용, AC-DEPLOY-025의 절별 확인 20~28번, AC-DEPLOY-013 ㉮를 원문에 맞춰 고쳤다). 요구사항 문구와 ID는 spec.md와 같고 근거 줄은 뺐다. 인수 기준은 판정 조건을 모두 남기되 명령은 줄였고, 전체 명령은 acceptance.md에 있다. 이 요약과 원문이 다르면 원문을 따른다.

## 0. 횟수 표기, 판정 규칙, 확인할 전제

- 횟수 표기(spec.md §2.3): "다시 시도 N번"은 첫 시도 뒤의 횟수다(Argo CD `retry.limit`과 같은 뜻으로 쓰고, 실제로 그렇게 세는지는 A13). 시도 전체가 중요한 곳에는 "모두 합쳐 M번"을 함께 적는다. 갱신 push는 첫 시도 뒤 3번까지 다시 시도한다(모두 합쳐 4번).
- 판정 규칙(acceptance.md §1)
  - 검사 스크립트 시험: 사례는 실제 파일을 임시 폴더에 복사해 만든다. 위반 사례는 정상 사례에서 정확히 한 곳만 바꾼 것이고, 0이 아닌 종료 코드와 어긴 규칙 이름이 든 원인 줄 `check-manifests: FAIL <규칙>: <원인>`이 함께 나와야 통과다. 정상 사례는 종료 코드 0이고 `FAIL` 줄이 없다.
  - 글자 검색은 주석을 뺀 부분이나 `yq`로 읽은 YAML 값에만 건다. 증거 폴더 검색은 명령 기록(`$V/cmd/`)과 검색 결과(`$V/scan/`)를 뺀다.
  - AC-DEPLOY-016·022의 B는 AC-DEPLOY-022를 통과한 감독 동기화가 적용한 갱신 커밋이다(첫 감독 동기화가 통과하면 M에 대한 갱신 커밋).
- 전제(spec.md §2.2, 확인 시점과 틀릴 때 할 일은 원문에 있다)
  - A1 관리자 kubectl의 쓰기 권한(AS-0).
  - A2 운영 객체에서 `kubectl-client-side-apply`가 아닌 관리자가 가진 필드(`status` 하위 리소스의 필드와, 관리자가 누구든 필드 경로 `metadata.annotations."deployment.kubernetes.io/revision"` 제외)는 없거나 모두 렌더에 같은 값으로 있다. AS-1의 `managedFields` 대조와 M4 4-3의 다시 대조로 확인한다. 틀리면 첫 동기화 전에 멈춘다.
  - A3 kustomize의 태그+digest 렌더 형식(M1).
  - A4 Argo CD가 이 공개 저장소를 자격 증명 없이 읽고 겹치는 템플릿이 없다. M4 4-2에서 비밀값을 읽지 않고 확인한다(`repo-creds` Secret 줄 수 0, AS-4 뒤 `Unknown`·`ComparisonError` 없음).
  - A5 Pod에서 공개 주소로 나갈 수 있다. A6 빈 클러스터 허용 목록의 뜻은 확인하지 않고 `*`/`*` 거부 목록을 함께 둔다(RR11).
  - A7 RollingUpdate에서 새 Pod가 준비되지 않으면 이전 Pod가 남는다(AS-1에서 `spec.strategy`). 틀리면 전략 값을 매니페스트에 넣고 AC-DEPLOY-010 허용 줄을 고치는 주석 회차를 연다.
  - A8 kubectl로 수동 동기화를 걸 수 있다.
  - A9 러너에 `kubectl`(또는 `kustomize`)·`yq`·`shellcheck`·`node`가 기본으로 있다. `decide`·`publish`·`bump`와 `bump-image.sh`·`image-exists.sh`는 러너에 깔린 도구(예: `bash`, `git`, `curl`, `docker`, `sed`, `grep`, coreutils)만 쓰고 내려받지 않는다. M3 PR의 `deploy-check` 첫 단계에서 확인하고, 없으면 `deploy-check`에서만 판과 체크섬을 고정해 받는다.
  - A10 훅 리소스(PostSync 확인 Job)는 동기화 상태를 갖지도 바꾸지도 않는다. M4 4-3에서 `.status.resources`의 확인 Job을 기록한다.
  - A11 GHCR가 `https://ghcr.io/token`에서 `GITHUB_TOKEN`으로 bearer 토큰을 주고, 매니페스트 `HEAD`에 있으면 200, 없으면 404로 답한다. M4 4-1(404)과 4-6(200)에서 확인한다.
  - A12 GitHub Actions가 갱신 잡의 잡 수준 동시성에서 `queue: max`를 받아들인다(대기 100개까지, 가득 차면 뒤에 오는 실행만 취소, 시작 순서는 보장되지 않음, 잡 수준 예시는 문서에 없음). M4 4-1에서 확인하고, 틀리면 A12 증거와 함께 REQ-DEPLOY-006·AC-DEPLOY-006·`wf-concurrency` 규칙을 고치는 주석 회차를 연다.
  - A13 Argo CD는 실패한 자동 동기화를 `retry.limit`(3)번 다시 시도하며 `retryCount`를 하나씩 올리고, 늘 실패하는 커밋에서는 `retryCount` 3 뒤 `Failed`로 끝나며, 다 쓴 뒤 같은 커밋으로 새 자동 동기화를 시작하지 않는다. M4 4-7에서 확인한다.
  - A14 실행하지 않은 kubectl 동작: `kubectl diff` 종료 코드(0 없음·1 있음·1보다 큼 오류), diff가 매니페스트·last-applied 밖 필드를 보이지 않음, `managedFields`는 `--show-managed-fields`로만 보임. AS-1·AS-2에서 확인한다.

## 1. 요구사항 (GEARS 21개, 5개 모듈)

### 모듈 1 — 게시

- **REQ-DEPLOY-001** [Event-driven, Ubiquitous] **When** CI 워크플로가 이 저장소 `main`의 push로 시작되어 성공으로 끝나면, CD 워크플로의 게시 잡은 REQ-DEPLOY-007의 경우(이미지 항목만 바꾼 커밋, 부모 없는 커밋)를 빼고 REQ-DEPLOY-003의 규칙대로 그 커밋의 소스로 만든 이미지를 `ghcr.io/antam2010/problem-notebook`에 마련하고(새로 빌드해 올리거나 이미 있는 이미지를 다시 쓴다), 그 이미지의 digest를 이미지 갱신 잡에 넘겨야 한다(shall). CD 워크플로의 자동 실행 트리거는 `ci.yml`의 워크플로 이름(`CI`)과 같은 이름을 가리켜야 한다(shall). **When** 두 이름이 어긋나는 변경이 들어오면, CI의 배포 검사 잡은 그 변경을 실패시켜야 한다(shall).
- **REQ-DEPLOY-002** [Unwanted, Event-driven] CD 워크플로는 pull request(포크에서 온 것 포함)로 시작된 CI 실행, 다른 저장소에서 온 실행, `main`이 아닌 브랜치의 실행, 성공하지 않은 실행에 대해 이미지를 게시하거나 원하는 이미지를 바꾸지 않아야 한다(shall not). **When** CD 워크플로가 `main`이 아닌 ref에서 수동 실행되면, CD 워크플로는 이미지를 게시하거나 원하는 이미지를 바꾸지 않아야 한다(shall not).
- **REQ-DEPLOY-003** [Ubiquitous, Unwanted, Event-driven, State-driven] 게시 잡은 이미지를 `sha-<40자리 커밋>` 태그 하나로만 올리고, 출처(`org.opencontainers.image.source`)와 커밋(`org.opencontainers.image.revision`) 라벨을 달아야 한다(shall). 게시 잡은 `latest`나 다른 움직이는 태그를 올리지 않아야 한다(shall not). **When** 빌드 전 존재 확인에서 레지스트리가 그 태그가 있다고 답하면, 게시 잡은 다시 빌드하거나 덮어쓰지 않고 그 이미지를 다시 써야 한다(shall). **When** 레지스트리가 그 태그가 없다고 답하면, 게시 잡은 이미지를 새로 빌드해 올려야 한다(shall). **When** 존재 확인이 있음·없음이 아닌 결과(인증 오류, 요청 한도, 서버 오류, 네트워크 오류 등)로 끝나면, 게시 잡은 빌드도 재사용도 하지 않고 실패해야 한다(shall). **While** 한 커밋의 게시 잡이 돌고 있으면, CD 워크플로는 같은 커밋의 게시 잡을 그와 겹쳐 돌리지 않아야 한다(shall not).
  - 있음·없음·오류를 가르는 방법: design.md §3.8의 `image-exists.sh`와 DR-10, 전제 A11.

### 모듈 2 — 원하는 이미지 갱신

- **REQ-DEPLOY-004** [Event-driven] **When** 게시 잡이 성공하면, 이미지 갱신 잡은 REQ-DEPLOY-005의 경우, REQ-DEPLOY-006에서 push가 모두 거절된 경우, REQ-DEPLOY-013이 갱신을 막는 경우를 빼고, 그 이미지의 태그와 digest를 `main`의 `deploy/k3s/kustomization.yaml` 이미지 항목에 기록하고 원본 커밋과 digest를 적은 커밋을 `main`에 push해야 한다(shall).
- **REQ-DEPLOY-005** [Event-driven, Unwanted] **When** 자동 갱신의 대상 커밋이 지금 이미지 항목에 기록된 커밋의 조상인 것이 드러나면, 이미지 갱신 잡은 커밋을 만들지 않고 건너뛰었다는 줄을 남긴 뒤 성공으로 끝나야 한다(shall). **When** 이미지 항목에 기록된 값이 대상과 같으면, 이미지 갱신 잡은 아무것도 바꾸지 않아야 하고(shall not) 성공으로 끝나야 한다(shall).
- **REQ-DEPLOY-006** [State-driven, Unwanted, Event-driven] **While** 이미지 갱신 잡이 돌고 있거나 대기 중이면, CD 워크플로는 다른 갱신 잡을 그와 겹쳐 돌리지 않아야 하고, 진행 중인 갱신 잡을 취소하지 않아야 하며, 대기 중인 갱신 잡을 취소하거나 더 늦게 대기한 실행으로 밀어내지 않아야 한다(shall not). 이 금지는 GitHub의 대기 한도 안에서 지킨다. 동시성 그룹의 대기가 100개로 가득 찬 뒤에 GitHub이 취소하는 실행은 이 금지에서 뺀다. **When** 앞서 들어온 커밋 때문에 push가 거절되면, 이미지 갱신 잡은 최신 `main`을 다시 받아 같은 변경을 다시 적용한 뒤 강제 push 없이 다시 push해야 하며, 이 다시 시도는 첫 시도 뒤 3번까지여야 한다(shall). **When** 첫 시도와 다시 시도 3번, 모두 합쳐 4번의 push가 모두 거절되면, 이미지 갱신 잡은 실패로 끝나야 한다(shall).
  - 전제 A12가 틀리면 이 요구사항의 대기 금지 문구, AC-DEPLOY-006, 검사 규칙 `wf-concurrency`를 A12의 증거와 함께 주석 회차에서 고친다.
- **REQ-DEPLOY-007** [Event-driven, Unwanted, Ubiquitous] **When** 자동 실행의 대상 커밋이 `deploy/k3s/kustomization.yaml`의 이미지 항목만 바꾼 커밋이면, CD 워크플로는 그 커밋에 대해 이미지를 게시하거나 원하는 이미지를 다시 쓰지 않아야 한다(shall not). **When** 수동 실행의 대상 커밋이 이미지 항목만 바꾼 커밋이면, CD 워크플로는 아무것도 바꾸지 않고 실패하며 그 이미지를 만든 코드 커밋을 고르라는 줄을 남겨야 한다(shall). **When** 대상 커밋에 부모가 없으면, CD 워크플로는 자동 실행과 수동 실행 모두에서 그 커밋을 판정하지 않고, 아무것도 게시하거나 바꾸지 않은 채 실패해야 한다(shall). 이미지 갱신 잡은 `GITHUB_TOKEN`으로 push해, 그 push가 CI나 CD 실행을 새로 만들지 않게 해야 한다(shall).
  - 판정 기준: 커밋이 바꾼 것은 첫 부모와의 차이로 정한다. PR은 두 부모 병합 커밋으로 들어오므로, 병합 커밋은 그 병합이 `main`에 들여온 변경으로 분류된다(design.md §3.8, research.md §2.4). 부모가 없는 커밋은 변경 집합을 정할 수 없으므로 진행으로 치지 않는다.

### 모듈 3 — 매니페스트와 Argo CD 동기화

- **REQ-DEPLOY-008** [Ubiquitous, Unwanted, Event-driven] `deploy/k3s`는 `deployment.yaml`, `service.yaml`, `ingress.yaml`, `smoke-job.yaml`을 묶는 kustomization이어야 하고, 그 렌더 결과의 모든 컨테이너 이미지는 `ghcr.io/antam2010/problem-notebook`의 digest로 고정되어야 한다(shall). 렌더 결과에는 `latest` 태그와 digest 없는 이미지 참조가 없어야 하고, `deploy/k3s`의 원본 파일에는 원격 리소스와 `kind: Secret`이 없어야 한다(shall not). **When** 변경이 이 규칙을 어기면, CI의 배포 검사 잡은 그 변경을 실패시켜야 한다(shall).
  - 적용 대상: 이미지 규칙은 렌더 결과에 건다. 원본의 이미지 자리(`example.invalid/problem-notebook:unconfigured`)는 렌더에서 바뀌므로 이 금지에 걸리지 않는다. 원격 리소스와 `kind: Secret` 규칙은 원본 파일에 건다.
- **REQ-DEPLOY-009** [Unwanted, Ubiquitous] 저장소에는 `deploy/k3s/deploy.sh`가 없어야 하고, 이 저장소의 워크플로와 스크립트는 클러스터에 매니페스트를 직접 적용하지 않아야 한다(shall not). 손으로 하는 비상 절차는 README의 kubectl 명령으로만 남아야 한다(shall).
- **REQ-DEPLOY-010** [State-driven, Ubiquitous] **While** 운영 객체가 아직 Argo CD로 동기화된 적이 없으면, `deploy/k3s`의 렌더 결과는 운영의 Deployment·Service·Ingress와 이미지 표기 말고는 같아야 한다(shall). `deploy/k3s`의 Deployment는 `imagePullSecrets`로 `ghcr-pull`을 가리켜야 한다(shall).
  - 비교 범위: 서버가 적용할 때 고치는 기록용 필드(AC-DEPLOY-010의 목록)는 비교에서 뺀다.
  - 비교 방법: `kubectl diff`(last-applied에 있는 필드의 차이)와 `metadata.managedFields`의 관리자 대조(손으로 덧붙인 필드)를 함께 쓴다(A2·A14).
- **REQ-DEPLOY-011** [Ubiquitous, Unwanted] Application `problem-notebook`은 프로젝트 `problem-notebook`에 속하고, 출처를 `https://github.com/antam2010/problem-notebook.git`의 `deploy/k3s`(리비전 `main`)로, 대상을 클러스터 안 `problem-notebook` 네임스페이스로 가져야 한다(shall). AppProject와 Application의 정의는 `deploy/argocd/`에 두고 관리자가 적용해야 한다(shall). Argo CD가 이 두 객체를 스스로 관리하게 하지 않아야 한다(shall not).
- **REQ-DEPLOY-012** [Capability gate, Unwanted] **Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 `main`의 `deploy/k3s`에 맞춰 동기화하고, 클러스터에서 생긴 차이를 되돌리며, 실패한 동기화를 첫 시도 뒤 3번까지 다시 시도해야 한다(shall). **Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 Git에서 사라진 리소스를 지우지 않아야 한다(shall not).
- **REQ-DEPLOY-013** [Capability gate, Ubiquitous, Unwanted] **Where** 저장소 변수 `CD_ENABLED`가 `true`가 아니면, CD 워크플로는 자동 실행에서 원하는 이미지를 바꾸지 않아야 하고(shall not), 게시 여부는 `CD_ENABLED`가 아니라 REQ-DEPLOY-001·002·003·007로만 정해야 한다(shall). **Where** Application의 자동 동기화가 꺼져 있으면, Argo CD는 사람이 동기화하기 전까지 클러스터를 바꾸지 않아야 하고, 관리자가 클러스터에서 직접 바꾼 내용을 되돌리지 않아야 한다(shall not). CD 워크플로의 수동 실행은 `CD_ENABLED` 값과 관계없이 동작해야 한다(shall).
- **REQ-DEPLOY-014** [Ubiquitous, State-driven, Unwanted] Application `problem-notebook`은 SPEC 변경이 `main`에 병합된 뒤에 만들어져야 하고, AC-DEPLOY-022를 통과한 감독 동기화가 있을 때까지 그 동기화는 모두 동기화 전 리소스별 상태를 기록한 뒤 사람이 시작한 수동 동기화여야 한다(shall). **While** AC-DEPLOY-022를 통과한 감독 동기화가 아직 없으면, Application은 자동 동기화를 갖지 않아야 한다(shall not).
  - 감독 동기화가 AC-DEPLOY-022에서 실패하면 원인을 고친 커밋의 갱신 커밋으로 4-3·4-4를 되풀이한다.

### 모듈 4 — 보안 경계

- **REQ-DEPLOY-015** [Ubiquitous, State-driven, Unwanted] `packages: write`는 게시 잡에만, `contents: write`는 이미지 갱신 잡에만 있어야 하고, CD 워크플로의 나머지 잡(`decide`)과 `ci.yml`의 모든 잡은 `contents: read`만 가져야 한다(shall). **While** 게시 잡이 이미지를 빌드하는 동안, 러너에는 레지스트리 자격 증명이 디스크에도, 빌드 단계가 볼 수 있는 환경 변수에도 없어야 한다(shall not). 이미지 갱신 잡은 의존성을 설치하거나 빌드하지 않아야 한다(shall not). CD 워크플로는 개인 접근 토큰과 저장소 비밀값을 쓰지 않아야 한다(shall not).
  - 단계 배치: design.md §3.7의 자격 증명 배치 표(checkout `persist-credentials: false`, 존재 확인은 빌드 앞 단계에서 끝나고 토큰을 남기지 않음, 로그인은 빌드 뒤). `label-sync.yml`은 대상이 아니다.
- **REQ-DEPLOY-016** [Unwanted] 이 저장소의 어떤 워크플로도 자체 실행기에서 돌지 않아야 하고, GitHub에는 클러스터 자격 증명을, Argo CD에는 이 저장소를 읽기 위한 자격 증명을 두지 않아야 한다(shall not).
- **REQ-DEPLOY-017** [Ubiquitous, Unwanted] AppProject `problem-notebook`은 출처를 이 저장소 하나로, 대상을 클러스터 안 `problem-notebook` 네임스페이스 하나로 제한하고, 네임스페이스 리소스는 Deployment·Service·Ingress·Job만 허용해야 한다(shall). AppProject는 클러스터 범위 리소스를 허용하지 않아야 한다(shall not). `problem-notebook` 네임스페이스는 Pod Security `restricted`를 강제해야 한다(shall).
  - 방법: 클러스터 범위 허용 목록은 비우고 거부 목록에 `group: '*'`, `kind: '*'`를 둔다(design.md §3.3·DR-11, spec.md RR11).
- **REQ-DEPLOY-018** [Unwanted] Secret `problem-notebook`과 `ghcr-pull`은 Git에 들어가거나 Argo CD의 추적·삭제 대상이 되지 않아야 한다(shall not). CD 워크플로와 확인 Job은 비밀값, 토큰, 자격 증명, 컨테이너 로그 내용을 로그에 쓰지 않아야 하고, 자동화 단계는 Argo CD 관리자 비밀번호를 읽거나 출력하지 않아야 한다(shall not).

### 모듈 5 — 확인·되돌리기·문서

- **REQ-DEPLOY-019** [Event-driven, State-driven] **When** 동기화한 리소스가 모두 Healthy가 되면, PostSync 확인 Job은 클러스터 안 `/api/healthz`와 `https://notebook.daeho.shop/api/healthz`가 200과 `ok`를, `https://notebook.daeho.shop/login`이 200을 돌려주는지 확인해야 한다(shall). **When** 그 확인 가운데 하나라도 정해진 다시 시도(design.md §3.5)를 다 쓴 뒤에도 기대와 다르면, 확인 Job은 0이 아닌 종료 코드로 끝나 동기화를 실패로 남겨야 한다(shall). **While** Application이 Synced·Healthy이면, 실행 중인 `notebook` 컨테이너의 이미지 digest는 Application의 `status.sync.revision`에 있는 `deploy/k3s/kustomization.yaml` 이미지 항목의 digest와 같아야 한다(shall).
- **REQ-DEPLOY-020** [Event-driven, Capability gate, Unwanted] **When** 운영자가 갱신 커밋을 `git revert`해 `main`에 넣거나 `main`에서 도달할 수 있는 이전 코드 커밋으로 CD 워크플로를 수동 실행하면, 원하는 이미지는 그 이전 이미지가 되어야 한다(shall). **Where** `CD_ENABLED`가 `true`가 아니면, 되돌린 원하는 이미지는 다음 수동 실행 전까지 자동 실행으로 바뀌지 않아야 한다(shall not). **Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 사람 손 없이 그 이미지로 동기화해야 한다(shall). **When** 수동 실행의 대상이 40자리 커밋이 아니거나, `main`에서 도달할 수 없거나, REQ-DEPLOY-007이 거절하는 커밋(이미지 항목만 바꾼 커밋, 부모 없는 커밋)이면, CD 워크플로는 아무것도 바꾸지 않고 실패해야 한다(shall).
  - 유지 기간: 되돌린 이미지는 K1이 꺼져 있는 동안 유지되고, K1을 다시 켠 뒤 처음 기록되는 자동 갱신이나 그 전의 수동 실행이 바꾼다. 그래서 R1·R2 모두 K1을 먼저 끄고 끝나지 않은 CD 실행이 없을 때 시작하며, 원인을 고친 커밋이 들어온 뒤에만 K1을 켠다(design.md §5.2).
- **REQ-DEPLOY-021** [Ubiquitous, Unwanted] README의 k3s 배포 절, `tech.md` §2·§3.9·§4·§5·§7, `product.md`의 로드맵 6 행과 OI-02·OI-04·OI-05 행, `structure.md` §5, `problem-notebook-spec.md` §5(아래 "대상 절")는 각각 아래 "절별 내용"에 그 절의 몫으로 적은 내용을 담아야 한다(shall). 대상 절은 지금 상태를 말하는 문장에서 아래 운영 사실과 어긋나지 않아야 한다(shall not).
  - 절별 내용(요약, 원문은 spec.md REQ-DEPLOY-021): README 배포 절은 GitOps 흐름(GHCR 게시 → `kustomization.yaml` 갱신 커밋 → Argo CD 동기화), 사용자 단계(Manage Actions access, `CD_ENABLED`), 관리자 초기 설정(네임스페이스, Secret `problem-notebook`·`ghcr-pull`, PSA `restricted` 라벨, `deploy/argocd`의 두 파일 적용), 두 스위치(K1 `CD_ENABLED`, K2 `automated` 지우기), 되돌리기(R1 `git revert`, R2 `gh workflow run cd.yml`, 둘 다 K1을 끄고 `gh run list --workflow cd.yml`로 끝나지 않은 실행이 없음을 확인한 뒤), 비상 절차(`rollout undo`), 로컬 점검(`deploy/ci/check-manifests.sh`), 첫 계정(`scripts/create-user.mjs`). `tech.md` §2는 이메일·비밀번호 로그인, §3.9는 지금의 결정(Argo CD GitOps, `deploy/k3s` kustomize, 호스티드 게시, `main` 갱신 커밋)과 이전 결정이 대체된 기록, §4는 Basic 변수 행 없음과 init 컨테이너 마이그레이션, §5는 이메일·비밀번호 로그인과 `cd.yml`의 잡별 권한, §7은 현재의 `cd.yml`·Argo CD와 목표의 게시 → 갱신 커밋 → 동기화. `product.md` 로드맵 6은 CD 부분이 끝나고 워커·백업·로그 수집 등이 남음, OI-02는 `ai/ai-gateway`(모델·제공자 미결), OI-04는 `notebook.daeho.shop`, OI-05는 선행 조건이 아니게 됨. `structure.md` §5는 `kustomization.yaml`·`ingress.yaml`·`smoke-job.yaml`·`deploy.sh` 은퇴, `deploy/argocd`·`deploy/ci`, Argo CD 배포. `problem-notebook-spec.md` §5는 Argo CD GitOps, GHCR 패키지 `ghcr.io/antam2010/problem-notebook`, `notebook.daeho.shop`, Secret `problem-notebook`의 `DATABASE_URL`(주소는 적지 않음), 이메일·비밀번호 로그인.
  - 운영 사실: 로그인은 이메일·비밀번호 방식이고(세션 쿠키, 2026-12-05 앱 코드로 다시 확인) HTTP Basic과 `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`는 쓰지 않는다. 서비스 주소는 `notebook.daeho.shop`, LiteLLM은 클러스터의 `ai/ai-gateway`, 이미지는 비공개 GHCR 패키지 `ghcr.io/antam2010/problem-notebook`, 배포 경로는 Argo CD 하나다.
  - 금지 범위: 대상 절 밖은 다루지 않는다. 대상 절 안에서도 `tech.md` §3.9의 대체된 결정 기록과, `대체`나 `은퇴`를 함께 적어 지난 결정이나 은퇴한 파일임을 밝힌 줄은 지금 상태를 말하는 문장이 아니다.

## 2. 인수 기준 (25개)

### AC-DEPLOY-001 (REQ-DEPLOY-001 · 1·2단계)
- **Given** 1단계: `cd.yml`, `ci.yml`, 검사 스크립트. 2단계: US-1·US-2 뒤 SPEC PR이 병합되어(M) CI가 `push` 이벤트로 성공했다
- **When** 검사 스크립트와 `wf-trigger` 위반 사례(`ci.yml`의 `name`만 바꿈)를 돌리고, `decide` 단계의 `env` 값과 `publish`의 두 checkout·빌드 컨텍스트·존재 확인 스크립트 경로를 읽고 `wf-source` 위반 사례 둘(빌드 소스용 checkout의 `ref` 줄 삭제, `decide`의 `github.event.workflow_run.head_sha`를 `github.sha`로 바꿈)을 돌리며, CD 실행 목록(`createdAt` 포함)과 게시 잡 로그를 읽는다
- **Then** 검사 `exit=0`, `workflow_run.workflows`가 `ci.yml`의 `name`(`CI`)을 가리키고 위반 사례는 `wf-trigger`로 거절된다. `decide`는 대상 커밋을 자동이면 `github.event.workflow_run.head_sha`, 수동이면 `inputs.commit`으로 정하고 `cd.yml`의 주석을 뺀 값에 `github.sha`가 없다. `publish`의 checkout은 `path`가 다른 둘이고, 빌드 소스용은 `ref`가 `${{ needs.decide.outputs.commit }}`이며 빌드가 그 폴더를 컨텍스트로 쓰고, 스크립트용은 `ref`가 없으며 존재 확인이 그 폴더의 `deploy/ci/image-exists.sh`를 부른다. `wf-source` 위반 사례 둘은 `wf-source`로 거절된다. M의 CI가 끝난 뒤 만들어진 CD 실행 하나가 `success`이고(`headSha`는 기록만), 게시 로그에 `sha-<M>` 태그와 64자리 digest가 있으며, 갱신 잡이 받은 digest가 같다

### AC-DEPLOY-002 (REQ-DEPLOY-002 · 1·2단계)
- **Given** `cd.yml`과 운영 전환 뒤 처음 열린 같은 저장소 브랜치의 pull request(M4 4-5)
- **When** `decide` 조건과 `publish`·`bump`의 `needs`·`if`를 정적으로 읽고 `wf-decide` 위반 사례 넷(head 저장소 조건 삭제, 수동 `main` 조건 삭제, `bump`의 `needs`에서 `decide` 삭제, 수동 조건 묶음의 `github.event_name == 'workflow_dispatch'` 삭제)을 돌리며, PR 전후 CD 실행 목록을 비교하고, 패키지 태그 목록(`read:packages` 없으면 미확인)과 `main`의 갱신 커밋을 읽는다
- **Then** 자동 네 조건(결론 `success`, 이벤트 `push`, 브랜치 `main`, head 저장소)은 `github.event_name == 'workflow_run'`과, 수동 조건(`github.ref`가 `refs/heads/main`)은 `github.event_name == 'workflow_dispatch'`와 각각 같은 AND 묶음에 있고(글자만 있고 묶이지 않으면 통과 아님), `publish`와 `bump`는 각자 `needs`에 `decide`를 직접 두며(`publish`를 거친 간접 의존은 통과 아님), 네 위반 사례는 `wf-decide`로 거절된다. 새로 생긴 CD 실행이 없거나 게시·갱신이 `skipped`이며, 그 head의 `sha-` 태그와 그 head를 원본으로 적은 갱신 커밋이 모두 0개다

### AC-DEPLOY-003 (REQ-DEPLOY-003 · 1·2단계)
- **Given** `cd.yml`, 검사 스크립트, `image-exists.sh`와 가짜 레지스트리, M4 4-1의 첫 CD 실행, M4 4-6의 M2 수동 실행
- **When** 워크플로 검사를 ㉮(이미지 태그 값 하나를 `:latest`로), ㉯(실제 파일에 `latest`가 든 한국어 주석만 더함), ㉰(빌드 `if`를 `!cancelled()`로), ㉱(`publish`의 `cancel-in-progress`를 `true`로)에 돌리고, `image-exists.sh`를 여덟 경우(200·404·401·403·429·500, 토큰 발급 401, 닫힌 포트)로 돌리고, 게시 잡의 `concurrency`·단계 `if`·`continue-on-error`와 두 실행의 존재 확인 줄·태그·라벨을 읽는다
- **Then** 검사 `exit=0`. ㉮는 `wf-latest`, ㉰는 `wf-step-conditions`, ㉱는 `wf-concurrency`로 거절되고 ㉯는 통과한다. 200은 `exists=true`, 404는 `exists=false`(둘 다 종료 0), 나머지 여섯 경우는 0이 아닌 종료와 원인 한 줄로 끝나고 `exists=`를 남기지 않는다. 빌드 `if`는 `exists == 'false'`, 재사용 줄은 `== 'true'`만 쓰고, 로그인·푸시는 `if`가 없거나 같은 비교만 쓰며, 상태 함수가 없고 존재 확인 단계에 `continue-on-error`가 없다. 게시 잡 동시성 그룹에 대상 커밋이 들어가고 취소하지 않는다. 첫 실행은 HTTP 404·`exists=false`로 빌드·푸시하고 태그는 `sha-<40자리>` 하나이며, 라벨 `source`가 이 저장소 주소, `revision`이 그 커밋이다. M2 수동 실행은 HTTP 200·`exists=true`로 "이미 있음, 재사용"을 남기고 빌드·푸시하지 않으며 digest가 같다

### AC-DEPLOY-004 (REQ-DEPLOY-004 · 2단계)
- **Given** AC-DEPLOY-001의 CD 실행
- **When** `origin/main` 로그와 갱신 커밋 B의 변경을 읽는다
- **Then** M 바로 다음 커밋 B의 작성자가 `github-actions[bot]`이고, 바뀐 파일은 `kustomization.yaml` 하나, 바뀐 줄은 `newTag`·`digest` 두 줄뿐이며, 값이 `sha-<M>`과 게시 digest이고, 메시지에 M과 digest가 있다

### AC-DEPLOY-005 (REQ-DEPLOY-005 · 1단계)
- **Given** 임시 저장소 C1 → C2 → C3, 이미지 항목에 C2 기록. 기록된 커밋을 풀 수 없는 임시 저장소 둘(`newTag`가 없는 커밋의 `sha-<40>`, 어느 커밋과도 맞지 않는 옛 7자리)
- **When** 자동 모드 `bump-image.sh apply`를 C1, C2, C3에 대해, 그리고 풀 수 없는 두 저장소에서 머리 커밋에 대해 실행하고, `decide`·`bump`의 checkout 입력을 읽고 `wf-source` 위반 사례(`bump`의 `fetch-depth: 0` 줄 삭제)를 돌린다
- **Then** C1은 종료 0·건너뜀 줄·커밋 없음·항목 그대로, C2는 종료 0·커밋 없음, C3은 종료 0·갱신 커밋 하나·항목이 C3 값이고, 기록이 옛 7자리 태그일 때도 같은 판정이다. 풀 수 없는 두 경우는 종료 1·풀 수 없다는 원인 줄·커밋과 push 없음·항목 그대로다(조상 아님으로 읽어 갱신하지 않음). `decide`·`bump`의 checkout은 `fetch-depth: 0`이고 위반 사례는 `wf-source`로 거절된다

### AC-DEPLOY-006 (REQ-DEPLOY-006 · 1단계)
- **Given** 가짜 원격과, push 직전에 다른 커밋을 넣고 받은 push 수를 세는 장치
- **When** (가) 첫 push만 거절, (나) 처음 세 push 거절 뒤 네 번째 받아들임, (다) 네 push 모두 거절의 세 경우로 `apply`를 실행하고, `bump`의 `concurrency`를 읽고 `wf-concurrency` 위반 사례(`queue: max` 삭제)를 돌린다
- **Then** (가)는 첫 번째 다시 시도에서 끼어든 커밋 위에 성공하고(끼어든 커밋 보존, 강제 push 없음), (나)는 세 번째 다시 시도(모두 합쳐 네 번째 push)에서 종료 0으로 성공하며, (다)는 push 4번 뒤 0이 아닌 종료와 갱신 커밋 없음이다. 그룹 `problem-notebook-image-bump`, `cancel-in-progress: false`, `queue: max`가 있고 위반 사례는 `wf-concurrency`로 거절된다. A12가 틀리면 이 기대는 A12 주석 회차에서 고치며, 그 전에는 `queue` 없는 상태를 통과로 치지 않는다

### AC-DEPLOY-007 (REQ-DEPLOY-007 · 1·2단계)
- **Given** 이미지 항목만 바꾼 커밋 P와 그 병합 커밋 P′, 다른 파일도 바꾼 커밋 Q와 그 병합 커밋 Q′, 부모 없는 첫 커밋 Z, 갱신 커밋 B
- **When** `classify`를 자동 모드로 P·Q·P′·Q′·Z에, 수동 모드로 P·P′·Z에 실행하고, `publish`·`bump`가 `decide`로 건너뛰는지 읽고, `gh run list --commit <B>`를 읽는다
- **Then** 자동 모드에서 P·P′는 건너뜀(종료 0), Q·Q′는 진행이다. 수동 모드에서 P·P′는 종료 1과 코드 커밋을 고르라는 줄로 거절된다. Z는 두 모드 모두 종료 1과 부모가 없어 판정할 수 없다는 줄로 거절된다. B에 대한 실행 목록이 `[]`이고, 갱신 잡은 `GITHUB_TOKEN`으로 push한다

### AC-DEPLOY-008 (REQ-DEPLOY-008 · 1단계)
- **Given** M1(렌더 부분)과 M3을 마친 작업 트리
- **When** 렌더의 이미지와 확인 Job 라벨·Service 선택자를 `yq`로 읽고, 검사 스크립트와 매니페스트 규칙 위반 사례 일곱 개(`no-remote`·`no-secret`·`no-common-labels`·`image-entry`·`render`·`image-pin`·`smoke-labels`)를 돌리고, `deploy-check` 잡과 `ci.yml` diff를 읽는다
- **Then** 이미지 세 개가 모두 `ghcr.io/antam2010/problem-notebook@sha256:<64>`이고 `:latest`가 없다. 확인 Job Pod 라벨이 Service 선택자의 키·값 쌍을 모두 담지 않는다. 검사 `exit=0`, 위반 사례 일곱 개는 각 규칙 이름으로 거절된다. `deploy-check`는 `contents: read`이고 `continue-on-error`나 종료 코드를 삼키는 구문이 없다. `ci.yml` diff에 지운 줄이 없고 기존 `Verify`·`Docker build` 잡과 권한이 그대로다

### AC-DEPLOY-009 (REQ-DEPLOY-009 · 1단계)
- **Given** 작업 트리
- **When** `deploy/k3s/deploy.sh`가 있는지 보고, `.github/`·`deploy/`·`scripts/`에서 주석을 뺀 줄로 클러스터를 바꾸는 kubectl 명령을 동사 앞의 플래그까지 허용하는 식으로 찾는다(README 제외, 2026-12-05 기준 3줄은 모두 `deploy.sh`)
- **Then** 파일이 없고(`exists=1`), 일치 줄이 0이다

### AC-DEPLOY-010 (REQ-DEPLOY-010 · 1·2단계)
- **Given** M1의 매니페스트(이미지 항목 = `f3caf2b`와 그 digest)
- **When** (관리자) 운영 YAML을 `--show-managed-fields`로 받고, 렌더의 `imagePullSecrets`를 읽고, 렌더의 `kubectl diff`와 종료 코드를 받고, 기록용 필드(`metadata.generation`, last-applied 주석)를 뺀 바뀐 줄을 보고, `kubectl-client-side-apply`가 아니고 `status`가 아닌 관리자 필드를 렌더와 대조한다. M4 4-3에서 감독 동기화가 적용할 리비전의 렌더로 diff와 대조를 다시 하고, 첫 감독 동기화 직후 rollout 이력과 Application 상태를 읽는다
- **Then** 렌더의 `imagePullSecrets`가 `ghcr-pull` 두 줄이다. `exit=1`이고(바뀐 줄 유무와 종료 코드가 어긋나면 A14 ① 위반으로 통과 아님), 나머지 바뀐 줄은 두 컨테이너의 `image:` 줄과 새 확인 Job의 줄뿐이며, 목록 밖 기록용 필드가 보이면 통과가 아니다. `managedFields`가 하나 이상 있고 관리자 대조가 모두 `same`이다(예외는 관리자가 누구든 필드 경로 `metadata.annotations."deployment.kubernetes.io/revision"` 하나, `missing`·`different`가 있으면 통과 아님). 4-3의 다시 대조도 같은 조건을 만족하고, 첫 감독 동기화 직후 `Synced`이며 revision이 9에서 10으로 한 번만 오른다

### AC-DEPLOY-011 (REQ-DEPLOY-011 · 1·2단계)
- **Given** `deploy/argocd/application.yaml`과 AS-4로 적용한 AppProject·Application
- **When** 검사 스크립트로 정의를 보고 `app-source` 위반 사례(`targetRevision`을 `HEAD`로)를 돌리며, (관리자) Application의 project·source·destination과 두 객체의 추적 표지를 읽는다
- **Then** 검사 `exit=0`, 위반 사례는 `app-source`로 거절된다. 값이 `problem-notebook https://github.com/antam2010/problem-notebook.git deploy/k3s main https://kubernetes.default.svc problem-notebook`이고, Git 정의와 같으며, Application과 AppProject 모두 추적 표지가 없다

### AC-DEPLOY-012 (REQ-DEPLOY-012 · 2단계)
- **Given** M4 4-5에서 자동 동기화를 켠 Application과 갱신 커밋 B2
- **When** `syncPolicy`를 읽고, 3분 간격으로 최대 네 번 리비전·상태를 읽고, Service 라벨을 바꾸는 selfHeal 연습을 한다
- **Then** selfHeal `true`, prune `false` 또는 없음, `retry.limit` 3이고, 사람 손 없이 B2로 `Synced Healthy`가 되며, 라벨이 3분 안에 원래 값으로 돌아온다

### AC-DEPLOY-013 (REQ-DEPLOY-012 · 1·2단계)
- **Given** 자동 동기화와 retry(첫 시도 뒤 3번)가 켜진 운영, 4-6부터 `CD_ENABLED=false`, 확인 경로를 깨고 Deployment 객체 자체의 `metadata.annotations`에 연습 표지를 더한 커밋 X(Pod 템플릿은 그대로), 확인 경로를 되돌리고 표지 값을 바꾼 커밋 Y(표지는 지우지 않고 남긴다, plan.md M4 4-7). 확인 코드 시험은 대상을 주입하므로 X·Y도 CI를 통과한다
- **When** `app-sync` 규칙을 ㉮(실제 파일에서 `syncPolicy` 블록을 지운 처음 상태, 4-5 뒤의 실제 파일은 켠 뒤 상태다), ㉯(㉮에 4-5 변경만 더한 켠 뒤 상태), ㉰(㉯에서 `prune`만 `true`)에 돌리고, 4-5 PR의 `retry.limit`과 그 PR의 `deploy-check` 결론을 읽고, X 동안 operation의 리비전·시작 주체·단계·`retryCount`와 Pod uid·`deployment.kubernetes.io/revision`·`readyReplicas`를 읽고, Y 뒤 다시 읽는다
- **Then** ㉮·㉯는 통과, ㉰는 `app-sync`로 거절된다(두 상태만 받음). 4-5 PR의 `retry.limit`이 3이고 `deploy-check`가 `success`다. X의 리비전으로 자동 operation(`initiatedBy.automated` `true`)이 시작되어 `retryCount`가 정확히 3인 채로 `Failed`가 되고 Y까지 `Failed`로 남으며 X로 새 operation이 없다(A13). Pod uid와 revision이 그대로이고 `readyReplicas`가 1이며(generation은 판정에 쓰지 않음), Y 뒤 자동 operation이 `Succeeded`다. A13이 틀리면 통과가 아니고 주석 회차를 연다. X 뒤 10분 안에 자동 operation이 없으면 연습을 멈추되 Y를 병합하고 `CD_ENABLED`를 `true`로 되돌리며, 이 기준과 AC-DEPLOY-023의 2단계는 미확인이고 수동 동기화로 대신하지 않는다

### AC-DEPLOY-014 (REQ-DEPLOY-013 · 1·2단계)
- **Given** `cd.yml`, M4 4-6에서 끈 `CD_ENABLED=false` 상태로 한 AC-DEPLOY-013의 연습
- **When** `bump`·`publish` 조건을 읽고 `wf-switch` 위반 사례(`== 'true'`를 `!= 'false'`로)를 돌리며, X·Y의 CD 잡 결과와 이미지 항목을 읽는다
- **Then** `bump`만 "수동 실행이거나 `vars.CD_ENABLED == 'true'`"에 걸려 있고 `publish`에는 `CD_ENABLED`가 없으며, 위반 사례는 `wf-switch`로 거절된다. X·Y에서 게시는 `success`, 갱신은 `skipped`, 이미지 항목과 Deployment 이미지가 그대로이며, 연습을 마치거나 멈춘 뒤 `CD_ENABLED`가 다시 `true`다

### AC-DEPLOY-015 (REQ-DEPLOY-013 · 2단계)
- **Given** 자동 동기화 없이 만든 Application과 `main`의 갱신 커밋 B
- **When** (관리자) 동기화 상태·Deployment 이미지·revision을 읽고, Service 라벨을 바꿔 4분 뒤 다시 읽은 다음 복구한다
- **Then** `OutOfSync`, 이미지 `f3caf2b`, revision 9이고, 4분 뒤에도 라벨이 바뀐 값이며(Argo CD가 되돌리지 않음), 연습 뒤 원래 값이다

### AC-DEPLOY-016 (REQ-DEPLOY-014 · 2단계)
- **Given** AC-DEPLOY-015를 마친 상태
- **When** Application 생성 시각과 M 커밋 시각을 비교하고, 감독 동기화마다 그 전에 리소스별 상태와 `syncPolicy`를 저장하고(Service·Ingress가 `OutOfSync`이면 화면 diff), 수동 동기화 뒤 operation의 시작 주체·단계·리비전과 AC-DEPLOY-022를 보고, 기록된 시각 순서를 본다
- **Then** Application은 M 병합 뒤에 만들어졌다. 첫 감독 동기화 전 Deployment는 `OutOfSync`이고, 그 밖의 `OutOfSync`는 차이가 추적 표지뿐인 Service·Ingress로 한정되며, 확인 Job은 목록에 있다면 동기화 상태 값이 비어 있다(A10). 감독 동기화는 모두 사람이 시작했고, AC-DEPLOY-022를 통과한 것은 리비전 B로 `Succeeded`다. 감독 동기화마다 상태 저장이 앞서고 저장한 `syncPolicy`에 `automated`가 없으며, 자동 동기화는 AC-DEPLOY-022 통과 뒤에 켜졌다

### AC-DEPLOY-017 (REQ-DEPLOY-015 · 1단계)
- **Given** `cd.yml`, `ci.yml`, `image-exists.sh`와 가짜 레지스트리
- **When** 잡별 권한, 게시 잡의 단계 순서·단계별 `env`·잡 수준 `env`·checkout 입력, 갱신 잡 단계, `secrets.` 참조를 읽고, 위반 사례 넷(`wf-permissions`·`wf-credentials`·`wf-bump`·`wf-secrets`)을 돌리며, `image-exists.sh`를 빈 임시 `HOME`·`TMPDIR`·`GITHUB_OUTPUT`·`GITHUB_ENV`, 가짜 토큰, `curl` 대역으로 돌린 뒤 표지 파일보다 새 파일에서 가짜 문자열을 찾는다(`/tmp` 포함)
- **Then** 최상위 `{}`, `decide` `contents: read`, `publish` `contents: read`+`packages: write`, `bump` `contents: write`만이다. 게시 잡 단계의 상대적인 순서는 두 checkout → 존재 확인 → 빌드 → 로그인·푸시이고(두 checkout 사이의 순서는 따지지 않고, 재사용 줄 단계는 존재 확인과 로그인·푸시 사이), YAML에서 토큰을 적어 넘기는 곳은 존재 확인과 로그인·푸시 단계의 단계 수준 `env`뿐이며(잡 수준·빌드 단계에는 없음. checkout이 `token` 입력의 기본값으로 받기에만 쓰는 토큰은 대상이 아님), 두 checkout은 모두 `persist-credentials: false`이고, 존재 확인 단계는 `GITHUB_ENV`에 쓰지 않는다. 위반 사례 넷은 각 규칙 이름으로 거절된다. 시험에서 가짜 문자열이 든 새 파일이 없고 임시 `HOME`·`TMPDIR`에 새 파일이 없으며, `curl` 인자 기록에 가짜 문자열이 없고, `GITHUB_ENV`가 비어 있으며, `GITHUB_OUTPUT`에는 `exists=` 한 줄만(오류면 없음) 있고, 출력 어디에도 가짜 문자열이 없다. 갱신 잡에 `setup-node`·`npm`·`docker build`가 없고, `secrets.GITHUB_TOKEN` 말고 `secrets.` 참조가 없으며, `ci.yml` 잡은 모두 `contents: read`다

### AC-DEPLOY-018 (REQ-DEPLOY-016 · 1·2단계)
- **Given** 작업 트리와 운영 전환 전후의 `argocd` 네임스페이스
- **When** 모든 워크플로의 `runs-on` 값을 `yq`로 읽고 `wf-runner` 위반 사례(사용자 정의 라벨)를 돌리며, `.github/`·`deploy/`에서 주석을 뺀 줄로 kubeconfig류 문자열을 찾고, (관리자) 저장소 자격 증명 Secret 이름 목록을 전후로 읽고, A4 확인을 하고, 사용자가 Argo CD 화면의 저장소 목록에서 이 저장소 주소의 항목을 본다
- **Then** `runs-on`이 모두 `ubuntu-`로 시작하는 GitHub 호스티드 라벨이고 위반 사례는 `wf-runner`로 거절된다. kubeconfig류 검색 결과가 없고, 이름 목록이 전후로 같으며, `repo-creds` 줄 수가 0이거나 겹치는 템플릿이 없다는 사용자 기록이 있다. 저장소 목록에 이 주소의 항목이 없다는 사용자 기록이 있고(있으면 통과 아님), AS-4 뒤 상태가 `Unknown`이 아니며 `ComparisonError`가 없고, 자격 증명 없이 Application이 `Synced`다

### AC-DEPLOY-019 (REQ-DEPLOY-017 · 1·2단계)
- **Given** `appproject.yaml`, AS-3·AS-4를 마친 클러스터
- **When** 검사 스크립트로 정의를 보고 위반 사례 둘(거부 목록 삭제, `apps/ReplicaSet` 추가)을 돌리며, (관리자) AppProject·네임스페이스 라벨을 읽고, AS-3 적용 뒤 특권 Pod를 서버 dry-run으로 보낸다
- **Then** 출처 하나, 대상 하나, 클러스터 허용 목록 비어 있음, 거부 목록 `group: '*'`, `kind: '*'` 하나, 종류 네 개(ReplicaSet·Pod 없음)이고, 위반 사례는 `appproject-cluster`·`appproject-scope`로 거절되며, 라벨이 `restricted`이고, 특권 Pod가 거절되며, AS-3 dry-run에 운영 Pod 위반 경고가 없다

### AC-DEPLOY-020 (REQ-DEPLOY-018 · 1·2단계)
- **Given** 첫 동기화 전에 기록한 두 Secret의 uid·resourceVersion
- **When** 매니페스트 원본(`deploy/k3s`, `deploy/argocd`)에서만 `kind: Secret` 줄을 찾고, 첫 동기화 뒤와 B2 동기화 뒤 두 값과 추적 표지, Application 리소스 목록의 Secret 수를 읽는다
- **Then** 검색 결과가 없고, uid·resourceVersion이 같으며, 추적 표지가 비어 있고, Application 리소스 목록에 Secret이 없다

### AC-DEPLOY-021 (REQ-DEPLOY-018 · 1·2단계)
- **Given** 작업 트리, 운영 전환 동안의 CD 실행과 확인 Job
- **When** `deploy/ci/`의 스크립트·시험과 `cd.yml`에서 주석을 뺀 줄로 셸 추적(`set -x`, 묶음 플래그 `set -euxo`, `set -o xtrace`, `bash -x`)을 찾고, 실행 로그와 확인 Job 로그에서 비밀값 패턴을, 증거 폴더에서(명령 기록·검색 결과 폴더 제외) `argocd-initial-admin-secret`을 찾는다. 셸 추적 검색 결과는 예외 한 줄(`deploy/ci/test/image-exists-test.sh`의 `xtrace` 누출 시험 사례 이름 줄, 파일 이름과 줄 내용 전체로 고정)과 나머지로 나눠 세고, `image-exists-test.sh`를 돌려 `xtrace` 사례 통과 줄을 센다
- **Then** 셸 추적 예외 줄 수가 1, 나머지 줄 수가 0(제품 스크립트와 `cd.yml`은 예외 없음)이고, `xtrace` 사례 통과 줄 수가 1이며, 나머지 두 검색 결과가 없다

### AC-DEPLOY-022 (REQ-DEPLOY-019 · 2단계)
- **Given** AC-DEPLOY-016의 감독 동기화 가운데 B를 적용한 것
- **When** (관리자) Application 상태, 확인 Job 결과와 로그, `notebook` 컨테이너 `imageID`를 읽고, `status.sync.revision`의 이미지 항목 digest를 읽고, PC에서 `curl`로 `/api/healthz`를 부른다
- **Then** `Synced Healthy <B> Succeeded`이고, 확인 Job `succeeded`가 1이며 로그 세 줄이 모두 성공이고, `imageID` digest가 `status.sync.revision`(= B)의 이미지 항목 digest와 같고, `curl`이 `ok 200`이다

### AC-DEPLOY-023 (REQ-DEPLOY-019 · 1·2단계)
- **Given** 매니페스트에서 꺼낸 확인 코드(대상 주소·경로는 시험이 주입), 경로별 요청 수를 세는 로컬 시험 서버(정상, 본문 다름, 503, 404, 닫힌 포트, 30초 동안 답하지 않는 응답 지연. 시도별 제한 시간 5초와 간격 3초는 확인 코드의 값 그대로), 확인 셋(ⓐ 클러스터 안 상태 확인, ⓑ 공개 상태 확인, ⓒ 로그인 화면), AC-DEPLOY-013의 커밋 X와 그 자동 operation
- **When** 실패 대상을 겨냥한 확인 하나에만 준 실행 열두 번(본문 다름 → ⓐ·ⓑ, 503·404·닫힌 포트 → ⓐ·ⓑ·ⓒ, 응답 지연 → ⓑ. 응답 지연 실행은 걸린 시간을 잰다), ⓒ에만 본문 다름을 준 실행, 모두 정상인 실행을 하고, X의 operation 동안 확인 Job·operation 상태·`notebook` Pod uid를 읽는다
- **Then** 실패 실행 열두 번은 0이 아닌 종료와 겨냥한 확인 이름이 든 실패 줄 하나로 끝나고(본문·헤더 출력 없음), HTTP 실패 대상에서는 겨냥한 경로가 받은 요청이 6번이며(첫 시도 뒤 5번 다시 시도), 응답 지연에서도 ⓑ 경로가 받은 요청이 6번이고 실행이 60초 안에 끝나며(계산으로는 6×5 + 5×3 = 45초), ⓒ에만 본문 다름을 준 실행과 모두 정상인 실행은 종료 0이다. X에서는 확인 Job이 실패하고 operation이 `Failed`이며, Deployment는 `Healthy`로 남고 Pod uid가 그대로다

### AC-DEPLOY-024 (REQ-DEPLOY-020 · 1·2단계)
- **Given** 임시 저장소 시험, B(I1) 다음에 B2(I2)가 배포된 운영
- **When** 잘못된 수동 입력 넷(40자리 아님, 도달 불가, 이미지 항목만 바꾼 커밋, 부모 없는 커밋)으로 `classify`를 실행하고, 되돌리기 절차대로 K1을 끄고 끝나지 않은 CD 실행 0을 기록한 뒤 `git revert <B2>` PR을 병합하고(R), 같은 기록을 다시 한 뒤 `commit=<M2>`로 수동 실행한다
- **Then** 잘못된 입력은 모두 실패하고 바뀌는 것이 없으며(이미지 항목만 바꾼 커밋은 코드 커밋을 고르라고 알림), R을 병합할 때와 고정 실행을 시작할 때 모두 K1이 꺼져 있었고 끝나지 않은 CD 실행이 0이었다. R은 CI만 돌고 `decide`가 이미지 항목만 바꾼 병합 커밋으로 판정해 게시·갱신이 `skipped`이며 Argo CD가 I1로 동기화한다. 수동 실행 뒤 봇 고정 커밋(실행 없음)과 함께 I2로 돌아오고, `CD_ENABLED`는 4-7이 끝나거나 멈출 때까지 꺼 두었다가 되돌린다

### AC-DEPLOY-025 (REQ-DEPLOY-021 · 3단계)
- **Given** sync 단계를 마친 작업 트리. 절 범위는 제목 번호로 자르므로 sync 단계는 대상 절의 제목 번호를 그대로 둔다
- **When** acceptance.md의 명령 28개를 실행한다. 옛 표현을 세는 명령은 대상 절마다 있고(tech.md §2·§4·§5·§7, product.md의 네 행, structure.md §5, problem-notebook-spec.md §5, README), 절 범위 안에서는 `대체`·`은퇴`가 든 줄을 세지 않으며(E2), tech.md §3.9는 대체 기록이라 옛 표현을 세지 않는다(E1). 20~28번은 REQ-DEPLOY-021의 절별 내용을 절마다 확인한다(대응표는 acceptance.md §3.1)
- **Then** 옛 표현 11개 명령(지금 2, 3, 2, 4, 1, 1, 1, 1, 4, 2, 3)이 모두 0이다. README·tech.md·structure.md에 `Argo CD`가 있고, 로드맵 6에 `Argo CD`, OI-02에 `ai-gateway`, OI-04에 `notebook.daeho.shop`이 있으며, tech.md §3.9에 `대체`, structure.md §5에 `deploy/argocd`가 있다. README에 `deploy/argocd/appproject.yaml`, `Manage Actions access`, `CD_ENABLED`, `automated`(K2), `git revert`(R1), `gh workflow run cd.yml`(R2), `CD_ENABLED`를 `false`로 바꾸는 줄, `gh run list --workflow cd.yml`, `rollout undo`가 있다. 절별 확인(20~28번)으로 README에 GHCR 패키지 주소, `kustomization.yaml`, `deploy/argocd/application.yaml`, `ghcr-pull`, `pod-security.kubernetes.io/enforce`, `deploy/ci/check-manifests.sh`, `scripts/create-user.mjs`가, tech.md §2에 `이메일`, §3.9에 `Argo CD`·`deploy/k3s`·`갱신 커밋`, §4에 init(초기화) 컨테이너, §5에 `이메일`·`cd.yml`·`packages: write`·`contents: write`, §7에 `cd.yml`·`Argo CD`·`갱신 커밋`이, 로드맵 6에 `워커`, OI-05에 `선행 조건이 아니`가, structure.md §5에 `deploy/ci`·`kustomization.yaml`·`ingress.yaml`·`smoke-job.yaml`·`Argo CD`가, problem-notebook-spec.md §5에 `Argo CD`·GHCR 패키지 주소·`notebook.daeho.shop`·`이메일`·`DATABASE_URL`이 있다(각 1 이상)

## 3. 변경할 파일과 클러스터 객체

| 경로 | 표시 |
|---|---|
| `deploy/k3s/deployment.yaml` | [MODIFY] |
| `deploy/k3s/service.yaml` | [EXISTING] |
| `deploy/k3s/kustomization.yaml` | [NEW] |
| `deploy/k3s/ingress.yaml` | [NEW] |
| `deploy/k3s/smoke-job.yaml` | [NEW] |
| `deploy/k3s/deploy.sh` | [REMOVE] |
| `.github/workflows/ci.yml` | [MODIFY] — `deploy-check` 잡 추가. 기존 잡과 권한은 [EXISTING] |
| `.github/workflows/cd.yml` | [NEW] |
| `deploy/argocd/appproject.yaml` | [NEW] |
| `deploy/argocd/application.yaml` | [NEW] |
| `deploy/ci/bump-image.sh` | [NEW] |
| `deploy/ci/check-manifests.sh` | [NEW] |
| `deploy/ci/image-exists.sh` | [NEW] |
| `deploy/ci/test/` | [NEW] |
| `README.md`, `.moai/project/tech.md`, `.moai/project/product.md`, `.moai/project/structure.md`, `problem-notebook-spec.md`, `CHANGELOG.md` | [MODIFY] — sync 단계 |
| `Dockerfile`, `.dockerignore`, `scripts/migrate-postgres.mjs`, 앱 코드 | [EXISTING] — 바꾸지 않는다. 이미지 라벨은 `docker build --label`로 붙인다 |
| 클러스터: `problem-notebook` 네임스페이스 라벨 | [MODIFY] — PSA `enforce: restricted`(관리자) |
| 클러스터: 운영 Deployment·Service·Ingress | [MODIFY] — Argo CD가 입양해 추적 표지가 붙고 이미지가 바뀐다 |
| 클러스터: `argocd`의 AppProject·Application `problem-notebook` | [NEW] — 관리자가 적용 |
| 클러스터: Secret `problem-notebook`·`ghcr-pull`, `argocd-cm`, `default` 프로젝트, `card` | [EXISTING] — 손대지 않는다 |

## 4. 제외 범위

### Out of Scope — `card`의 Argo CD 저장소 키

- `repo-server-mini2` 자격 증명 수리와 `card` Application의 Sync `Unknown` 해소.

### Out of Scope — 배포 알림

- argocd-notifications와 GitHub 커밋 상태 보고.

### Out of Scope — Argo CD 화면 노출

- Argo CD 화면용 Ingress, NodePort 정리, 인터넷 노출 점검.

### Out of Scope — Image Updater와 설정 저장소 분리

- Argo CD Image Updater 설치(G2).
- server-mini2를 설정 저장소로 쓰기(G3).

### Out of Scope — 워커와 AI

- 로드맵 4의 워커 Deployment와 그 이미지 빌드 변경.
- OI-02의 모델·제공자 결정, `ai/ai-gateway` 설정 변경.

### Out of Scope — 데이터와 다른 앱

- OI-07의 ChatGPT Sites D1 데이터 이전.
- kmcbeauty, card(dongle)의 어떤 변경.

### Out of Scope — 서버와 DB 호스트

- 서버 운영체제 갱신과 재시작, DB 호스트 변경, 호스트 nginx·Cloudflare 설정, 백업, 로그 수집.

### Out of Scope — 배포와 무관한 문서 절의 로그인 설명

- REQ-DEPLOY-021의 대상 절 밖에 남은 HTTP Basic 관련 설명(`product.md:36`, `:65`, `structure.md:108`, `:247`, `tech.md:121`, `:331`, 2026-12-05 기준).

### Out of Scope — 이번에 하지 않는 강화

- 이미지 허용 목록(ValidatingAdmissionPolicy), GHCR 이미지 정리 정책, `main` 보호 규칙, Git 웹훅으로 동기화 앞당기기, 스테이징 환경, 버전 태그 출시, 앱의 판 정보 노출, 기반 이미지 digest 고정, 앱 코드 변경.
