# SPEC-DEPLOY-001 설계

> - 작성: manager-spec, 2026-12-04. Tier L 산출물이다.
> - 요구사항은 spec.md, 인수 기준은 acceptance.md, 실행 순서와 단계는 plan.md에 있다. 이 문서는 구조, 객체 사양, 경합, 실패와 되돌리기, 보안 경계, 결정 기록을 다룬다.
> - 코드 대신 표와 필드 목록으로 적는다. run 단계에서 확인할 전제(spec.md §2.2의 A1~A14)에 걸린 값은 그 번호를 함께 적었다.
> - 0.5.0(2026-12-05): 보조 검토(FO-PLAN-2) 반영. 검사 스크립트 규칙 이름(§3.8), 확인 Job의 대상 주입(§3.5), 두 상태만 받는 Application 검사(§3.4), 시작 순서 표현(§4), R1의 K1 끄기와 되돌리기 유지 기간(§5.2)을 고쳤다.
> - 0.6.0(2026-12-05): 계획 감사 2회차(review-2)와 교차 확인(crossval-2)의 결함 반영. `bump`의 needs(§3.7)와 `wf-decide` 규칙(§3.8), 게시 잡 단계의 상대적인 순서(§3.7·§3.8), checkout의 자격 증명 표현(§3.7·§3.8·§6.2), 매니페스트와 앱 코드를 함께 바꾼 PR의 두 번 동기화(§4)를 고쳤다.
> - 0.7.0(2026-12-05): 교차 확인 3회차(crossval-3)의 결함 D29·D27 반영. `decide`의 두 조건 묶음을 이벤트 종류로 나누고(§3.7), `wf-decide`가 그 묶음을 요구하게 하고 `needs` 문맥 문장에 출처를 달았으며(§3.8), 위협 모델의 막는 장치를 고쳤다(§6.1).
> - 0.8.0(2026-12-05): run 진입 계획 감사(review-4)의 결함 D31·D32·D33 반영. `decide`가 대상 커밋을 어디서 읽는지, 게시 잡이 어느 트리를 빌드하고 `image-exists.sh`를 어디서 읽는지, `decide`·`bump`가 받는 이력의 깊이를 정했다(§3.7·§3.9·§4). 검사 규칙 `wf-source`와 판정에 쓰는 git 명령의 오류 처리를 더했고(§3.8), 확인 Job의 시도별 제한 시간과 간격을 정했다(§3.5).
> - 0.11.0(2026-12-09): sync 단계 화면 접속 안내 정정. M4 4-2 US-3에서 HTTPS NodePort는 연결이 끊기고 HTTP NodePort가 200을 돌려주었으며, 터널 목적지는 클러스터 노드 주소여야 했다. §8의 화면 행을 고쳤다.
> - 횟수 표기: "다시 시도 N번"은 첫 시도 뒤의 횟수이고, 합계가 필요한 곳에는 "모두 합쳐"를 함께 적는다(spec.md §2.3).

## 1. 구조와 데이터 흐름

### 1.1 구성 요소

| 구성 요소 | 위치 | 역할 | 가진 자격 증명 |
|---|---|---|---|
| CI 워크플로 `CI` | GitHub 호스티드 | lint, 타입 검사, 테스트, 두 빌드, 이미지 빌드(올리지 않음), 배포 검사 | `GITHUB_TOKEN`(`contents: read`) |
| CD 워크플로 `CD` | GitHub 호스티드 | `decide` → `publish` → `bump` | 잡별 `GITHUB_TOKEN`(§6.2) |
| GHCR 패키지 | `ghcr.io/antam2010/problem-notebook` | 이미지 저장 | 이 저장소에 Actions 쓰기 권한(US-1) |
| Git `main` | 공개 저장소 | 원하는 상태(`deploy/k3s`)와 Argo CD 객체 정의(`deploy/argocd`) | — |
| Argo CD | 클러스터 `argocd` | Git 확인(3분), 렌더, 적용, 상태 판정, 훅 실행 | 기본 설치의 클러스터 권한. 이 저장소용 자격 증명은 없다 |
| `problem-notebook` 네임스페이스 | k3s | Deployment, Service, Ingress, 확인 Job. Secret 두 개는 Git 밖 | `ghcr-pull`(kubelet이 이미지를 받을 때) |
| 관리자 | mini-server-01의 관리자 kubectl | Argo CD 객체 적용, PSA 라벨, 상태 읽기 | 기존 kubeconfig(조사:20) |

### 1.2 정상 경로

| 단계 | 행위자 | 입력 | 출력 | 실패하면 |
|---|---|---|---|---|
| 1 | 사람 | PR 병합 | `main`의 커밋 M | — |
| 2 | CI | M | 결론 | 실패하면 CD 잡이 모두 돌지 않는다 |
| 3 | CD `decide` | `workflow_run` 이벤트 또는 수동 입력 | 대상 커밋, 모드(`auto`·`pin`), 건너뜀 여부 | 조건이 맞지 않으면 끝난다 |
| 4 | CD `publish` | 대상 커밋 | 존재 확인(있음·없음·오류) → 태그 `sha-<커밋>`, digest | 존재 확인이 오류이거나 게시가 실패하면 갱신이 없고 운영은 그대로다 |
| 5 | CD `bump` | 태그, digest, 모드 | `main`의 갱신 커밋 B | 건너뛰거나 실패하면 원하는 상태는 그대로다 |
| 6 | Argo CD | `main`의 B(3분 안) | 동기화 operation | 실패하면 첫 시도 뒤 3번 다시 시도한 다음 `Failed`(세는 방식과 그 뒤의 동작은 A13) |
| 7 | k3s | 새 Pod 템플릿(digest) | init 마이그레이션 → 새 Pod 준비 → 이전 Pod 종료 | 준비되지 않으면 이전 Pod가 남는다(A7) |
| 8 | Argo CD PostSync | 모든 리소스 Healthy | 확인 Job 결과 | 실패하면 동기화가 `Failed`로 남는다. 운영은 새 Pod로 돌고 있다 |

### 1.3 경계 요약

| 방향 | 무엇이 오가나 | 자격 증명 |
|---|---|---|
| GitHub → 클러스터 | 없음. Argo CD가 끌어온다 | — |
| 클러스터 → GitHub | 공개 저장소 HTTPS 읽기 | 없음 |
| 클러스터 → GHCR | 이미지 받기 | `ghcr-pull` |
| GitHub → GHCR | 이미지 올리기 | 게시 잡의 `GITHUB_TOKEN` |
| GitHub → Git `main` | 갱신 커밋 | 갱신 잡의 `GITHUB_TOKEN` |
| 사람 → 클러스터 | 관리자 kubectl(승인 뒤), Argo CD 화면(터널) | 관리자 kubeconfig, Argo CD 계정 |

## 2. 파일 배치

| 경로 | 표시 | 적용하는 쪽 | 비고 |
|---|---|---|---|
| `deploy/k3s/kustomization.yaml` | [NEW] | Argo CD | §3.1 |
| `deploy/k3s/deployment.yaml` | [MODIFY] | Argo CD | §3.6 |
| `deploy/k3s/service.yaml` | [EXISTING] | Argo CD | 변경 없음 |
| `deploy/k3s/ingress.yaml` | [NEW] | Argo CD | 운영 Ingress 그대로 |
| `deploy/k3s/smoke-job.yaml` | [NEW] | Argo CD(PostSync 훅) | §3.5 |
| `deploy/k3s/deploy.sh` | [REMOVE] | — | 은퇴(U9) |
| `deploy/argocd/appproject.yaml` | [NEW] | 관리자 | §3.3 |
| `deploy/argocd/application.yaml` | [NEW] | 관리자 | §3.4 |
| `deploy/ci/bump-image.sh` | [NEW] | CD | §3.8 |
| `deploy/ci/check-manifests.sh` | [NEW] | CI, 개발자 | §3.8 |
| `deploy/ci/image-exists.sh` | [NEW] | CD(게시 잡) | §3.8, 빌드 전 존재 확인 |
| `deploy/ci/test/` | [NEW] | CI | 시험 |
| `.github/workflows/cd.yml` | [NEW] | GitHub | §3.7 |
| `.github/workflows/ci.yml` | [MODIFY] | GitHub | `deploy-check` 잡 추가 |

`deploy/`는 `.dockerignore`가 빼므로(`.dockerignore:39`) 이미지에 들어가지 않는다. Argo CD는 `deploy/k3s`만 렌더하므로 `deploy/argocd`와 `deploy/ci`는 동기화 대상이 아니다.

## 3. 객체와 계약

### 3.1 kustomization (`deploy/k3s/kustomization.yaml`)

| 필드 | 값 | 비고 |
|---|---|---|
| `apiVersion`, `kind` | `kustomize.config.k8s.io/v1beta1`, `Kustomization` | — |
| `namespace` | `problem-notebook` | 모든 리소스에 붙는다 |
| `resources` | `deployment.yaml`, `service.yaml`, `ingress.yaml`, `smoke-job.yaml` | 로컬 파일만 |
| `images` | 항목 하나(§3.2) | — |
| 그 밖 | 없음 | 원격 base, generator, patch, `commonLabels`를 쓰지 않는다. `commonLabels`는 확인 Job에 Service 선택자 라벨을 붙일 수 있어 금지한다 |

`argocd-cm`의 kustomize 빌드 옵션이 비어 있어 Argo CD는 기본 빌드로 렌더한다(조사:153).

### 3.2 이미지 항목 계약

| 칸 | 값 형식 | 쓰는 쪽 | 읽는 쪽 |
|---|---|---|---|
| `name` | `example.invalid/problem-notebook`(고정, 매니페스트의 이미지 자리) | 사람(처음 한 번) | kustomize |
| `newName` | `ghcr.io/antam2010/problem-notebook`(고정) | 사람(처음 한 번) | kustomize, 검사 |
| `newTag` | `sha-<40자리 16진수>`. 첫 갱신 전에만 운영 태그 `f3caf2b` | 갱신 잡, 사람(revert·고정) | 갱신 스크립트(순서 보호), 검사, 사람 |
| `digest` | `sha256:<64자리 16진수>`, 반드시 있다 | 갱신 잡, 사람 | kustomize(렌더), 검사 |

- 항목은 하나뿐이고, `newTag`와 `digest`는 같은 이미지를 가리킨다.
- 이 두 줄만 바뀐 커밋은 자동 실행이면 게시도 갱신도 하지 않고, 수동 실행이면 거절한다(D11, REQ-DEPLOY-007). 판정은 첫 부모와의 차이로 한다(§3.8). 그래서 사람이 이 두 줄을 고치거나 갱신 커밋을 revert하면, PR 병합 커밋으로 들어와도 그 값이 그대로 원하는 상태가 된다.
- 렌더 결과가 `이름:태그@digest`인지 `이름@digest`인지는 M1에서 확인한다(A3). 어느 쪽이든 kubelet은 digest로 받는다.

### 3.3 AppProject `problem-notebook`

| 필드 | 값 | 이유 |
|---|---|---|
| `metadata.namespace` | `argocd` | — |
| `spec.sourceRepos` | `https://github.com/antam2010/problem-notebook.git` 하나 | 출처 하나 |
| `spec.destinations` | `server: https://kubernetes.default.svc`, `namespace: problem-notebook` 하나 | 대상 하나 |
| `spec.clusterResourceWhitelist` | 빈 목록 | 클러스터 범위 리소스를 허용하지 않는다(허용 목록 방식에서의 추론, A6) |
| `spec.clusterResourceBlacklist` | `group: '*'`, `kind: '*'` 항목 하나 | 빈 허용 목록의 해석 하나에 기대지 않으려고 모든 클러스터 범위 그룹·종류를 함께 거부한다(DR-11, spec.md RR11) |
| `spec.namespaceResourceWhitelist` | `apps/Deployment`, `/Service`, `networking.k8s.io/Ingress`, `batch/Job` | `deploy/k3s`에 있는 종류만. ReplicaSet·Pod는 넣지 않는다(U12). 그래서 화면 트리에서 자식 리소스가 빠진다 |
| `spec.orphanedResources` | 설정하지 않음 | Git 밖 Secret 두 개가 늘 경고로 뜨지 않게 |
| `spec.roles`, `syncWindows`, `signatureKeys` | 없음 | — |

거부 목록과 동기화 옵션의 부딪힘이 없는지 확인했다. Application의 `syncOptions`는 처음과 나중 모두 비어 있고(§3.4), `CreateNamespace=true`처럼 클러스터 범위 리소스를 만드는 옵션을 쓰지 않는다. `problem-notebook` 네임스페이스는 이미 있어 Argo CD가 만들 일이 없고, `deploy/k3s`의 리소스 네 가지는 모두 네임스페이스 범위다.

### 3.4 Application `problem-notebook`

| 필드 | 처음(M4 4-2) | 자동 동기화를 켠 뒤(M4 4-5) |
|---|---|---|
| `metadata.namespace` | `argocd` | 같음 |
| `spec.project` | `problem-notebook` | 같음 |
| `spec.source.repoURL` | `https://github.com/antam2010/problem-notebook.git` | 같음 |
| `spec.source.path` | `deploy/k3s` | 같음 |
| `spec.source.targetRevision` | `main` | 같음 |
| `spec.destination` | `https://kubernetes.default.svc`, `problem-notebook` | 같음 |
| `spec.syncPolicy.automated` | 없음 | `selfHeal: true`, `prune: false` |
| `spec.syncPolicy.retry` | 없음 | `limit: 3`(첫 시도 뒤 다시 시도 3번), backoff 30초에서 두 배씩, 최대 5분 |
| `spec.syncPolicy.syncOptions` | 없음 | 없음 |
| 저장소 자격 증명 | 없음(공개 HTTPS, A4) | 같음 |
| 관리 주체 | 관리자 적용, Argo CD가 관리하지 않음 | 같음 |

- `application.yaml`은 이 표의 두 상태 가운데 하나와 정확히 같아야 한다. 처음 상태는 `automated`·`retry`·`syncOptions`가 모두 없고, 켠 뒤 상태는 오른쪽 칸과 같다. 검사 스크립트(`app-sync` 규칙, §3.8)는 그 밖의 조합(예: `prune: true`, `retry` 없는 `automated`, `automated` 없는 `retry`)을 거절한다. 그래서 M3 시점의 처음 상태와 M4 4-5의 켠 뒤 상태가 모두 CI를 통과한다(AC-DEPLOY-013).
- K2(자동 동기화 끄기)는 켠 뒤 상태에서 `automated`와 `retry`를 지워 처음 상태로 돌아가는 것이다. 클러스터 객체와 `application.yaml`을 같이 맞춘다(§5.3).

### 3.5 PostSync 확인 Job (`deploy/k3s/smoke-job.yaml`)

| 필드 | 값 |
|---|---|
| 종류와 이름 | `batch/v1` Job, `problem-notebook-smoke` |
| 주석 | `argocd.argoproj.io/hook: PostSync`, `argocd.argoproj.io/hook-delete-policy: BeforeHookCreation` |
| Pod 라벨 | `app.kubernetes.io/name: problem-notebook-smoke`. Service 선택자(`problem-notebook`)와 겹치면 안 된다. 겹치면 확인 Pod가 Service의 엔드포인트에 들어가 트래픽 일부를 받을 수 있다 |
| 이미지 | 이미지 자리. kustomize가 같은 digest로 바꾼다 |
| `imagePullSecrets` | `ghcr-pull` |
| `automountServiceAccountToken` | `false` |
| securityContext | `runAsNonRoot`, UID·GID 1000, seccomp `RuntimeDefault`, `allowPrivilegeEscalation: false`, capabilities `drop: [ALL]` |
| 환경 변수 | 확인 대상 세 개의 주소와 경로(비밀값 아님). 확인 코드는 대상을 이 환경 변수에서만 읽는다 |
| `backoffLimit`, `activeDeadlineSeconds` | `0`, `180`. 확인 셋(아래 ⓐ·ⓑ·ⓒ)은 차례로 돈다. 확인마다 코드 안에서 첫 시도 뒤 5번까지 다시 시도한다(모두 합쳐 6번). 시도마다 제한 시간은 5초(연결부터 응답을 다 받을 때까지)이고, 다시 시도하기 전에 3초 기다린다. 두 값은 확인 코드의 고정값이고 시험도 이 값으로 돈다(AC-DEPLOY-023). 계산: 한 확인의 최악은 6×5 + 5×3 = 45초이고 세 확인은 3×45 = 135초다. 기한 180초는 Pod를 만들고 띄우는 시간까지 포함한 Job 전체에 걸리므로(research.md §6.7) Pod가 뜨는 데 45초가 남고, 다시 시도를 모두 쓴 실패도 기한 전에 실패 줄을 남긴다 |
| 확인 | ⓐ 클러스터 안 상태 확인: `http://problem-notebook/api/healthz` → 200과 본문 `ok`. ⓑ 공개 상태 확인: `https://notebook.daeho.shop/api/healthz` → 200과 본문 `ok`. ⓒ 로그인 화면: `https://notebook.daeho.shop/login` → 200(본문은 보지 않는다) |
| 출력 | 확인마다 확인 이름이 든 상태 줄 하나. 실패하면 실패한 확인의 이름과 원인이 든 줄 하나를 남긴다. 응답 본문 전체와 헤더는 출력하지 않는다 |
| 코드 위치 | Job 매니페스트 안. ConfigMap 같은 새 리소스 종류를 들이지 않기 위해서다. 시험은 매니페스트에서 코드만 꺼내고, 대상 주소와 경로는 매니페스트의 값을 읽지 않고 환경 변수로 주입해 로컬 HTTP 서버에 대고 돌린다. 그래서 확인 경로를 바꾼 연습 커밋(M4 4-7의 X)에서도 CI가 통과한다(AC-DEPLOY-023) |

공개 주소 확인은 Pod에서 인터넷으로 나갈 수 있어야 한다(A5).

### 3.6 Deployment에서 바뀌는 것

| 항목 | 지금 저장소 | 바뀐 뒤 |
|---|---|---|
| `imagePullSecrets` | 없음 | `ghcr-pull` |
| 이미지 | 자리 표시(`example.invalid/...:unconfigured`) | 그대로 두고 kustomize가 바꾼다 |
| 그 밖 | AS-1에서 드러난 운영과의 차이 | 하나씩 판단해 반영하거나 기록한다 |
| 배포 전략 | 지정 없음(기본값) | AS-1 결과에 따라 명시할 수 있다(A7) |

### 3.7 워크플로 잡 그래프

`cd.yml` — 트리거는 `workflow_run`(`workflows: [CI]`, `types: [completed]`, `branches: [main]`)과 `workflow_dispatch`(입력 `commit`, 필수)이고, 최상위 `permissions`는 `{}`다.

| 잡 | 실행 조건 | 권한 | needs | 동시성 | 하는 일 | 출력 |
|---|---|---|---|---|---|---|
| `decide` | 자동(`github.event_name == 'workflow_run'`일 때): 결론 `success`, 이벤트 `push`, 브랜치 `main`, head 저장소 = `github.repository`. 수동(`github.event_name == 'workflow_dispatch'`일 때): `github.ref`가 `refs/heads/main`. 두 묶음을 이벤트 종류로 나누는 것은 `workflow_run` 실행의 `github.ref`가 늘 기본 브랜치(`main`)라서, 이벤트 종류 없이 이은 수동 조건은 자동 실행에서 늘 참이 되어 실패한 CI의 커밋까지 통과시키기 때문이다(research.md §6.1) | `contents: read` | — | — | checkout(`ref` 없음, `fetch-depth: 0`) → 대상 커밋과 모드 정하기. 대상 커밋은 자동이면 `github.event.workflow_run.head_sha`, 수동이면 `inputs.commit`이고 `github.sha`는 쓰지 않는다. 모드는 `github.event_name`이 `workflow_run`이면 `auto`, `workflow_dispatch`이면 `pin`이다(표 아래 "잡이 읽는 커밋과 이력") → `bump-image.sh classify`로 형식·`origin/main` 도달·이미지 항목만 바뀐 커밋인지 판정(자동은 건너뜀, 수동은 거절) | `commit`, `mode`, `skip` |
| `publish` | `skip`이 참이 아님 | `contents: read`, `packages: write` | `decide` | 커밋별 그룹, 취소 없음 | checkout 둘(작업 폴더 아래 서로 다른 `path`, 둘 다 `persist-credentials: false`): 스크립트용은 `ref`를 주지 않아 `main`을 받고, 빌드 소스용은 `ref: ${{ needs.decide.outputs.commit }}`로 대상 커밋의 트리를 받는다 → 존재 확인(스크립트용 checkout의 `deploy/ci/image-exists.sh`) → 없으면 빌드 소스용 checkout의 폴더를 빌드 컨텍스트로 `docker build --label ...`, 있으면 재사용 줄 → 로그인·푸시 단계(임시 `DOCKER_CONFIG`로 로그인, 없을 때만 푸시, `docker buildx imagetools inspect`로 digest와 라벨 읽기, 임시 설정 지우기). 존재 확인이 오류면 여기서 실패한다 | `tag`, `digest` |
| `bump` | `mode == pin` 또는 `vars.CD_ENABLED == 'true'` | `contents: write` | `decide`, `publish` | `problem-notebook-image-bump`, 취소 없음, `queue: max` | checkout(`ref` 없음, `fetch-depth: 0`) → `bump-image.sh apply`: 최신 `main` 받기 → (자동) 순서 보호 → 같으면 아무것도 하지 않음 → 이미지 항목 고치기 → 커밋 → push(거절되면 다시 받아 재적용, 첫 시도 뒤 3번까지 다시 시도, 모두 합쳐 4번) | 커밋 SHA 또는 건너뜀 |

잡이 읽는 커밋과 이력:

- 대상 커밋: 자동 실행은 `github.event.workflow_run.head_sha`(CI가 돈 커밋), 수동 실행은 `inputs.commit`이다. `github.sha`는 대상으로 쓰지 않는다. `workflow_run` 실행의 `github.sha`는 기본 브랜치의 마지막 커밋이고 `workflow_dispatch` 실행의 `github.sha`는 실행한 브랜치의 마지막 커밋이라, 앞 PR의 CI가 도는 사이에 다른 PR이 병합되거나 이전 커밋으로 수동 실행하면 대상과 달라진다(research.md §6.1). `github.event.inputs.commit`도 같은 값이지만, 검사가 한 꼴만 보도록 `inputs.commit`으로 쓴다.
- 빌드 소스: 게시 잡의 빌드 소스용 checkout은 `ref`로 `decide`의 출력 `commit`을 받는다. `ref`를 주지 않으면 checkout은 이벤트의 커밋, 곧 `main`의 머리 커밋을 받으므로, 대상이 머리 커밋이 아닐 때 다른 커밋의 코드에 `sha-<대상>` 태그와 `revision=<대상>` 라벨이 붙는다(research.md §6.2). 빌드 컨텍스트는 그 checkout의 폴더이고, Dockerfile과 `.dockerignore`도 그 트리의 것이다. 스크립트용 checkout은 다른 폴더에 있어 빌드 컨텍스트에 들어가지 않는다.
- 스크립트: `decide`·`bump`와 게시 잡의 존재 확인은 모두 `main`의 스크립트를 쓴다. `decide`·`bump`의 checkout과 게시 잡의 스크립트용 checkout은 `ref`를 주지 않아 `main`의 마지막 커밋을 받는다(수동 실행에서도 `decide`의 조건이 `github.ref == 'refs/heads/main'`을 요구한다). 존재 확인 스크립트를 대상 트리에서 읽지 않는 것은, 수동 실행이 `main`에서 도달할 수 있는 이전 코드 커밋을 모두 대상으로 받는데(REQ-DEPLOY-020) 이 SPEC이 병합되기 전 커밋의 트리에는 `deploy/ci/image-exists.sh`가 없기 때문이다.
- 이력: `decide`·`bump`의 checkout은 `fetch-depth: 0`으로 모든 브랜치와 태그의 전체 이력을 받는다. 기본값(1)은 커밋 하나만 받아 변경 집합(첫 부모와의 차이), `origin/main` 도달, 순서 보호(조상 판정), 옛 7자리 풀기를 판정할 수 없게 만든다(research.md §6.11). 그래도 판정할 수 없으면 §3.8대로 실패한다.
- 검사 규칙 `wf-source`(§3.8)가 대상 커밋, 게시 잡의 두 checkout, `decide`·`bump`의 이력 깊이를 본다.

게시 잡의 자격 증명 배치(REQ-DEPLOY-015: 빌드가 도는 동안 러너에 레지스트리 자격 증명이 없다):

| 단계 | 받는 자격 증명 | 디스크에 쓰나 | 뒤 단계에 남나 |
|---|---|---|---|
| checkout 둘(스크립트용, 빌드 소스용) | YAML에는 토큰을 적지 않는다. `actions/checkout`이 `token` 입력의 기본값(`github.token`)을 받기에만 쓴다. 스크립트용은 `ref` 없이 `main`을, 빌드 소스용은 `ref: ${{ needs.decide.outputs.commit }}`로 대상 커밋의 트리(빌드 컨텍스트)를 받는다 | 받는 동안에만 쓰고, 둘 다 `persist-credentials: false`라 단계 끝에 지운다(`actions/checkout`의 동작, 실행해 확인하지 않음) | 남지 않는다 |
| 존재 확인 | 단계 수준 `env`의 `GITHUB_TOKEN`. 그것으로 받은 bearer 토큰은 이 단계의 셸 변수에만 둔다. 두 값 모두 명령 인자로 넘기지 않는다(`curl`에는 표준 입력으로) | 쓰지 않는다 | 남지 않는다. 단계 출력은 `exists` 한 줄뿐이다 |
| 이미지 빌드 | 없음 | — | — |
| 재사용 줄(태그가 있을 때만, 존재 확인과 로그인·푸시 사이) | 없음 | — | — |
| 로그인·푸시 | 단계 수준 `env`의 `GITHUB_TOKEN`, `docker login --password-stdin`. 설정은 `RUNNER_TEMP` 아래 임시 `DOCKER_CONFIG` | 빌드가 끝난 뒤에만 쓴다 | 남지 않는다. 단계 끝에서 임시 설정을 지운다 |

`ci.yml`에 더하는 잡:

| 잡 | 실행 조건 | 권한 | 하는 일 |
|---|---|---|---|
| `deploy-check` | 기존 트리거(push `main`, pull request, 수동) | `contents: read` | 도구 확인(`command -v`와 판 출력, A9) → shellcheck → `check-manifests.sh` → 스크립트 시험 → 확인 코드 시험. `continue-on-error`를 두지 않고, 어느 단계도 종료 코드를 삼키지 않는다(`\|\| true` 등 없음) |

### 3.8 스크립트 계약

`deploy/ci/bump-image.sh`

| 하위 명령 | 입력(환경 변수) | 판정 순서 | 종료 코드 |
|---|---|---|---|
| `classify` | `MODE`, `TARGET_COMMIT` | 형식(40자리) → `origin/main` 도달 → 변경 집합(아래) 판정. 이미지 항목만 바뀐 커밋이면 자동은 건너뜀, 수동은 그 이미지를 만든 코드 커밋을 고르라는 줄과 함께 거절. 부모가 없는 커밋은 두 모드 모두 거절 | 0 진행 또는 건너뜀(출력 줄로 구분), 1 거절, 2 사용법 오류 |
| `apply` | `MODE`, `TARGET_COMMIT`, `TAG`, `DIGEST` | 최신 `main` → (자동) 기록된 커밋을 풀어 대상이 그 조상이면 건너뜀(풀지 못하거나 조상 판정이 git 오류로 끝나면 실패, 아래 "git 오류") → 기록과 같으면 아무것도 하지 않음 → 고치기 → 커밋 → push, 거절되면 다시 받아 재적용(첫 시도 뒤 최대 3번 다시 시도, 모두 합쳐 4번, 강제 push 없음) | 0 성공 또는 건너뜀, 1 실패, 2 사용법 오류 |

- 호출하는 곳은 세 곳이다: `cd.yml`의 `decide` 잡, `bump` 잡, `deploy/ci/test/`의 시험.
- 변경 집합: 커밋과 그 첫 부모의 차이로 정한다. 바뀐 파일은 `git diff --name-only <커밋>^1 <커밋>`, 바뀐 줄은 `git diff -U0 <커밋>^1 <커밋> -- deploy/k3s/kustomization.yaml`로 본다. PR은 두 부모 병합 커밋으로 들어오므로(research.md §2.4), 병합 커밋은 그 병합이 `main`에 들여온 변경으로 분류된다.
- 이미지 항목만 바뀐 커밋: 변경 집합의 파일이 `deploy/k3s/kustomization.yaml` 하나이고, 바뀐 줄이 이미지 항목의 `newTag`·`digest` 줄뿐이다.
- 부모가 없는 커밋: `main`에서는 저장소의 첫 커밋뿐이라 대상이 될 일이 없다고 보지만, 만나면 판정을 거절한다(종료 코드 1). 판정할 수 없는 커밋을 진행으로 치지 않는다.
- 기록된 커밋은 `newTag`에서 읽는다. `sha-<40>`이면 그 커밋, 옛 7자리면 그 약어를 git으로 푼 커밋이다.
- git 오류: 판정에 쓰는 git 명령이 오류로 끝나면 두 하위 명령 모두 그 결과를 어느 판정으로도 읽지 않고 종료 코드 1로 실패한다. `apply`의 조상 판정은 `git merge-base --is-ancestor <대상> <기록된 커밋>`의 종료 코드 0만 조상으로, 1만 조상 아님으로 읽고, 그 밖의 종료 코드(git 오류, research.md §6.11)는 실패로 처리한다. `if git merge-base --is-ancestor …`처럼 오류를 조상 아님으로 읽는 식은 쓰지 않는다. 기록된 커밋을 풀 수 없을 때도 같다. `sha-<40>`의 커밋이 이력에 없거나, 옛 7자리 약어가 커밋 하나로 풀리지 않는 경우(맞는 커밋이 없거나 여럿)다. 이때 이미지 항목은 그대로이고 커밋과 push를 하지 않는다. `classify`가 부모 없는 커밋을 거절하는 것(위)과 같은 원칙으로, 판정할 수 없는 커밋을 진행이나 건너뜀으로 치지 않는다.
- 커밋 작성자는 `github-actions[bot]`이고, 메시지는 한국어로 원본 커밋과 digest를 담는다.
- 쓰는 도구는 러너 기본 도구(`bash`, `git`, `sed`, `grep`, coreutils)뿐이고 YAML 도구를 쓰지 않는다. 이미지 항목은 §3.2 계약의 두 줄(`newTag`·`digest`)만 줄 단위로 고친다(spec.md A9, REQ-DEPLOY-015).

`deploy/ci/check-manifests.sh`

| 규칙 | 대상 | 내용 | 근거 |
|---|---|---|---|
| `no-remote` | 원본 `deploy/k3s/kustomization.yaml` | `resources`가 로컬 파일만 가리킨다(원격 주소, 원격 base 없음) | REQ-DEPLOY-008 |
| `no-secret` | 원본 `deploy/k3s/*.yaml` | `kind: Secret` 문서와 `secretGenerator`가 없다 | REQ-DEPLOY-008·018 |
| `no-common-labels` | 원본 `kustomization.yaml` | `commonLabels`·`labels`가 없다(§3.1) | REQ-DEPLOY-019, plan.md R19 |
| `image-entry` | 원본 `kustomization.yaml` | 이미지 항목이 하나이고 §3.2 계약을 따른다. `name`·`newName`은 고정값, `newTag`는 `sha-<40>` 또는 첫 갱신 전의 7자리, `digest`는 `sha256:<64>`로 반드시 있다 | REQ-DEPLOY-008 |
| `render` | 렌더 | kustomize 렌더가 성공한다 | REQ-DEPLOY-008 |
| `image-pin` | 렌더 | 모든 컨테이너 이미지가 `ghcr.io/antam2010/problem-notebook`(`:sha-<40>`이나 7자리 태그는 붙어도 된다)`@sha256:<64>`이다. `latest`와 digest 없는 참조가 없다 | REQ-DEPLOY-008 |
| `smoke-labels` | 렌더 | 확인 Job의 Pod 라벨이 Service 선택자의 키·값 쌍을 모두 담지 않는다 | REQ-DEPLOY-019, plan.md R19 |
| `appproject-cluster` | `deploy/argocd/appproject.yaml` | `clusterResourceWhitelist`가 비어 있고 `clusterResourceBlacklist`가 `group: '*'`, `kind: '*'` 항목 하나다 | REQ-DEPLOY-017 |
| `appproject-scope` | 같음 | `sourceRepos` 하나, `destinations` 하나, `namespaceResourceWhitelist`가 §3.3의 네 종류다 | REQ-DEPLOY-017 |
| `app-source` | `deploy/argocd/application.yaml` | `project`·`source`·`destination`이 §3.4와 같다 | REQ-DEPLOY-011 |
| `app-sync` | 같음 | `syncPolicy`가 §3.4의 두 상태 가운데 하나와 정확히 같다. 그 밖의 조합은 거절한다 | REQ-DEPLOY-012·014 |
| `wf-trigger` | `cd.yml`, `ci.yml` | `workflow_run.workflows`가 `ci.yml`의 `name`(`CI`) 하나를 가리키고, `types: [completed]`, `branches: [main]`이다. `workflow_dispatch`에 입력 `commit`이 있다 | REQ-DEPLOY-001 |
| `wf-decide` | `cd.yml` | `decide`의 `if`에서 자동 실행 네 조건은 `github.event_name == 'workflow_run'`과, 수동 실행 조건(`github.ref == 'refs/heads/main'`)은 `github.event_name == 'workflow_dispatch'`와 각각 같은 AND 묶음 안에 있다. 꼴은 `(github.event_name == 'workflow_run' && <자동 네 조건>) \|\| (github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main')`이다. 조건의 글자가 있어도 자기 이벤트 종류와 묶이지 않았으면 이 규칙을 어긴 것이다(이유는 §3.7 `decide`). `publish`와 `bump`는 각자 자기 `needs` 목록에 `decide`를 직접 둔다(`bump`는 `decide`와 `publish` 둘). `bump` → `publish` → `decide` 같은 간접 의존으로는 이 조건을 채우지 못한다. `needs` 문맥에는 직접 의존한 잡의 출력만 들어가므로(research.md §6.1), 직접 두지 않으면 `bump`의 `if`(`wf-switch`)와 `bump-image.sh apply`의 입력이 `decide`의 출력을 읽지 못한다. `publish`는 `decide`의 `skip`이 참이면 돌지 않는다 | REQ-DEPLOY-002·007·013 |
| `wf-source` | `cd.yml` | 잡이 읽는 커밋과 이력이 §3.7 "잡이 읽는 커밋과 이력"과 같다. ① `decide`는 대상 커밋을 자동 실행이면 `github.event.workflow_run.head_sha`, 수동 실행이면 `inputs.commit`으로 정해 스크립트에 넘긴다(두 글자가 `decide` 단계의 `env` 값에 있다). ② 주석을 뺀 YAML 값에 `github.sha`가 없다. ③ `publish`의 checkout은 둘이고 `path`가 서로 다르다. 빌드 소스용은 `ref`가 `${{ needs.decide.outputs.commit }}`이고 빌드 단계가 그 `path`를 빌드 컨텍스트로 쓴다. 스크립트용은 `ref`가 없고 존재 확인 단계가 그 `path` 아래의 `deploy/ci/image-exists.sh`를 부른다. ④ `decide`와 `bump`의 checkout은 `fetch-depth: 0`이다 | REQ-DEPLOY-001·005·020 |
| `wf-permissions` | `cd.yml`, `ci.yml` | 최상위 `permissions: {}`이고 잡별 권한이 §6.2와 같다. `ci.yml`의 모든 잡은 `contents: read`만 가진다 | REQ-DEPLOY-015 |
| `wf-runner` | `.github/workflows/*.yml` | 모든 잡의 `runs-on`이 `ubuntu-`로 시작하는 라벨 하나다(`self-hosted`나 사용자 정의 라벨 없음) | REQ-DEPLOY-016 |
| `wf-concurrency` | `cd.yml` | `bump`는 그룹 `problem-notebook-image-bump`, `cancel-in-progress: false`, `queue: max`다. `publish`는 그룹 이름에 대상 커밋이 들어가고 `cancel-in-progress: false`다 | REQ-DEPLOY-003·006, spec.md A12 |
| `wf-credentials` | `cd.yml`의 `publish` | §3.7 자격 증명 배치 표대로다. 두 checkout 모두 `persist-credentials: false`, YAML에서 토큰을 적어 넘기는 곳은 존재 확인·로그인·푸시 단계의 단계 수준 `env`뿐(잡 수준·빌드 단계 없음. checkout이 `token` 입력의 기본값으로 받기에만 쓰는 토큰은 YAML에 적히지 않아 이 규칙이 보지 않는다), 단계의 상대적인 순서 checkout(두 checkout 모두, 둘 사이의 순서는 따지지 않는다) → 존재 확인 → 빌드 → 로그인·푸시(재사용 줄 단계는 존재 확인과 로그인·푸시 사이), 존재 확인 단계는 `GITHUB_ENV`에 쓰지 않는다 | REQ-DEPLOY-015 |
| `wf-step-conditions` | `cd.yml`의 `publish` | 빌드 단계의 `if`는 `exists == 'false'`, 재사용 줄 단계의 `if`는 `exists == 'true'`이고, 로그인·푸시 단계는 `if`가 없거나 같은 비교만 쓴다. 상태 함수(`always()`, `success()`, `failure()`, `cancelled()`)가 없고, 존재 확인 단계에 `continue-on-error`가 없다 | REQ-DEPLOY-003 |
| `wf-latest` | `cd.yml` | 주석을 뺀 YAML 값에 `:latest` 이미지 태그가 없다(아래) | REQ-DEPLOY-003 |
| `wf-switch` | `cd.yml` | `bump`의 `if`가 `needs.decide.outputs.mode == 'pin' \|\| vars.CD_ENABLED == 'true'`이고, `publish`의 `if`에는 `CD_ENABLED`가 없다 | REQ-DEPLOY-013 |
| `wf-bump` | `cd.yml`의 `bump` | `setup-node`·`npm`·`docker build` 단계가 없고, push는 `GITHUB_TOKEN`으로 한다 | REQ-DEPLOY-007·015 |
| `wf-secrets` | `cd.yml` | `secrets.` 참조는 `secrets.GITHUB_TOKEN`뿐이다 | REQ-DEPLOY-015 |

- 출력: 규칙을 어길 때마다 `check-manifests: FAIL <규칙>: <원인>` 한 줄을 남긴다. 모두 지키면 `check-manifests: ok` 한 줄과 종료 코드 0, 하나라도 어기면 종료 코드 1, 사용법 오류는 2다. 시험은 원인 줄의 규칙 이름으로 어느 규칙이 걸렸는지 판정한다(acceptance.md §1).
- 순서: 원본 규칙(`no-remote`·`no-secret`·`no-common-labels`·`image-entry`)을 먼저 보고, 하나라도 어기면 렌더하지 않고 끝낸다. 원격 주소를 받으러 나가지 않게 하려는 것이다. 렌더 규칙과 Argo CD·워크플로 규칙은 그다음에 본다.
- 도구: `kubectl kustomize`나 `kustomize`, `yq`를 쓴다. 이 도구는 `deploy-check` 잡에서만 쓴다(spec.md A9).
- 호출하는 곳은 세 곳이다: `ci.yml`의 `deploy-check` 잡, `deploy/ci/test/`의 시험, README의 로컬 점검 안내.
- 워크플로의 `:latest` 검사는 `cd.yml`을 YAML로 읽어 주석을 뺀 값에서, `:latest` 바로 뒤에 이름 문자(`[A-Za-z0-9_.-]`)가 오지 않는 경우만 찾는다. 그래서 `runs-on: ubuntu-latest` 같은 실행기 이름과 `latest`가 든 한국어 주석에는 걸리지 않는다. 시험은 걸려야 하는 사례와 걸리면 안 되는 사례를 함께 둔다(acceptance.md AC-DEPLOY-003).

`deploy/ci/image-exists.sh` (빌드 전 존재 확인, DR-10)

| 입력(환경 변수) | 하는 일 | 출력 | 종료 코드 |
|---|---|---|---|
| `REGISTRY_TOKEN`(게시 잡의 `GITHUB_TOKEN`, 이 단계에만), `REGISTRY_USER`(`github.actor`), `IMAGE`(`antam2010/problem-notebook`), `TAG`, `REGISTRY`(기본 `https://ghcr.io`, 시험에서는 가짜 레지스트리) | ① 토큰 발급 주소(`$REGISTRY/token`, A11)에 Basic 인증으로 `repository:$IMAGE:pull` 범위의 bearer 토큰을 받는다. ② 그 토큰으로 `HEAD /v2/$IMAGE/manifests/$TAG`를 보낸다. `Accept`에는 OCI 색인·매니페스트와 Docker 매니페스트 목록·v2 매니페스트 형식을 담는다 | 상태 줄 하나(`image-exists: http=<코드> exists=<true·false>` 또는 `image-exists: error <원인>`). 성공할 때만 `$GITHUB_OUTPUT`에 `exists=true` 또는 `exists=false` 한 줄 | 0: 200(있음) 또는 404(없음). 1: 그 밖의 모든 경우(토큰 발급 실패, 401·403·429·5xx, 네트워크 오류, 응답 없음). 2: 사용법 오류 |

- 오류를 있음이나 없음으로 읽지 않는다. 판단할 수 없으면 실패하고, 게시 잡은 빌드도 재사용도 하지 않는다(REQ-DEPLOY-003).
- 토큰과 bearer 토큰은 파일, `$GITHUB_ENV`, `$GITHUB_OUTPUT`, 명령 인자, 출력 어디에도 두지 않는다. 셸 추적을 켜지 않는다(REQ-DEPLOY-015·018).
- 쓰는 도구는 러너 기본 도구(`bash`, `curl`, coreutils)뿐이다(spec.md A9).
- 호출하는 곳은 두 곳이다: `cd.yml`의 게시 잡, `deploy/ci/test/`의 시험.

### 3.9 수동 실행

| 항목 | 내용 |
|---|---|
| 시작 | Actions 화면의 Run workflow(`main`) 또는 `gh workflow run cd.yml --ref main -f commit=<40자리>` |
| 입력 | `commit` 하나. 스크립트에는 환경 변수로만 넘긴다 |
| 검사 | 40자리 16진수, `origin/main`에서 도달 가능, 이미지 항목만 바꾼 커밋이 아님(그런 커밋이면 그 이미지를 만든 코드 커밋을 고르라는 줄과 함께 실패, REQ-DEPLOY-007) |
| 동작 | 게시(태그가 있으면 재사용하고, 없으면 입력 `commit`의 트리를 빌드 컨텍스트로 빌드한다. 존재 확인 스크립트는 `main`에서 읽으므로 이 SPEC 병합 전의 코드 커밋도 대상이 된다, §3.7) → 고정 커밋. 순서 보호와 `CD_ENABLED`는 적용하지 않는다 |
| 쓰임 | 되돌리기, 같은 커밋 재배포, 건너뛴 커밋 따라잡기 |
| 되돌리기에 쓸 때 | §5.2의 고정 실행 절차를 따른다. K1을 먼저 끈다 |

## 4. 동시성과 경합

| 상황 | 일어나는 일 | 처리 | 근거 |
|---|---|---|---|
| 연달아 들어온 병합 M1, M2 | CD 실행이 둘이다. 게시는 커밋별로 따로(각 게시 잡은 자기 대상 커밋의 트리를 빌드한다. 두 실행의 `github.sha`는 모두 `main`의 머리 커밋일 수 있다, §3.7), 갱신은 하나씩 | 갱신 잡 동시성 그룹 하나, 취소 없음, `queue: max`. 대기 중인 갱신을 밀어내지 않고 하나씩 돈다. 대기한 실행이 시작하는 순서는 보장되지 않는다(문서: "ordering is not guaranteed"). 순서가 바뀌어 옛 커밋의 갱신이 나중에 돌아도 아래 순서 보호가 건너뛴다 | GitHub 동시성 안내(research.md §6.11), A12 |
| CI 완료 순서가 뒤집힘 | 옛 커밋의 갱신이 나중에 온다 | 순서 보호: 기록된 커밋의 조상이면 건너뛴다 | D6 |
| 늦게 끝난 옛 CI가 새 갱신 대기를 밀어냄 | 기본 대기(`queue` 없음)에서는 대기가 하나뿐이라, 더 늦게 대기한 옛 커밋의 실행이 새 커밋의 갱신 대기를 취소한다. 옛 커밋은 순서 보호로 건너뛰므로 새 커밋의 배포가 빠진다 | `queue: max`로 막는다(대기 100개까지). A12가 틀리면 그 증거와 함께 REQ-DEPLOY-006·AC-DEPLOY-006·`wf-concurrency` 규칙을 고치는 주석 회차를 열고, 그사이 빠진 커밋은 수동 실행으로 올린다 | research.md §6.11, DR-12, spec.md A12 |
| 사람의 병합이 갱신 push 사이에 들어옴 | push가 non-fast-forward로 거절된다 | 다시 받아 재적용, 첫 시도 뒤 3번까지 다시 시도(모두 합쳐 4번) | REQ-DEPLOY-006 |
| 되돌리기(R1·R2)와 자동 갱신 | R2 고정은 갱신 잡과 같은 그룹이고 수동 실행은 순서 보호를 받지 않는다. R1 revert는 이미지 항목을 옛 값으로 돌리므로, 그보다 새 커밋의 자동 갱신은 순서 보호에 걸리지 않고 그대로 기록된다. 그래서 되돌린 뒤에 앞선 병합의 자동 갱신이 돌면 R1과 R2 모두 덮인다 | §5.2 되돌리기 절차: K1을 먼저 끄고, 끝나지 않은 CD 실행이 없을 때 시작한다 | review-1 D13 반영, 보조 검토 LB-9 반영 |
| 같은 커밋의 게시가 겹침(자동과 수동) | 두 번 빌드해 태그를 덮을 위험 | 커밋별 게시 동시성, 태그가 있으면 재사용 | D2 |
| 갱신 커밋이 CI를 부르는가 | 부르지 않는다(`GITHUB_TOKEN`) | 토큰이 바뀌어도 D11이 끊는다 | GitHub 문서 |
| 동기화 중 새 커밋 | 다음 확인 때 새 동기화 | Argo CD가 처리 | — |
| 롤아웃이 겹침 | 새 템플릿이 진행 중인 ReplicaSet을 밀어낸다 | 마이그레이션은 advisory lock으로 하나씩 | `scripts/migrate-postgres.mjs:9` |
| `deploy/k3s`와 앱 코드를 함께 바꾼 PR이 병합됨 | 동기화가 두 번 일어난다. Argo CD가 3분 안에 병합 커밋 M의 새 매니페스트를 이전 이미지로 먼저 동기화하고, CI·게시·갱신이 끝난 뒤 갱신 커밋 B로 다시 동기화한다. 포트나 상태 확인 경로처럼 새 매니페스트가 새 코드에 기대면 첫 동기화의 새 Pod가 준비되지 못하거나(이전 Pod는 남는다, A7) PostSync 확인이 실패해, 다시 시도 3번 뒤 `Failed`가 남을 수 있다 | 중간 상태는 B의 동기화가 끝날 때까지 이어진다. 운영 지침: 매니페스트 변경과 코드 변경을 다른 PR로 나누거나, 나누지 않을 때는 이 중간 실패를 받아들인다. M4 연습은 이 경우를 지나지 않는다(spec.md RR12) | review-2 D23 반영, A7, A13 |

## 5. 실패와 되돌리기

### 5.1 실패 방식

| 실패 | 어디서 | 운영 영향 | 알아채는 곳 | 회복 |
|---|---|---|---|---|
| CI 실패 | GitHub | 없음 | Actions | 고친 PR |
| 존재 확인 오류(인증, 요청 한도, 레지스트리 장애) | `publish` | 없음. 빌드도 재사용도 하지 않는다 | Actions(존재 확인 줄) | 원인(US-1 권한, 레지스트리 상태) 확인 뒤 재실행 |
| 게시 실패(GHCR 권한 등) | `publish` | 없음 | Actions | US-1 확인 뒤 재실행 |
| 갱신 실패(push 다시 시도 3번까지 모두 거절) | `bump` | 없음. 원하는 상태 그대로 | Actions | 수동 실행 `commit=<M>` |
| Argo CD가 Git을 못 읽음 | repo-server | 없음. 마지막 상태 유지 | Application 조건 | 원인 조치 |
| 렌더 실패 | Argo CD | 없음 | Application 조건 | 고친 커밋 |
| 새 Pod 준비 실패 | k3s | 이전 Pod가 계속 서비스(A7) | Health `Progressing`·`Degraded` | 되돌리기 경로 |
| 이미지 받기 실패 | kubelet | 이전 Pod가 계속 서비스 | `ImagePullBackOff` | `ghcr-pull` 갱신(사용자) |
| PostSync 확인 실패 | 확인 Job | 새 Pod로 운영 중. 확인만 실패 | operation `Failed` | 원인 확인, 되돌리기 또는 고친 커밋 |
| retry 소진 | Argo CD | 위와 같음 | operation `Failed`(`retryCount` 3). 같은 커밋 재시도 없음(A13) | 새 커밋 또는 수동 동기화 |

### 5.2 되돌리기 경로

| # | 경로 | 속도 | 비고 |
|---|---|---|---|
| R1 | 갱신 커밋을 `git revert` | 빠름(빌드 없음) | 이미지 항목만 바꾼 커밋이라 게시·갱신이 건너뛰고, Argo CD가 이전 이미지로 동기화한다. 아래 되돌리기 절차를 따른다 |
| R2 | 수동 실행 `commit=<이전 코드 커밋>` | 빠름(이미지가 있으면 빌드 없음) | 봇의 고정 커밋, CI가 돌지 않는다. 아래 되돌리기 절차를 따른다 |
| R3 | 문제 코드의 병합 커밋을 revert | 느림(CI와 빌드) | 근본 수정. 정상 흐름으로 새 이미지가 나간다 |
| R4 | 비상: 자동 동기화 끄기(K2) → 관리자 `kubectl rollout undo` | 가장 빠름 | 자동 동기화가 켜진 동안 Argo CD rollback은 할 수 없다(문서). 뒤에 Git을 맞추고 K2를 되돌린다 |

- 자동으로 되돌리지는 않는다. 실패를 가리지 않기 위해서다.
- 되돌릴 때 매니페스트는 늘 `main`의 것이다. 새 매니페스트가 새 코드에 기대는 변경이면 옛 이미지가 뜨지 않을 수 있고(드묾), 그때는 R4를 쓴다.
- DB는 되돌리지 않는다. 마이그레이션은 더하기만 한다는 권장안(`tech.md:304-307`)에 기댄다.

되돌리기 절차(R1·R2 공통, README에도 적는다, REQ-DEPLOY-020·021):

1. K1(`CD_ENABLED`)을 `false`로 바꾼다. 그 뒤 들어오는 병합의 자동 갱신은 건너뛴다.
2. 끝나지 않은 CD 실행이 없을 때까지 기다린다. `gh run list --workflow cd.yml --json status --jq '[.[] | select(.status != "completed")] | length'`가 `0`이어야 한다. K1을 끄기 전에 이미 대기에 들어간 갱신이 되돌린 뒤에 돌아 되돌림을 덮지 않게 하려는 것이다.
3. 되돌린다. R1은 갱신 커밋의 `git revert`를 PR로 병합한다. R2는 `gh workflow run cd.yml --ref main -f commit=<이전 코드 커밋>`으로 고정 실행을 시작한다. 수동 실행은 K1과 관계없이 돈다.
4. 원인을 고친 커밋이 `main`에 들어온 뒤에만 K1을 다시 켠다. K1이 꺼진 동안 들어온 커밋은 자동으로 기록되지 않으므로, 고친 커밋은 수동 실행으로 올리거나 K1을 켠 뒤의 다음 병합으로 올린다.

이유: R2 고정은 갱신 잡과 동시성 그룹이 같고 수동 실행은 순서 보호를 받지 않는다. R1 revert는 이미지 항목을 옛 커밋으로 돌리므로 그보다 새 커밋의 자동 갱신이 순서 보호를 통과한다. 그래서 K1이 켜져 있으면 두 경로 모두 앞선 병합의 자동 갱신에 덮일 수 있다(§4).

유지 기간: 되돌린 원하는 이미지는 K1이 꺼져 있는 동안 유지된다. K1을 다시 켠 뒤 처음 기록되는 자동 갱신이나, 그 전의 수동 실행이 원하는 이미지를 바꾼다(REQ-DEPLOY-020).

### 5.3 비상 절차 (README에 들어갈 요지)

1. 관리자가 Application의 자동 동기화를 끈다(K2). `spec.syncPolicy`에서 `automated`와 `retry`를 지워 §3.4의 처음 상태로 돌리고, `deploy/argocd/application.yaml`도 같게 맞춘다.
2. `kubectl -n problem-notebook rollout undo deployment/problem-notebook`, 또는 임시로 이미지를 바꾼 렌더 결과를 `kubectl apply -f -`로 적용한다.
3. 원인을 고친 커밋이나 이미지 항목 되돌림으로 Git을 운영과 맞춘다.
4. 자동 동기화를 다시 켜고 Synced·Healthy를 확인한다.

## 6. 보안 경계

### 6.1 위협 모델 (공개 저장소)

| 행위자와 경로 | 노리는 것 | 막는 장치 | 남는 위험 |
|---|---|---|---|
| 포크 PR 작성자: PR의 워크플로 | 쓰기 토큰, 클러스터 | 포크 PR에는 비밀값이 없고 토큰은 읽기 전용(문서). 자체 실행기가 없다 | 설계상 없음 |
| 포크 PR: CI 완료 이벤트로 CD를 부르기 | 게시·갱신 | `decide`의 자동 네 조건(이벤트, 브랜치, head 저장소, 결론). 이 조건은 `github.event_name == 'workflow_run'`과, 수동 조건은 `github.event_name == 'workflow_dispatch'`와 묶여 있어 자동 실행에서 수동 조건이 대신 참이 되지 않는다(§3.7) | 조건이 빠지거나 이벤트 종류와 묶이지 않으면 뚫린다. `check-manifests.sh`가 검사한다(`wf-decide`) |
| 병합된 악성 변경(소유자 실수) | 매니페스트로 권한 상승, 도메인 가로채기 | AppProject의 종류·대상 제한, PSA `restricted`, PR 검토 | Ingress 호스트 변경은 가능(RR1) |
| 의존성 공급망(빌드 중) | `packages: write` 토큰 | 빌드가 도는 동안 러너에 레지스트리 자격 증명이 없다. checkout은 자격 증명을 남기지 않고(`persist-credentials: false`), 존재 확인은 빌드 앞 단계에서 끝나며 토큰을 파일·환경에 남기지 않고, 로그인은 빌드 뒤다(§3.7 자격 증명 배치 표). 빌드는 `docker build` 안에서 돈다 | 낮음 |
| 갱신 잡 오용 | `contents: write` | 신뢰된 push 실행에서만, 빌드·`npm` 없이 `main`의 스크립트만 | 낮음 |
| Argo CD 화면 | 관리자 권한 | 터널, 비밀번호는 사용자만 다룸 | NodePort 노출 여부 모름(RR9) |
| 네임스페이스 비밀값 | DB·LiteLLM 키 | Git 밖, 추적하지 않음 | Deployment를 바꿀 수 있는 쪽은 비밀값을 Pod에 붙일 수 있다(RR3) |

### 6.2 토큰 범위

| 잡 | 권한 | 그 토큰에 닿는 코드 | 수명 |
|---|---|---|---|
| CI 전체 | `contents: read` | 저장소 코드, npm 의존성 | 잡 동안 |
| `decide` | `contents: read` | `main`의 스크립트 | 잡 동안 |
| `publish` | `contents: read`, `packages: write` | checkout 단계(`actions/checkout`이 받기에만 쓰고 단계 끝에 지운다), 존재 확인 단계(`image-exists.sh`), 빌드 뒤 로그인·푸시 단계만 토큰을 받는다. 빌드 단계에는 토큰이 없고, 빌드는 컨테이너 안에서 돈다 | 잡 동안 |
| `bump` | `contents: write` | `main`의 갱신 스크립트와 git | 잡 동안 |

PAT, 저장소 비밀값, 클러스터 자격 증명은 GitHub에 없다.

### 6.3 AppProject 최소 권한

- 기본 설치에서 application-controller는 클러스터 전체 권한을 가진다. 이 앱이 할 수 있는 일을 묶는 것은 AppProject다.
- 출처 하나, 대상 하나, 클러스터 범위 리소스 없음, 네임스페이스 종류 네 개다.
- `default` 프로젝트는 모든 출처·대상·종류를 허용하므로 쓰지 않는다.
- AppProject와 Application은 관리자가 적용한다. Argo CD가 이 객체를 관리하면 프로젝트가 `argocd`의 `Application`을 허용해야 해 경계가 넓어진다.

### 6.4 Pod Security `restricted`

- AppProject는 Pod 명세의 내용을 묶지 못한다. 병합된 매니페스트가 특권 Pod나 hostPath를 만들면 단일 노드(컨트롤 플레인 겸함)를 넘볼 수 있다. PSA `restricted`가 이를 막는다.
- 지금 Deployment와 새 확인 Job은 그 기준에 맞게 쓴다. 적용 전에 서버 dry-run으로 운영 Pod에 위반 경고가 없는지 본다(AS-3).

### 6.5 비밀값

- Secret `problem-notebook`, `ghcr-pull`은 Git 밖에서 관리자가 다룬다. 어느 Application에도 속하지 않으므로 Argo CD가 추적하거나 지우지 않는다(문서의 고아 리소스 정의와 추적 방식에서의 추론, AC-DEPLOY-020으로 확인).
- 자동화는 Secret 값과 Argo CD 관리자 비밀번호를 읽지 않는다. 로그에는 상태 줄만 남긴다.

## 7. 결정 기록

| # | 결정 | 고른 것 | 버린 것 | 이유 | 근거 |
|---|---|---|---|---|---|
| DR-1 | 배포 실행 방식 | Argo CD가 끌어오는 GitOps | 자체 실행기(공유·전용 계정), 저장소 비공개 전환 후 실행기, server-mini2 실행기, 클러스터 안 주기 확인 | 공개 저장소에서 자체 실행기의 위험을 없애고, 이미 설치된 구성 요소를 쓰며, 사용자가 원한 정석이다 | U6, research.md §4 |
| DR-2 | 매니페스트 위치 | A: 이 저장소 `deploy/k3s` | B: server-mini2 kustomize(실행기 적용, dispatch, Argo CD) | 운영과 가장 가깝고, 교차 저장소 자격 증명이 없으며, 코드와 매니페스트를 한 PR로 바꾼다 | U3, research.md §7 |
| DR-3 | 새 이미지 반영 | G1: `main` 갱신 커밋 | G2: Argo CD Image Updater, G3: server-mini2 설정 저장소 | 원하는 상태가 Git에 남고, 새 구성 요소·자격 증명이 없으며, digest가 확정되고, 루프가 생기지 않는다 | U7, research.md §6.3 |
| DR-4 | Tier | L | M(권장했던 것) | 사용자 선택. 클러스터 객체와 보안 경계를 바꾸는 변경이라 설계 문서와 높은 감사 기준을 둔다 | U13 |
| DR-5 | 자동 동기화 | selfHeal 켬, prune 끔, retry 3번 | prune 켬, selfHeal 끔 | prune은 매니페스트 실수 하나로 운영 리소스를 지울 수 있다. selfHeal은 Git이 늘 운영을 설명하게 한다. retry는 일시 장애를 흡수한다 | U8 |
| DR-6 | `deploy.sh` | 은퇴 | 비상용 kustomize 래퍼 | selfHeal이 손 적용을 되돌리고, 두 번째 배포 경로는 혼란만 만든다 | U9 |
| DR-7 | 동기화 뒤 확인 | PostSync Job과 첫 배포 오케스트레이터 확인 | 오케스트레이터 확인만, GitHub 잡의 공개 주소 확인 | 매 동기화마다 자동으로 돌고 결과가 Argo CD에 남는다 | U10 |
| DR-8 | `CD_ENABLED` 켜는 때 | 병합 전 | 병합 뒤 수동 실행 | 첫 배포의 실제 문은 자동 동기화가 꺼진 Application이다 | U11 |
| DR-9 | AppProject 허용 목록 | ReplicaSet·Pod 넣지 않음 | 넣음 | 최소 권한. 화면 트리에서 자식이 빠지는 것을 받아들인다 | U12 |
| DR-10 | 빌드 전 존재 확인의 인증 | 레지스트리 v2 `HEAD /v2/<이름>/manifests/<태그>`. 게시 잡의 `GITHUB_TOKEN`으로 받은 짧은 bearer 토큰을 그 단계의 셸 변수에만 두고, 빌드 단계보다 앞서 끝나는 단계에서 묻는다(`image-exists.sh`) | ① Packages REST API ② 단계 한정 임시 `DOCKER_CONFIG`로 로그인한 뒤 `docker buildx imagetools inspect`의 오류 문구로 없음을 가리고, 빌드 전에 설정을 지우기(dongle 방식) ③ 로그인한 채로 빌드 | ①은 classic PAT만 받는다고 문서가 밝혀 PAT를 쓰지 않는다는 U4와 부딪힌다. ②는 자격 증명이 잠시 디스크에 쓰이고, 없음과 오류를 도구 출력 문구로 가려 도구 판이 바뀌면 틀릴 수 있다. 채택안은 디스크에 아무것도 쓰지 않고, 있음·없음·오류를 OCI 명세의 상태 코드(200·404·그 밖)로 가른다. ③은 REQ-DEPLOY-015를 어긴다 | research.md §6.12, A11 |
| DR-11 | AppProject의 클러스터 범위 차단 | 빈 허용 목록과 `group: '*'`, `kind: '*'` 거부 목록을 함께 둔다 | 빈 허용 목록만 | 문서는 빈 허용 목록의 뜻을 적지 않는다. 거부 목록을 더하면 두 장치가 모두 틀려야 뚫린다. 동기화 옵션이 클러스터 범위 리소스를 만들지 않아 부딪힘이 없다(§3.3) | review-1 D8 반영, research.md §6.4, spec.md RR11 |
| DR-12 | 갱신 잡의 대기 줄 | 동시성 그룹 하나, `cancel-in-progress: false`, `queue: max` | 기본 대기(대기 하나, 새 대기가 앞선 대기를 밀어냄), 고정 실행용 그룹을 따로 둠 | 기본 대기에서는 늦게 끝난 옛 CI의 실행이 새 커밋의 갱신 대기를 밀어내 배포가 빠질 수 있다. 그룹을 나누면 고정과 자동 갱신이 동시에 `main`에 써 경합이 는다. 되돌리기(R1·R2)와 자동 갱신의 겹침은 §5.2의 절차로 막는다 | review-1 D13 반영, research.md §6.11, A12 |

## 8. 관찰과 운영

| 무엇을 | 어떻게 |
|---|---|
| 동기화 상태 | (관리자) `kubectl -n argocd get application problem-notebook -o jsonpath='{.status.sync.status} {.status.health.status} {.status.sync.revision}'` |
| 마지막 동기화 결과 | `{.status.operationState.phase} {.status.operationState.retryCount}` |
| 확인 Job | `kubectl -n problem-notebook get job problem-notebook-smoke`와 그 로그 |
| 실행 중 이미지 | Pod `status.containerStatuses[].imageID` |
| 화면 | 사용자가 ssh 터널로 `argocd-server`의 HTTP NodePort를 연다. 터널 목적지는 접속 지점의 `localhost`가 아니라 클러스터 노드 주소다(M4 4-2에서 확인, plan.md §B.6) |
| 확인 주기 | Argo CD는 Git을 3분마다 확인한다(문서). 병합에서 배포까지 CI·게시·갱신 시간에 최대 3분이 더해진다 |
