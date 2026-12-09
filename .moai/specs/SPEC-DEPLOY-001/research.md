# SPEC-DEPLOY-001 조사 정리

> - 작성: manager-spec, 2026-12-04. plan 단계 Phase 6(조사 종합) 산출물이다. 같은 날 계획 검토 1회차(주석 1/6)에 맞춰 다시 썼고, 2회차 결정에 맞춰 고쳤다.
> - 1차 근거는 오케스트레이터가 읽기 전용으로 모은 `.moai/state/verify/4a2b11f7/cd-discovery.md`(아래 "조사")다. 1회차 뒤 더해진 Argo CD 사실은 조사:144-154에 있다.
> - 근거 표기: `path:line`은 저장소 루트 기준이다. "조사:n"은 `cd-discovery.md`의 n행이고, `dongle-*.yml:n`·`dongle-*.sh:n`은 같은 폴더에 있는 dongle 사본의 n행이다. `.moai/state/verify/`는 git 제외 대상이라 이 PC에만 있다.
> - 작성자는 서버와 클러스터에 명령을 보내지 않았고, 상태를 바꾸는 GitHub API도 부르지 않았다. 저장소 안에서는 읽기 전용 git 명령만 썼다(§2.4).
> - 미결 표시는 없다. 처음 판의 두 항목은 1회차에서, 이미지 반영 방법은 2회차에서 정해졌다(§4, §6.3, §7).
> - 조사 파일: "조사:n"은 작업 트리 사본(165행)의 행이다. 기본 checkout의 같은 경로 사본은 143행짜리 이전 판이라 144~165행이 없다. 공개 저장소라 원본을 SPEC 폴더로 옮기지 않고, 경로·행 수·sha256과 인용 대조를 §2.8에 적었다. 이 SPEC이 기대는 사실은 모두 §2에 옮겨 적었다.

## §0 이 판에서 바뀐 것

- 1회차: 사용자는 공개 저장소에서 자체 실행기를 쓰는 대신, 이미 설치된 Argo CD가 Git을 끌어오는(pull) GitOps 배포를 골랐다(U6). 저장소는 공개로 두고 자체 실행기는 두지 않는다. 매니페스트는 이 저장소 `deploy/k3s/`에 둔다(U3 = A). 그래서 실행기, 실행기용 kubeconfig와 Role, sudo 단계, 실행기 사전 점검, 커밋 검사의 계약 표지를 걷어냈다. 게시 잡, 태그 규칙, CI 읽기 전용 원칙, 로그 규칙, init 컨테이너 마이그레이션은 그대로다.
- 2회차: 사용자는 이미지 반영 G1(U7), 자동 동기화 selfHeal 켬·prune 끔·retry 3번(U8), `deploy.sh` 은퇴(U9), PostSync 확인 Job과 첫 배포의 오케스트레이터 확인(U10), 병합 전 `CD_ENABLED`(U11), 허용 목록에 ReplicaSet·Pod 미포함(U12), Tier L(U13)을 골랐다.
- 계획 감사 1회차 반영(review-1): 공개 문서 일곱 곳을 다시 받아(§10) 빌드 전 존재 확인의 인증(§6.12), 동시성 대기 동작(§6.11), AppProject 거부 목록(§6.4)을 확인했다. 확인하지 못한 플랫폼 동작은 전제 A10~A12로 적고 처음 문제가 되는 M 단계에서 확인한다(§6.7, §6.11, §6.12, §9). 병합 커밋 관례는 §2.4, 조사 파일 기록은 §2.8에 더했다.
- 보조 검토 반영(2026-12-05, FO-PLAN-2): 새 문서는 받지 않았다. 동시성 안내의 인용을 오케스트레이터가 2026-12-04에 받은 문장으로 맞췄다(§6.11). 실행하지 않은 kubectl 동작과 Argo CD retry 동작을 전제 A14·A13으로 옮기고(§2.3, §6.5, §6.7, §9), 로그인 방식을 앱 코드로 다시 확인했다(§3).
- 교차 확인 3회차 반영(2026-12-05, D29·D27): GitHub 이벤트 안내와 문맥 안내를 다시 받아 `workflow_run` 실행의 `GITHUB_REF`와 `needs` 문맥의 범위를 §6.1에 옮겨 적고, 주소를 §10에 더했다. 저장소 기본 브랜치는 읽기 전용 `gh repo view`로 확인했다.
- run 진입 계획 감사 반영(2026-12-05, D31~D33): GitHub 이벤트·문맥·웹훅 안내, REST API 설명 파일, `actions/checkout`의 `action.yml`, git `merge-base` 안내, Docker 빌드 문서, Kubernetes Job 안내를 받았다. `decide`의 대상 커밋 출처(§6.1), 게시 잡의 빌드 소스(§6.2), 확인 Job의 기한(§6.7), checkout의 이력 깊이와 조상 판정의 종료 코드(§6.11)를 옮겨 적고, 주소를 §10에 더했다.
- sync 단계 정정(2026-12-09, 0.11.0): 새 문서는 받지 않았다. M4 4-2 US-3에서 관찰한 화면 접속 방식(HTTP NodePort, 터널 목적지는 클러스터 노드 주소)을 §6.8에 옮겨 적었다.

## §1 조사 범위

| 출처 | 내용 | 비고 |
|---|---|---|
| 조사(`cd-discovery.md`) | 서버 배치, 클러스터 객체, 저장소와 운영의 차이, GHCR, dongle 방식, 저장소 설정, Argo CD 사실, 공백 | 2026-12-04, 읽기 전용 ssh·kubectl·gh. 비밀값은 이름과 형식만 읽었다(조사:5) |
| dongle 사본 5개 | `dongle-release.yml`, `dongle-deploy.yml`, `dongle-deploy.sh`, `dongle-tag-check.sh`, `dongle-ci.yml` | 태그로 돌고 자체 실행기로 배포한다. 게시와 로그 쪽 안전장치만 가져온다 |
| 저장소 파일 | `.github/workflows/ci.yml`, `Dockerfile`, `.dockerignore`, `deploy/k3s/*`, `scripts/migrate-postgres.mjs`, `proxy.ts`, `app/api/healthz/route.ts`, `README.md`, `.moai/project/*.md`, `problem-notebook-spec.md` | 작업 트리 `worktree-deploy-cd`, HEAD `3778d1a`(= `origin/main`) |
| 읽기 전용 git | 배포된 커밋 `f3caf2b`와 `main`의 차이 | §2.4 |
| GitHub 문서 | 자체 실행기 보안, 포크 PR 승인, `workflow_run`, `GITHUB_TOKEN`이 만든 이벤트, 패키지 권한, 공개 범위, Actions 요금 | 2026-12-04 WebFetch, §10 |
| Argo CD 문서 | 권장 사항, 추적 방식, 자동 동기화, AppProject, 고아 리소스, 훅, Git 확인 주기, 3.0 업그레이드 안내 | 2026-12-04 WebFetch, §10 |
| Argo CD Image Updater 문서 | 판과 상태, 갱신 전략, 쓰기 방식, 레지스트리 자격 증명 | 2026-12-04 WebFetch, §10 |

하지 않은 것: 별도 Explore 조사(조사와 겹친다), 조사 fan-out(사용자가 고르지 않았다), 서버·클러스터 확인(plan 단계에서 금지).

## §2 지금 상태

### 2.1 서버 배치

| 구성 | 사실 | 근거 |
|---|---|---|
| mini-server-01 | 관리자가 SSH로 접속하는 호스트다. 접속 지점과 계정은 공개 저장소라 적지 않는다. k3s·PostgreSQL·nginx는 이 호스트에 없다 | 조사:15-19 |
| | `kubectl` 컨텍스트 `default`가 클러스터 API 서버(사설망 주소, 적지 않음)를 가리킨다. 조사는 이 컨텍스트로 읽기만 했다 | 조사:20 |
| | dongle용 자체 실행기(`gh-runner`)가 있다. 이 SPEC은 실행기를 쓰지 않는다 | 조사:21-24 |
| mini-server-02 | 단일 k3s 노드(컨트롤 플레인 겸함), v1.36.5+k3s1. 호스트 PostgreSQL·nginx 위치는 관찰하지 못했다 | 조사:27-29 |
| 클러스터 | problem-notebook 말고도 `card`(dongle), `kmcbeauty`, `ai`(LiteLLM `ai-gateway`), `argocd`, traefik 3.7.13이 있다 | 조사:31-40 |

### 2.2 운영 중인 problem-notebook

| 항목 | 값 | 근거 |
|---|---|---|
| Deployment | 2026-12-01 생성, rollout revision 9(12-01~12-02에 손으로 아홉 번 배포). 필드 관리자는 `kubectl-client-side-apply`와 `k3s`이고 Argo CD 추적 표지가 없다 → 손으로 적용했다 | 조사:49-51, :126 |
| 이미지 | `ghcr.io/antam2010/problem-notebook:f3caf2b`. ReplicaSet 이미지 이력 7개(12-01~12-02) | 조사:35, :52-62 |
| Pod | init 컨테이너 `migrate`와 `notebook`이 같은 이미지. 환경 변수 6개는 secretKeyRef(값은 읽지 않음). `imagePullSecrets: ghcr-pull`. RollingUpdate | 조사:64-67 |
| Service·Ingress | Service는 ClusterIP 80. Ingress는 traefik, `notebook.daeho.shop`, 경로 `/`, TLS 블록 없음, Cloudflare 프록시. `https://notebook.daeho.shop`은 307로 `/login`에 보낸다 | 조사:68-71 |
| Secret | `ghcr-pull`(dockerconfigjson), `problem-notebook`(Opaque) — 이름과 형식만 | 조사:72 |

### 2.3 저장소와 운영의 차이

| 차이 | 영향 | 근거 |
|---|---|---|
| 저장소 `deployment.yaml`에 `imagePullSecrets`가 없다 | 클라이언트 쪽 apply는 last-applied 기준으로 이 필드를 지울 수 있다. last-applied에 들어 있는지는 확인하지 못했다. 지워지면 비공개 이미지를 받지 못한다. 반대로 last-applied에 없고 손으로 덧붙인 필드라면 `kubectl diff`가 보여 주지 않는다고 보므로(실행하지 않음, spec.md A14), M1에서 `metadata.managedFields`의 관리자 대조를 함께 한다(spec.md A2) | 조사:79-81, :165; `deploy/k3s/deployment.yaml:17-24` |
| 저장소에 Ingress 매니페스트가 없다 | 운영 Ingress는 `deploy/k3s/` 밖에서 만들어졌다 | 조사:82 |
| 환경 변수 이름 | 저장소 매니페스트와 운영이 같다 | 조사:88 |

운영에는 저장소에 없는 `imagePullSecrets`와 Ingress가 있으므로, 아홉 번의 수동 배포에 어떤 파일을 썼는지는 확인하지 못했다. 저장소의 `deploy/k3s/`가 출발점이라는 것만 환경 변수 이름이 같다는 데서 짐작할 수 있다.

### 2.4 배포된 커밋과 `main`의 차이

조사:73-75는 바뀐 파일 이름으로만 마이그레이션 변경을 살폈다. 계획 초안 때 경로 기준으로 다시 확인했다(작업 트리 HEAD `3778d1a`).

| 명령 | 결과 |
|---|---|
| `git rev-list --count f3caf2b..HEAD` | `18` |
| `git diff --shortstat f3caf2b..HEAD` | `32 files changed, 5640 insertions(+), 662 deletions(-)` |
| `git diff --stat f3caf2b..HEAD -- drizzle-postgres/ db/ scripts/migrate-postgres.mjs` | 출력 없음 |
| `git diff --stat f3caf2b..HEAD -- deploy/ Dockerfile .dockerignore package.json package-lock.json next.config.ts proxy.ts` | 출력 없음 |
| `git diff f3caf2b..HEAD -- '*.ts' '*.tsx' '*.mjs' '*.js'`에서 `process.env`가 든 추가·삭제 줄 | 없음 |
| 바뀐 파일 분포(`git diff --name-only`) | `app` 13, `runtime` 8, `features` 6, 루트 3, `.moai` 2 |

첫 배포는 DB 스키마, 의존성, 빌드 입력, 배포 매니페스트, 환경 변수를 바꾸지 않는다. 바뀌는 것은 화면과 도우미 코드뿐이다. init 컨테이너가 마이그레이션을 돌리지만 새로 적용할 파일이 없다.

PR은 두 부모 병합 커밋으로 `main`에 들어온다. review-1 반영 때 `git log --merges --format='%h %p %s' -8`로 다시 보니 #1~#7 병합 커밋 일곱 개가 모두 부모 둘이었다(예: `3778d1a`의 부모 `dab2582`, `286044b`). 부모를 정하지 않은 비교(`git show`의 결합 diff 등)는 깨끗한 병합의 변경을 비어 보이게 할 수 있으므로, 이미지 항목만 바꾼 커밋 판정은 첫 부모와의 차이로 한다(design.md §3.8).

### 2.5 GHCR와 태그

| 항목 | 값 | 근거 |
|---|---|---|
| 패키지 | `ghcr.io/antam2010/problem-notebook`, 비공개, 어느 저장소와도 연결되지 않았다. 그래서 이 저장소의 `GITHUB_TOKEN`으로는 아직 올릴 수 없다 | 조사:92-97 |
| 태그 관례 | 7자리 짧은 SHA. 푸시마다 태그 없는 매니페스트가 남는다 | 조사:99-102 |

### 2.6 저장소 설정

| 항목 | 값 | 근거 |
|---|---|---|
| 공개 범위 | 공개(U6에 따라 그대로 둔다) | 조사:136 |
| `main` 보호 | 없음(`Branch not protected`) | 조사:137 |
| 워크플로 기본 토큰 권한 | `read` | 조사:138 |

### 2.7 Argo CD (1회차 뒤 확인)

| 항목 | 값 | 근거 |
|---|---|---|
| 판과 상태 | `quay.io/argoproj/argocd:v3.6.3`. application-controller(StatefulSet), server, repo-server, applicationset-controller, dex, notifications-controller, redis가 모두 1/1 | 조사:146 |
| `card`가 Sync `Unknown`인 이유 | 저장소 자격 증명 `repo-server-mini2`가 `git@github.com:antam2010/server-mini2.git`에 SSH 인증을 못 한다. Argo CD 자체는 정상이다 | 조사:147-150 |
| 화면 노출 | `argocd-server`는 NodePort(HTTP·HTTPS에 노드 포트 하나씩, 번호는 적지 않음). `argocd` 네임스페이스에 Ingress는 없다 | 조사:151 |
| AppProject | `default`만 있다 | 조사:152 |
| `argocd-cm` | `application.resourceTrackingMethod`가 비어 있어 판의 기본값을 쓴다. `kustomize.buildOptions`와 `url`도 비어 있다 | 조사:153 |
| Image Updater | 클러스터 어디에도 설치되지 않았다 | 조사:154 |

조사 파일 144~165행(기본 checkout 사본에 없는 부분)에서 이 SPEC이 쓰는 사실은 위 표 여섯 줄과, §2.3에 옮긴 last-applied 공백(조사:165)이 전부다. 156~164행의 나머지 공백(dongle 실행기 계정의 kubeconfig, 호스트 PostgreSQL·nginx 위치, server-mini2 파일 내용)은 요구사항이 기대지 않는다.

### 2.8 조사 파일 기록과 인용 대조

| 항목 | 값 |
|---|---|
| 경로 | `.moai/state/verify/4a2b11f7/cd-discovery.md`(git 제외, 읽기 전용) |
| 작업 트리 사본 | 165행, sha256 `db563c08816b4ca6c64de360471b3d904ceedbdab3a5abe8efa1b048a6db9da8`. "조사:n"은 이 사본의 행이다 |
| 기본 checkout 사본 | 143행, sha256 `81a953a6c67c7b08a5b874e351895077c41a27ddd119630fcac1f4208244664a`. 이전 판이라 144~165행(Argo CD 사실과 공백 목록)이 없다 |
| 잰 명령과 때 | `wc -l`, `sha256sum`, 2026-12-04(review-1 반영 때) |
| SPEC 폴더로 옮기지 않는 이유 | 저장소가 공개이고, 이 파일에는 운영 호스트와 계정의 세부가 있다 |

spec.md·plan.md·design.md가 인용하는 범위와, 그 사실을 옮겨 적은 곳이다. 요구사항은 아래 사실에만 기대고, 원본 파일이 없어도 이 문서로 읽힌다.

| 인용 | 사실 | 옮겨 적은 곳 |
|---|---|---|
| 조사:20 | 관리자 kubectl 컨텍스트 | §2.1 |
| 조사:35 | 운영 이미지 `ghcr.io/antam2010/problem-notebook:f3caf2b` | §2.2 |
| 조사:38 | LiteLLM이 클러스터에 `ai/ai-gateway`로 있다 | §2.1 |
| 조사:49-51 | rollout revision 9, 손 적용, Argo CD 추적 표지 없음 | §2.2 |
| 조사:69 | Ingress가 `notebook.daeho.shop`을 받는다 | §2.2 |
| 조사:73-74 | 운영 커밋이 `main`보다 18커밋 뒤 | §2.4(저장소에서 다시 잼) |
| 조사:79-82 | 저장소 매니페스트에 `imagePullSecrets`와 Ingress가 없다 | §2.3 |
| 조사:92-97 | GHCR 패키지는 비공개이고 저장소와 연결되지 않았다 | §2.5 |
| 조사:126 | 12-01~12-02에 손으로 아홉 번 배포했다 | §2.2, §8 |
| 조사:131 | `problem-notebook-spec.md:72`가 운영 DB·레지스트리를 미정으로 적는다 | §8 |
| 조사:136-138 | 공개 저장소, `main` 보호 없음, 기본 토큰 `read` | §2.6 |
| 조사:144-154 | Argo CD 판·상태, `card` 저장소 키, NodePort, AppProject, `argocd-cm`, Image Updater | §2.7 |
| 조사:165 | 운영 Deployment의 last-applied에 `imagePullSecrets`가 있는지 모른다 | §2.3, §9 |

## §3 저장소 쪽 사실

| 항목 | 사실 | 근거 |
|---|---|---|
| CI 트리거 | `main` push, pull request, 수동 실행 | `.github/workflows/ci.yml:16-20` |
| CI 권한 | `contents: read`만 쓴다. 머리 주석이 비밀값과 레지스트리 업로드를 쓰지 않는다고 밝힌다(SPEC-INFRA-001 REQ-INFRA-011) | `ci.yml:9`, `:22-23`; `.moai/project/tech.md:229` |
| CI 잡 | `Verify`(lint·타입·테스트·두 빌드), `Docker build`(빌드만 하고 올리지 않는다) | `ci.yml:26-110`, `:90-92` |
| 이미지 | 2단계 빌드, `USER node`, 시작 명령은 마이그레이션 뒤 서버. 실행 이미지에 Node가 있다 | `Dockerfile:1-23` |
| 매니페스트 | 이미지 자리 `example.invalid/problem-notebook:unconfigured`, `automountServiceAccountToken: false`, 비루트·seccomp `RuntimeDefault`·권한 상승 금지·capabilities 전부 제거, `/api/healthz` 시작·준비 확인, `progressDeadlineSeconds: 300`, 배포 전략 미지정(기본값). Pod Security `restricted`에 맞는 형태로 보인다(서버 dry-run으로 확인할 일) | `deploy/k3s/deployment.yaml:9`, `:18-24`, `:27`, `:42-48`, `:86-114` |
| Service 선택자 | `app.kubernetes.io/name: problem-notebook` | `deploy/k3s/service.yaml:9-10` |
| `deploy.sh` | 인자 검사와 `:latest` 거부, `kubectl set image --local`로 두 컨테이너 렌더, Secret `problem-notebook` 조회, Service·Deployment 적용, `rollout status --timeout=330s` | `deploy/k3s/deploy.sh:9-37` |
| 마이그레이션 잠금 | `pg_advisory_lock(347611929, 1)`을 잡고 적용한다. 여러 Pod가 겹쳐도 하나씩 돈다 | `scripts/migrate-postgres.mjs:9-10`; `tech.md:208`, `:302` |
| 상태 확인 경로 | `proxy.ts`의 matcher가 `api/healthz`를 빼므로 로그인 없이 응답한다. DB 확인에 성공하면 200 `ok`, 실패하면 503 `unavailable` | `proxy.ts:8`; `app/api/healthz/route.ts:5-12` |
| 로그인 화면 | `/login` 페이지가 있다 | `app/login/page.tsx` |
| 코드가 읽는 환경 변수 | 운영 런타임은 `DATABASE_URL`과 `LITELLM_*` 네 개만 읽는다. `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`는 어디서도 읽지 않는다 | `process.env` 검색 결과; 커밋 `a8be9ef`(2026-12-01, Basic 인증 제거) |
| 로그인 방식(2026-12-05 코드로 다시 확인) | 이메일·비밀번호 로그인이다. `/api/session`의 POST가 이메일과 비밀번호를 받아 세션을 만들고, 세션 토큰은 SHA-256 값으로 DB에 둔다. `proxy.ts`가 부르는 `protect()`는 세션 쿠키가 없으면 화면 요청을 `/login`으로 보내고 API 요청에는 401을 준다. 선택된 런타임은 Node 쪽이다. 앱 코드에는 HTTP Basic 처리가 없다(`app`·`features`·`runtime`에서 `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`·`WWW-Authenticate` 검색 결과 없음) | `runtime/node/session.ts:14`, `:32-48`; `runtime/node/auth.ts:8-15`; `runtime/node/protection.ts:20-29`; `runtime/selected/protection.ts:1`; `tsconfig.json:26` |
| 빌드 컨텍스트 | `.dockerignore`가 `deploy`를 뺀다. `deploy/` 아래에 스크립트와 Argo CD 매니페스트를 더해도 이미지에 들어가지 않는다 | `.dockerignore:39` |

## §4 결정 경과: 자체 실행기에서 GitOps로

### 4.1 처음 판이 짚은 위험

- GitHub 보안 강화 안내는 자체 실행기를 "should almost never be used for public repositories on GitHub"라고 하고, 그 이유로 "any user can open pull requests against the repository and compromise the environment"를 든다. 자체 실행기는 "can be persistently compromised by untrusted code in a workflow".
- 포크 PR 워크플로 승인의 기본값은 첫 기여자만 막는다("By default, all first-time contributors require approval to run workflows.").
- dongle은 같은 호스트의 실행기를 호스트 root에 준한다고 기록했고(`dongle-deploy.yml:45-46`), 처음 결정(U5)은 그 계정을 공유했다.

### 4.2 GitOps가 위험을 없애는 방식

- 클러스터가 Git을 끌어온다. GitHub 쪽에는 클러스터 자격 증명이 없고, GitHub에서 온 코드가 서버에서 실행되지 않는다.
- 포크 PR의 CI는 GitHub 호스티드 실행기에서 돈다. 포크에서 온 `pull_request`에는 비밀값이 전달되지 않고 `GITHUB_TOKEN`은 읽기 전용이다(GitHub 이벤트 안내).
- 쓰기 권한이 있는 토큰은 게시 잡(`packages: write`)과 이미지 갱신 잡(`contents: write`)에만 있다. 두 잡은 이 저장소 `main`의 push로 시작되어 성공한 CI 실행이나 `main`에서 시작한 수동 실행에서만 돈다(§6.1).
- 그 결과 공개 저장소를 그대로 둘 수 있다.

### 4.3 GitOps에서 새로 생기는 노출

| 노출 | 내용 | 대응 |
|---|---|---|
| 병합이 곧 배포 | Argo CD는 `main`을 따른다. 병합된 PR의 매니페스트 변경(Deployment, Service, Ingress, Job)이 그대로 운영에 간다. Ingress 호스트를 바꾸면 다른 앱 도메인으로 끼어들 수도 있다 | 소유자의 PR 검토. AppProject로 대상·종류를 묶고, 네임스페이스에 PSA `restricted`를 걸어 특권 Pod를 막는다 |
| Argo CD 컨트롤러 권한 | 기본 설치에서 컨트롤러는 클러스터 전체 권한을 가진다(이 설치의 ClusterRole은 보지 않음). 앱이 할 수 있는 일을 묶는 것은 AppProject다 | 전용 AppProject(§6.4). `default` 프로젝트를 쓰지 않는다 |
| Argo CD 화면 | NodePort 두 개(조사:151). 인터넷에서 닿는지는 확인하지 못했다 | 사용자는 ssh 터널로 본다. 화면용 Ingress는 범위 밖 |
| 공개된 매니페스트 | 네임스페이스, Secret 이름, 도메인이 보인다 | 도메인은 이미 공개 DNS이고 비밀값은 Git에 없다 |

## §5 dongle 방식에서 가져올 것

dongle은 `v*` 태그로 돌고(`dongle-release.yml:13-15`), 자체 실행기로 배포한다(`dongle-deploy.yml:51`). 이 SPEC은 둘 다 따르지 않는다. GitHub 호스티드 잡에 맞는 안전장치만 가져온다.

| 장치 | dongle 위치 | 이 SPEC에서 |
|---|---|---|
| 진행 중인 작업은 취소하지 않는 동시성 그룹 | `dongle-deploy.yml:52-60` | 이미지 갱신 잡과 같은 커밋의 게시 잡 |
| 입력은 환경 변수로만 스크립트에 전달 | `dongle-deploy.yml:78-90`, `:103-109` | 수동 실행 입력 `commit` |
| 레지스트리 로그인은 `RUNNER_TEMP` 아래 별도 설정 폴더 | `dongle-deploy.sh:300-327` | 게시 잡의 로그인·푸시 단계. 빌드가 끝난 뒤에 로그인하고 단계 끝에서 설정을 지운다. 빌드 전 존재 확인은 로그인하지 않고 디스크에 아무것도 쓰지 않는다(§6.12) |
| 상태 줄만 출력, 값·셸 추적 출력 금지 | `dongle-deploy.sh:23-27`, `:42-44` | CD 워크플로와 확인 Job |
| 같은 태그를 다시 올리지 않고 움직이는 태그를 만들지 않음 | `dongle-release.yml:96-117` | `sha-<커밋>` 하나, 있으면 digest 재사용 |
| 레지스트리가 "없음"이라고 답할 때만 미게시로 판단 | `dongle-tag-check.sh:27-31`, `:119-138` | 게시 잡의 "이미 있는가" 판단. 원칙(없음만 미게시, 그 밖은 실패)은 같게 지키되, dongle처럼 로그인 뒤 도구 오류 문구로 가리지 않고 HTTP 상태 코드로 가린다(§6.12) |
| 저장소 변수로 자동 배포 켜고 끄기 | `dongle-release.yml:126` | `CD_ENABLED`(이미지 갱신 잡의 스위치) |
| 대상 커밋이 `main`에서 도달 가능한지 확인 | `dongle-tag-check.sh:64-86` | 수동 실행 입력 확인 |

가져오지 않는 것: 자체 실행기 라벨 규칙, 실행기에서 커밋 ID로 다시 받기와 계약 v1 표지, 호스트 사전 점검, kubectl로 실행 중 digest 읽기(Argo CD와 확인 Job이 맡는다), 배포 스크립트의 마이그레이션 Job, CI 산출물 이미지 재사용.

## §6 설계 선택지

### 6.1 "CI 통과 뒤" 실행 방식

| 방식 | 판단 |
|---|---|
| T1 새 `cd.yml`가 CI 완료(`workflow_run`)를 받는다 | **채택**. `ci.yml`의 읽기 전용 원칙(REQ-INFRA-011)을 지킨다. 조건은 결론 `success`, 이벤트 `push`, 브랜치 `main`, head 저장소 = 이 저장소 |
| T2 `ci.yml`에 `needs`로 잇기 | 기각. CI 파일에 쓰기 권한이 들어가 SPEC-INFRA-001의 결정을 깬다 |
| T3 `push` 트리거 + CI 결과 조회 | 기각. 결과 조회 코드가 따로 필요하다 |

- `workflow_run`은 기본 브랜치에 워크플로 파일이 있을 때만 돌고, 앞선 워크플로가 그렇지 못해도 "is able to access secrets and write tokens"(GitHub 이벤트 안내). 그래서 pull request 실행을 반드시 거른다.
- `branches` 필터는 앞선 워크플로가 돈 브랜치 이름을 본다(문서). 포크의 브랜치 이름도 `main`일 수 있으므로(추론) 이벤트 종류와 head 저장소를 함께 본다.
- `workflow_run` 실행의 `GITHUB_REF`는 기본 브랜치다. 이벤트 안내 표의 `workflow_run` 행은 `GITHUB_SHA`를 "Last commit on default branch", `GITHUB_REF`를 "Default branch"로 적고, 같은 절은 "A workflow run is triggered regardless of the conclusion of the previous workflow."라고 한다(§10, 2026-12-05 다시 받음). 이 저장소의 기본 브랜치는 `main`이다(2026-12-05, 읽기 전용 `gh repo view`의 `defaultBranchRef`). 그래서 자동 실행에서 `github.ref == 'refs/heads/main'`은 앞선 CI의 결론·이벤트·head 저장소와 관계없이 늘 참이고, `decide`는 자동 조건을 `github.event_name == 'workflow_run'`과, 수동 조건을 `github.event_name == 'workflow_dispatch'`와 묶는다(design.md §3.7, D29).
- `needs` 문맥은 직접 의존한 잡의 출력만 담는다. GitHub 문맥 안내는 "The `needs` context contains outputs from all jobs that are defined as a direct dependency of the current job. Note that this doesn't include implicitly dependent jobs (for example, dependent jobs of a dependent job)."라고 한다(§10, 2026-12-05 받음). 그래서 `decide`의 출력을 읽는 `publish`와 `bump`는 각자 `needs`에 `decide`를 직접 둔다(design.md §3.8 `wf-decide`, D18·D27).
- 대상 커밋의 출처(D31): 문맥 안내는 `github.sha`를 "The commit SHA that triggered the workflow. The value of this commit SHA depends on the event that triggered the workflow."라고 한다. 이벤트 안내 표에서 그 값(`GITHUB_SHA`)은 `workflow_run`이면 "Last commit on default branch", `workflow_dispatch`이면 "Last commit on the `GITHUB_REF` branch or tag"다(§10, 2026-12-05 받음). 그래서 `github.sha`는 CI가 돈 커밋과도, 수동 실행에 준 커밋과도 다를 수 있다. CI가 돈 커밋은 이벤트 페이로드에 있다. 문맥 안내는 `github.event`를 "The full event webhook payload."라고 하고, 웹훅 안내의 `workflow_run` 완료(`completed`) 페이로드는 필수 매개변수로 `workflow_run` 객체를 담는다. 그 객체의 필드는 웹훅 안내가 적지 않고 REST API의 워크플로 실행 안내를 가리킨다. GitHub REST API 설명 파일의 `workflow-run` 스키마는 `head_sha`를 "The SHA of the head commit that points to the version of the workflow being run."이라고 하고, 같은 파일의 웹훅 스키마 `webhook-workflow-run-completed`의 `workflow_run`에도 `head_sha`·`head_branch`·`event`·`conclusion`·`head_repository`가 있다. 수동 실행의 입력은 이벤트 안내대로 "When the workflow runs, you can access the input values in the `inputs` context."이고, `github.event.inputs`에도 같은 값이 있다("The information in the `inputs` context and `github.event.inputs` context is identical except that the `inputs` context preserves Boolean values as Booleans instead of converting them to strings."). 그래서 `decide`는 대상 커밋을 `github.event.workflow_run.head_sha`와 `inputs.commit`에서 읽고 `github.sha`는 쓰지 않는다(design.md §3.7, §3.8 `wf-source`).

### 6.2 이미지 태그

- `sha-<40자리 커밋>` 하나만 올린다. `latest`·짧은 SHA·버전 태그는 없다. `tech.md:155`, `:265`의 권장과 dongle(`dongle-release.yml:109-111`), kmcbeauty(조사:37)의 전체 SHA 태그와 같다.
- 원하는 상태에는 태그와 함께 digest를 적는다. 같은 태그가 다른 내용으로 바뀌어도 운영이 따라가지 않는다.
- 이미지는 `docker build` 안에서 빌드한다. `npm ci`가 빌드 컨테이너 안에서 돌아 러너의 환경 변수에 닿지 않는다. review-1 반영 때 이를 더 강한 성질로 바꿨다. 빌드가 도는 동안 러너에는 레지스트리 자격 증명을 아예 두지 않는다(REQ-DEPLOY-015). checkout은 `persist-credentials: false`로 토큰을 남기지 않고(§6.12), 존재 확인은 빌드 앞 단계에서 끝나며 아무것도 남기지 않고, 로그인은 빌드가 끝난 뒤에 한다.
- 이미지 라벨은 `docker build --label`로 붙인다. Dockerfile에 `ARG`·`LABEL`을 더하지 않으므로 Dockerfile을 바꾸지 않는다는 제약(spec.md §5)과 맞는다.
- 빌드 소스(D31): `actions/checkout`의 `action.yml`은 `ref`를 "The branch, tag or SHA to checkout. When checking out the repository that triggered a workflow, this defaults to the reference or SHA for that event. Otherwise, uses the default branch.", `path`를 "Relative path under $GITHUB_WORKSPACE to place the repository"라고 한다(§10, 2026-12-05). 그래서 `ref`를 주지 않은 게시 잡의 checkout은 대상 커밋이 아니라 이벤트의 커밋(§6.1의 `GITHUB_SHA`, `main`의 마지막 커밋)을 받는다. 게시 잡은 빌드 소스용 checkout에 `ref`로 대상 커밋을 주고, 스크립트용 checkout과 다른 폴더에 받는다. Docker 문서에 따르면 `docker build`의 위치 인자가 빌드 컨텍스트이고("To use a local build context, you can specify a relative or absolute filepath to the `docker build` command."), `--file`을 주지 않으면 "a file named `Dockerfile` at the root of the build context is used by default"이며, `.dockerignore`는 "in the root directory of the context"에서 찾는다. 그래서 빌드 소스용 폴더를 컨텍스트로 주면 그 커밋의 Dockerfile과 `.dockerignore`로 빌드하고, 스크립트용 폴더는 컨텍스트에 들어가지 않는다(design.md §3.7).

### 6.3 새 이미지 반영 방법 (2회차에서 G1로 결정)

선택지 표와 결정 기록은 plan.md §B.1과 design.md §7(DR-3)에 있다. 아래는 근거다.

**G1 — 게시 뒤 GitHub 호스티드 잡이 `kustomization.yaml`의 이미지를 고쳐 `main`에 커밋**

- 다시 돌기: GitHub 안내 "Triggering a workflow from a workflow"는 "When you use the repository's `GITHUB_TOKEN` to perform tasks, events triggered by the `GITHUB_TOKEN` will not create a new workflow run"이라고 한다. 예외는 `workflow_dispatch`와 `repository_dispatch`, 그리고 그 토큰이 만들거나 고친 pull request의 일부 이벤트(승인 대기 상태로 실행 생성)다. 갱신 커밋 push는 CI를 다시 돌리지 않고, 그러니 CD도 다시 돌지 않는다.
- 다른 토큰으로 바꿀 때: PAT나 App 토큰으로 push하면 CI가 돈다. 그때도 "이미지 항목만 바꾼 커밋은 게시도 갱신도 하지 않는다"는 규칙(plan.md D11)이 루프를 끊는다.
- 연속 병합 경합: 갱신 잡을 동시성 그룹으로 하나씩 돌린다(취소 없음). 앞서 들어온 커밋 때문에 push가 거절되면 최신 `main`을 다시 받아 같은 변경을 다시 적용한다. 대상이 이미 기록된 커밋의 조상이면 건너뛴다.
- 커밋 소음: 병합마다 봇 커밋이 하나 붙는다. 갱신 커밋에는 CI 결과가 붙지 않는다.
- Argo CD 권장 사항: "Keeping Config in Its Own Repo"는 설정 전용 저장소를 권하며 이유 다섯 가지를 든다. 설정만 바꿀 때 빌드를 돌리지 않기, 개발 소음 없는 감사 이력, 여러 저장소로 된 서비스, 소스와 운영의 쓰기 권한 분리, 그리고 "pushing manifest changes to the same Git repository can trigger an infinite loop of build jobs and Git commit triggers". 이 프로젝트에서는 루프가 `GITHUB_TOKEN` 성질로 생기지 않고, 서비스가 하나이며, 저장소에 쓰는 사람이 소유자 한 명이다. 남는 비용은 감사 이력의 소음과 "설정만 바꿔도 CI가 돈다"는 점이고, 사용자가 A를 고른 이유(단순함, 코드와 매니페스트를 한 PR로)를 지키는 대가다.
- 앞으로의 브랜치 보호: GitHub 보호 브랜치 안내에 따르면 "Actors may only be added to bypass lists when the repository belongs to an organization". 이 개인 저장소에서 `main`에 PR 필수나 상태 검사 필수를 켜면 봇을 예외로 둘 수 없고, 봇의 직접 push가 막힐 수 있다(상태 검사 필수가 직접 push를 어떻게 다루는지는 확인하지 못했다). 그때는 갱신 대상을 배포 전용 브랜치로 옮기거나 G2·G3로 바꿔야 한다.
- 되돌리기: 갱신 커밋을 `git revert`하면 그 revert는 이미지 항목만 바꾼 커밋이라 다시 덮이지 않고, Argo CD가 이전 이미지로 동기화한다(§6.10).

**G2 — 클러스터에 Argo CD Image Updater 설치**

- 판과 상태: 문서는 v1.x를 다루고 v1.4.0 CRD를 언급한다. v1.0.0부터 Application 주석 대신 `ImageUpdater` 사용자 정의 리소스로 설정한다. 지원하는 Argo CD 판 표는 문서에 없어 v3.6.3과의 호환은 확인하지 못했다. 문서는 "Argo CD Image Updater is under active development"라고 하고 "You are welcome to test it out on non-critical environments"라고 권한다.
- 갱신 전략: 문서상 전략은 `semver`, `newest-build`, `alphabetical`, `digest`, `calver`다. 태그가 커밋 SHA라 순서가 없으므로 `newest-build`("update to the most recently created image tag")와 `^sha-[0-9a-f]{40}$` 태그 필터를 써야 한다. "가장 최근 빌드"는 "가장 최근 병합"과 다를 수 있다. 빌드 완료 순서가 뒤집히거나, 되돌리려고 옛 커밋 이미지를 다시 빌드하면 그 옛 이미지가 배포된다. 사람이 고정한 이미지도 다음 확인 때 덮인다. 태그마다 메타데이터를 읽는 비용은 이번 문서에서 확인하지 못했다.
- GHCR 읽기 자격 증명: 형식은 `pullsecret:<namespace>/<secret_name>`이지만, 기본으로 Image Updater는 "can only read secrets from the same namespace where it is installed to". `problem-notebook` 네임스페이스의 `ghcr-pull`을 그대로 쓸 수 없고 `argocd` 네임스페이스에 사본이 필요하다.
- 쓰기 방식: 기본은 Application 객체를 직접 고치는 `argocd` 방식이고, 문서는 이를 "pseudo-persistent"라고 하며 Application을 지우고 다시 만들면 바뀐 내용이 사라진다고 경고한다. 원하는 이미지가 Git에 남지 않는다. `git` 방식은 쓰기 권한이 있는 PAT 또는 저장소에 설치한 GitHub App이 필요하고, `.argocd-source-<appName>.yaml`이나 kustomization 파일에 커밋한다. U4의 PAT 없음 방침과 부딪힌다.
- 설치·갱신 부담: 컨트롤러와 CRD를 들이고, Argo CD를 올릴 때마다 호환을 따로 확인해야 한다. 설치는 관리자 kubectl로 되고 sudo는 필요 없다.
- 장점: `argocd` 방식이면 `main`에 봇 커밋이 생기지 않고 GitHub 쪽 쓰기 토큰이 없으며 브랜치 보호와 부딪히지 않는다.

**G3 — server-mini2를 설정 저장소로 (언급만)**

- Argo CD 권장 사항에 가장 가깝다. 그러나 사용자의 A 결정과 다르고, `card`를 멈추게 한 `repo-server-mini2` 키를 먼저 고쳐야 하며(조사:147-150), 공개 저장소의 워크플로가 server-mini2에 쓸 자격 증명(배포 키·PAT·App)을 가져야 한다.

결정(2회차, U7): G1. 원하는 상태가 통째로 Git에 남고, 클러스터 구성 요소와 자격 증명이 늘지 않으며, 게시 잡의 digest를 그대로 기록해 순서가 분명하다. Argo CD 권장 사항이 걱정하는 루프는 `GITHUB_TOKEN` 성질 때문에 생기지 않는다.

### 6.4 Argo CD 객체와 권한 경계

- AppProject 문서: 프로젝트는 "restrict what may be deployed (trusted Git source repositories)"와 "restrict where apps may be deployed to"를 맡는다. 네임스페이스 범위 리소스는 "restricted via a deny list", 클러스터 범위 리소스는 "restricted via allow list"다. 그래서 `clusterResourceWhitelist`를 비우면 클러스터 범위 리소스가 허용되지 않는다고 본다(문서 문장에서의 추론, run 단계에서 확인).
- `namespaceResourceWhitelist`를 두면 "the whitelist also controls which child resources appear in the Application resource tree in the UI"다. 허용 목록에 없는 ReplicaSet·Pod는 화면 트리에서 빠진다. 동기화 권한에는 영향이 없다.
- 2회차 결정(U12): 허용 목록에 ReplicaSet·Pod를 넣지 않는다. 화면 트리에서 자식 리소스가 빠지는 것을 받아들인다.
- review-1 반영 때 같은 문서를 다시 읽었다(2026-12-04). 문서는 클러스터 범위 리소스를 "restricted via allow list"로 묶는다고 하고, "It is also possible to deny specific names of cluster-scoped resources"라며 `clusterResourceBlacklist`를 보인다. 빈 `clusterResourceWhitelist`의 뜻은 적지 않는다. `group: '*'`, `kind: '*'`는 기본 프로젝트의 허용 목록 예에만 나온다.
- 그래서 빈 허용 목록에 더해 `group: '*'`, `kind: '*'` 거부 목록을 둔다(design.md DR-11). 거부 목록에서 `*`가 모든 그룹·종류에 맞는다는 것은 허용 목록 예에서 미룬 것이므로 두 장치 모두 추론이다. 남는 위험은 spec.md RR11로 받아들였다(A6은 더 확인하지 않는다).
- 이 Application은 `CreateNamespace=true` 같은 동기화 옵션을 쓰지 않고(design.md §3.4), 네임스페이스는 이미 있으며, `deploy/k3s`의 리소스는 모두 네임스페이스 범위다. 거부 목록과 부딪히는 클러스터 범위 리소스가 없다.
- `default` 프로젝트는 "permits deployments from any source repo, to any cluster, and all resource Kinds"다. 그래서 전용 프로젝트를 둔다.
- 기본 설치의 application-controller는 클러스터 전체 권한을 가진다. 앱이 할 수 있는 일은 AppProject가 묶는다.
- Application 객체를 Git으로 Argo CD가 관리하게 하려면(app-of-apps) 프로젝트가 `argocd` 네임스페이스의 `Application`을 허용해야 해 경계가 넓어진다. 그래서 AppProject와 Application은 관리자가 적용한다.

### 6.5 운영 객체 입양과 추적 방식

- Argo CD 3.0 업그레이드 안내 "Use Annotation-Based Tracking by Default": "The default behavior for tracking resources has changed to use annotation-based tracking instead of label-based tracking." 추적 안내도 `annotation`을 기본으로 적고 표지 이름은 `argocd.argoproj.io/tracking-id`다. `argocd-cm`에 값이 없으므로(조사:153) v3.6.3에서는 annotation 추적을 쓴다.
- 3.0 안내에 따르면 추적 annotation은 커밋이 들어오거나 수동 동기화할 때 붙는다. 첫 동기화가 Deployment·Service·Ingress의 metadata에 표지를 단다. Pod 템플릿은 건드리지 않으므로 표지만으로는 Pod가 다시 뜨지 않는다.
- 운영 객체는 사람이 클라이언트 쪽 apply로 만들었다(조사:51). Argo CD의 기본 적용도 클라이언트 쪽 apply로 알고 있으나 이번에 문서로 확인하지 않았다. 그렇다면 사람이 남긴 last-applied에만 있는 필드는 첫 동기화에서 지워질 수 있다. 그래서 첫 동기화 전에 매니페스트를 운영과 맞추고 diff를 본다. last-applied에도 매니페스트에도 없이 손으로 덧붙인 필드는 diff가 보여 주지 않는다고 보므로(spec.md A14 ②), `metadata.managedFields`에서 `kubectl-client-side-apply`가 아닌 관리자가 가진 필드를 렌더와 대조한다(spec.md A2, AC-DEPLOY-010).
- Secret은 Git에 넣지 않는다. 고아 리소스 안내는 "An orphaned Kubernetes resource is a top-level namespaced resource that does not belong to any Argo CD Application"이라고 정의하고, 감시 기능은 경고와 화면에서의 삭제만 제공한다. 추적 안내는 Argo CD가 추적 표지로 자기 리소스를 알아본다고 한다. 손으로 만든 `problem-notebook`·`ghcr-pull`은 어느 Application에도 속하지 않으므로 prune 대상이 아니라고 본다. 표지가 없는 리소스는 prune하지 않는다는 명시 문장은 찾지 못했으므로, 첫 동기화 뒤 두 Secret에 추적 표지가 없는지 확인한다(AC-DEPLOY-020).

### 6.6 kustomize 전환과 `deploy.sh`

- `deploy/k3s/kustomization.yaml`이 `deployment.yaml`, `service.yaml`, `ingress.yaml`, 확인 Job을 묶고 `images` 항목으로 이미지 자리(`example.invalid/problem-notebook`)를 `ghcr.io/antam2010/problem-notebook`의 태그·digest로 바꾼다. `argocd-cm`의 kustomize 빌드 옵션이 비어 있어(조사:153) 기본 빌드로 렌더된다.
- 태그와 digest를 함께 적을 때 렌더 결과가 `이름:태그@digest`인지 `이름@digest`인지는 확인하지 못했다. M1에서 `kubectl kustomize`로 확인한다.
- Argo CD 권장 사항은 원격 베이스를 HEAD가 아니라 태그나 커밋 SHA로 고정하라고 한다("A better version would be to use a Git tag or commit SHA"). 이 SPEC은 원격 리소스를 아예 쓰지 않는다.
- `deploy.sh`는 2회차에서 은퇴(삭제)로 정했다(U9). 자동 동기화와 selfHeal이 켜지면 손 적용은 곧 되돌려지고, 렌더·적용·롤아웃 확인은 kustomize와 Argo CD가 맡으며, `:latest` 거부는 CI 검사로 옮긴다. 비상 절차는 README에 kubectl 명령으로 적는다.

### 6.7 동기화 뒤 확인

- 훅 안내: PostSync는 "Executes after all Sync hooks completed and were successful, a successful application, and all resources in a Healthy state". Sync·PostSync 훅이 실패하면 "the whole sync process will be marked as failed". 삭제 정책을 정하지 않으면 BeforeHookCreation이다.
- 자동 동기화 안내: 자동 동기화는 같은 커밋과 매개변수로 실패한 동기화를 "will not reattempt"한다. 실패를 다시 시도하려면 retry 정책이나 새 커밋, 수동 동기화가 필요하다. retry와 이 규칙의 관계, 그리고 `retryCount`가 다시 시도를 세는 방식은 문서가 설명하지 않는다. 그래서 늘 실패하는 커밋에서 `retryCount`가 3에 이른 뒤 `Failed`로 끝나고 같은 커밋으로 새 자동 동기화가 시작되지 않는다는 것을 전제 A13으로 두고 M4 4-7에서 확인한다.
- 확인 Job은 앱 이미지(Node 포함)를 그대로 써 서드파티 이미지가 필요 없다. 비밀값과 서비스 계정 토큰이 필요 없고, PSA `restricted`를 지킬 수 있다. 다만 이미지가 비공개라 `imagePullSecrets: ghcr-pull`이 필요하다.
- 확인 Job의 Pod 라벨이 Service 선택자(`app.kubernetes.io/name: problem-notebook`, `deploy/k3s/service.yaml:9-10`)와 같으면 그 Pod가 Service의 엔드포인트에 들어가 트래픽 일부를 받을 수 있다. 그래서 다른 라벨을 쓴다.
- 공개 주소 확인은 Pod에서 인터넷으로 나가는 경로가 있어야 한다. 확인하지 못했다.
- 이미지를 digest로 고정하면 Synced·Healthy일 때 실행 중 Pod는 그 digest를 쓴다.
- 2회차 결정(U10): PostSync 확인 Job을 상시로 두고, 첫 배포에는 오케스트레이터가 ssh로 한 번 더 확인한다.
- 훅과 동기화 상태(spec.md A10, 확인하지 않음): 훅 주석이 붙은 리소스는 Application의 동기화 상태를 갖지도 바꾸지도 않는다고 본다. 그렇다면 확인 Job만 바꾼 커밋은 앱을 `OutOfSync`로 만들지 않아 자동 동기화가 돌지 않는다. 그래서 4-7 연습의 커밋 X·Y는 Deployment 객체 자체의 `metadata.annotations`(Pod 템플릿이 아님)도 함께 바꿔, 앱이 `OutOfSync`가 되고 자동 동기화가 retry 정책으로 돌게 한다. A10이 틀려도 연습은 그대로 돈다. M4 4-3에서 `.status.resources`의 확인 Job을 기록해 A10을 확인한다.
- 수동 동기화와 retry: 4-7 연습은 자동 동기화의 다시 시도를 보려는 것이다. `spec.syncPolicy.retry`가 사람이 시작한 동기화에도 쓰이는지는 확인하지 않았으므로, 자동 operation이 시작되지 않으면 수동 동기화로 대신하지 않고 미확인으로 남긴다(AC-DEPLOY-013).
- Deployment의 `metadata.generation`: 메타데이터 주석만 바꿔도 오를 수 있다고 보지만 확인하지 않았다. 그래서 "워크로드가 그대로"는 generation이 아니라 Pod uid, `deployment.kubernetes.io/revision` 주석, `readyReplicas`로 판단한다.
- 확인 Job의 기한(D33): Kubernetes Job 안내는 "The `activeDeadlineSeconds` applies to the duration of the job, no matter how many Pods are created."와 "Once a Job reaches `activeDeadlineSeconds`, all of its running Pods are terminated and the Job status will become `type: Failed` with `reason: DeadlineExceeded`."라고 한다(§10, 2026-12-05). 그래서 180초에는 Pod를 만들고 띄우는 시간도 들어가고, 기한에 걸리면 확인 코드가 실패 줄을 남기기 전에 Pod가 끝날 수 있다(문장에서의 추론). 그래서 확인 코드는 시도마다 5초 제한 시간과 3초 간격으로 최악 135초 안에 끝나게 했다(design.md §3.5).

### 6.8 보이기와 알림

- Argo CD 화면은 NodePort(조사:151)라 LAN에서 열리고, 밖에서는 ssh 터널로 본다. 터널은 클러스터 노드 주소의 HTTP NodePort를 목적지로 둔다. HTTPS NodePort는 연결이 끊겼고, 접속 지점의 `localhost`를 목적지로 두면 `Connection refused`가 났다(M4 4-2 US-3, progress.md, plan.md §B.6). 관리자 비밀번호는 사용자만 다루고 오케스트레이터는 읽지도 출력하지도 않는다.
- 배포 결과를 GitHub 커밋 상태로 보내려면 argocd-notifications에 GitHub App이나 PAT가 필요하다. PAT 없음 방침과 부딪히므로 범위 밖에 둔다.
- Argo CD는 Git을 "every three minutes" 확인한다(웹훅 안내). 웹훅으로 줄이려면 Argo CD를 GitHub에 열어야 해 범위 밖에 둔다.

### 6.9 스위치

- 저장소 변수 `CD_ENABLED`는 자동 실행의 이미지 갱신 잡을 켜고 끈다. github.com에서 바꿀 수 있고 클러스터 접근이 필요 없다. 끄면 새 이미지는 반영되지 않지만, `main`의 다른 매니페스트 변경은 Argo CD가 계속 동기화한다.
- Application의 자동 동기화를 끄면 Argo CD가 클러스터를 바꾸지 않는다. selfHeal도 멈추므로 비상 때 손 조치가 되돌려지지 않는다. 관리자 kubectl로 바꾼다.
- 2회차 결정(U11): `CD_ENABLED`는 병합 전에 켠다. 첫 배포의 실제 문은 자동 동기화가 꺼진 Application이다.

### 6.10 되돌리기

- 갱신 커밋 `git revert`: 이미지 항목만 바꾼 커밋이라 게시·갱신이 건너뛰고, Argo CD가 이전 이미지로 동기화한다. PR 병합 커밋으로 들어와도 첫 부모와의 차이로 판정하므로 같다(§2.4).
- CD 수동 실행(`commit=<이전 코드 커밋>`): 봇이 그 커밋의 이미지로 고정하는 커밋을 만든다. `GITHUB_TOKEN` push라 CI가 돌지 않는다. 시작하기 전에 K1을 끄고 끝나지 않은 CD 실행이 없음을 확인한다(§6.11, design.md §5.2). 이미지 항목만 바꾼 커밋을 대상으로 주면 거절한다.
- 문제 코드의 병합 커밋 revert: 정상 흐름으로 새 이미지가 나간다. 근본 수정 경로다.
- 비상: 자동 동기화를 끄고 관리자가 `kubectl rollout undo`. 자동 동기화 안내에 따르면 "Rollback cannot be performed against an application with automated sync enabled."
- DB는 되돌리지 않는다. 마이그레이션은 더하기만 한다는 권장안(`tech.md:304-307`)에 기댄다.
- 되돌리기는 늘 `main`의 매니페스트에 옛 이미지를 붙인다. 옛 매니페스트로 `ghcr-pull`이 빠지는 일은 없지만, 새 매니페스트가 새 코드에 기대는 변경이면 옛 이미지가 뜨지 않을 수 있다(드묾). 그때는 비상 경로를 쓴다.

### 6.11 동시성과 순서

- 갱신 잡 동시성(review-1 반영 때 문서로 확인, 인용은 오케스트레이터가 2026-12-04에 같은 안내 페이지에서 받은 문장으로 맞췄다): GitHub 안내에 따르면 한 그룹에서 도는 것은 하나뿐이다("there can be at most one running job or workflow in a concurrency group at any time"). 기본값(`single`)에서는 "any existing `pending` job or workflow run in the same group is canceled and replaced"다. 선택 속성 `queue`를 `max`로 두면 "Up to 100 jobs or workflow runs can be `pending` in the concurrency group."이라 대기를 밀어내지 않고, "When the queue is full, any additional jobs or workflow runs are canceled."다. 순서에 대해서는 "Since the actual start time of a job or run may vary, ordering is not guaranteed."라고 하고, "The combination of `queue: max` and `cancel-in-progress: true` is not allowed."다.
- 잡 수준: 오케스트레이터에 따르면 workflow-syntax 문서의 `jobs.<job_id>.concurrency` 절은 `queue` 값을 되풀이할 뿐 잡 수준에서 `queue`를 쓰는 예시는 없다. 이 SPEC은 `queue`를 `bump` 잡의 잡 수준 동시성에 두므로, 받아들여지는지는 실행해서 확인한다(spec.md A12, M4 4-1).
- 이전 판은 "밀려난 커밋은 더 새 커밋에 포함되므로 손해가 없다"고 적었는데, 틀렸다. 대기 순서는 병합 순서가 아니라 CI가 끝난 순서다. 늦게 끝난 옛 커밋의 실행이 새 커밋의 갱신 대기를 밀어낼 수 있고, 그 옛 커밋은 순서 보호로 건너뛰므로 새 커밋의 배포가 빠진다. 그래서 갱신 잡 그룹에 `queue: max`를 둔다(design.md DR-12, spec.md A12). 대기한 실행의 시작 순서가 보장되지 않아도 순서 보호(D6)가 옛 커밋을 건너뛴다. 설계는 시작 순서를 약속하지 않는다(design.md §4).
- 되돌리기(R1·R2)와 자동 갱신: R2 고정은 갱신 잡과 같은 그룹이고 수동 실행은 순서 보호를 받지 않는다. R1 revert는 이미지 항목을 옛 커밋으로 돌리므로 그보다 새 커밋의 자동 갱신이 순서 보호를 통과한다. 어느 쪽이든 되돌린 뒤에 앞선 병합의 자동 갱신이 돌면 되돌림을 덮는다. 그래서 두 경로 모두 K1을 먼저 끄고, 끝나지 않은 CD 실행이 없을 때 시작한다(design.md §5.2).
- 마이그레이션은 advisory lock으로 하나씩 돈다. 마이그레이션이 트랜잭션 하나로 묶이는지는 확인하지 않았다.
- 이력 깊이와 조상 판정(D32): `actions/checkout`의 `fetch-depth`는 기본값이 1이고, 설명은 "Number of commits to fetch. 0 indicates all history for all branches and tags."다(`action.yml`, §10, 2026-12-05). git 안내는 `merge-base --is-ancestor`를 "Check if the first <commit> is an ancestor of the second <commit>, and exit with status 0 if true, or with status 1 if not. Errors are signaled by a non-zero status that is not 1."이라고 한다. 그래서 기본값으로 받은 얕은 이력에서는 기록된 커밋이나 첫 부모가 없어 판정이 오류로 끝날 수 있다. `if git merge-base --is-ancestor …`처럼 쓰면 그 오류를 조상 아님으로 읽어, CI 완료 순서가 뒤집혔을 때 옛 이미지가 새 기록을 덮는다. 그래서 `decide`·`bump`는 `fetch-depth: 0`으로 받고, 조상 판정은 종료 코드 0·1만 판정으로 읽으며, 그 밖은 실패로 처리한다(design.md §3.7·§3.8 "git 오류").

### 6.12 빌드 전 존재 확인과 인증 (review-1 반영)

- 풀어야 할 것: 패키지가 비공개라 익명 질의는 거절될 것으로 본다(재지 않음). 그래서 빌드 전 존재 확인도 인증해야 하지만, 빌드가 도는 동안에는 러너에 레지스트리 자격 증명이 없어야 한다(REQ-DEPLOY-015). 그리고 오류를 "없음"이나 "있음"으로 읽으면 안 된다(REQ-DEPLOY-003).
- Packages REST API: 문서는 "To use the REST API to manage GitHub Packages, you must authenticate using a personal access token (classic)."라고 한다. PAT를 쓰지 않는다는 U4와 부딪혀 쓰지 않는다.
- 컨테이너 레지스트리 안내: 워크플로에서는 "`GITHUB_TOKEN` to publish packages associated with the workflow repository"를 쓸 수 있고, "`GITHUB_TOKEN` can be used if the repository is granted read access to the package"라고 한다. US-1(패키지에 이 저장소의 Actions 쓰기 권한)이 그 조건이다. 같은 안내는 저장소와 연결되지 않은 기존 패키지에는 `GITHUB_TOKEN`으로 올릴 수 없다고 한다(§2.5와 같은 사실).
- 레지스트리 v2 질의: OCI 배포 명세는 "A HEAD request to an existing blob or manifest URL MUST return `200 OK`"와 "If the blob or manifest is not found in the repository, the response code MUST be `404 Not Found`"를 정한다. 성공 응답에는 `Docker-Content-Digest` 헤더가 있어야 한다고 하지만, 이 설계는 digest를 로그인 뒤 `docker buildx imagetools inspect`로 읽으므로 그 헤더에 기대지 않는다.
- 토큰 흐름: CNCF Distribution의 토큰 인증 명세에 따르면 레지스트리는 401과 `WWW-Authenticate`(realm·service·scope)로 토큰 발급 주소를 알려 주고, 클라이언트는 그 주소에 GET으로 토큰을 받아(Basic 인증 가능) `token` 필드의 bearer 토큰을 다음 요청의 `Authorization`에 쓴다. `expires_in`을 생략하면 60초다.
- dongle 방식: 임시 설정 폴더로 로그인한 뒤 `docker buildx imagetools inspect --raw`의 첫 줄이 `ERROR: <참조>: not found`일 때만 없음으로 본다(`dongle-tag-check.sh:119-138`). 원칙은 같지만 자격 증명이 잠시 디스크에 쓰이고, 도구 출력 문구에 기댄다.
- 채택(design.md DR-10): 빌드 앞 단계에서 `GITHUB_TOKEN`으로 bearer 토큰을 받아 그 단계의 셸 변수에만 두고, 매니페스트를 `HEAD`로 묻는다. 200은 있음, 404는 없음, 그 밖은 모두 실패다.
- checkout 자격 증명: `actions/checkout`의 `persist-credentials`는 기본값이 `true`이고, v6 안내는 "`persist-credentials` now stores credentials in a separate file under `$RUNNER_TEMP` instead of directly in `.git/config`"라고 한다. 이 저장소의 `ci.yml`은 `actions/checkout@v7`을 쓴다(`ci.yml:53`, `:88`). 그대로 두면 빌드 중에 토큰이 디스크에 남으므로 게시 잡은 `persist-credentials: false`로 둔다.
- 확인하지 못한 것(spec.md A11): GHCR의 토큰 발급 주소가 `https://ghcr.io/token`인지, 그 주소가 `GITHUB_TOKEN`을 Basic 인증으로 받는지, 비공개 패키지에서 없는 태그에 404를 돌려주는지. 이번에는 레지스트리에 요청하지 않았다. 틀리면 존재 확인이 실패하므로 게시가 멈출 뿐 운영은 그대로다. 레지스트리에 처음 닿는 M4 4-1에서 확인한다.

## §7 매니페스트 위치 (1회차에서 결정)

사용자는 A를 골랐다. 매니페스트는 이 저장소 `deploy/k3s/`에 두고 Argo CD가 이 공개 저장소를 HTTPS로 읽는다. 처음 판의 비교에서 A는 자격 증명이 가장 적고 운영과 가장 가까웠다. `tech.md:154`의 결정(server-mini2 kustomize와 자체 실행기)은 이 결정과 U6로 대체된다.

## §8 운영 상태와 어긋나는 문서 (sync 단계 대상)

| 위치 | 지금 문서 | 바뀔 내용 | 근거 |
|---|---|---|---|
| `tech.md:62`, `:63` | 로컬·운영 인증이 HTTP Basic | 이메일·비밀번호 로그인(커밋 `a8be9ef`, 2026-12-01) | 조사:127 |
| `tech.md:154-157` | §3.9: 매니페스트는 server-mini2 kustomize, self-hosted runner 배포, `v*` 태그 Release, server-mini2 확보 뒤 시작 | GitOps: Argo CD가 이 저장소 `deploy/k3s`를 끌어온다. 게시는 GitHub 호스티드 워크플로, 이미지 반영은 `main` 갱신 커밋(G1) | U3, U6, U7 |
| `tech.md:178-179` | `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD` 행 | 코드가 더는 읽지 않는다 | §3 |
| `tech.md:218` | §5 보안 기준의 인증 행: 지금 상태가 단일 계정 HTTP Basic | 이메일·비밀번호 로그인과 세션 | §3 |
| `tech.md:208-210` | 마이그레이션 방식은 운영 배포 SPEC에서 정한다 | init 컨테이너 유지 | plan.md D12 |
| `tech.md:229` | 배포 워크플로 권한은 로드맵 6에서 정한다 | `cd.yml`의 잡별 권한 | — |
| `tech.md:255-257` | 릴리스·배포 워크플로가 없고, README 줄 번호가 `108-113`, `115-131` | CD 워크플로와 Argo CD, 수동 배포 이력, README의 해당 절은 지금 `149-176`행 | 조사:126 |
| `tech.md:265-266` | Release는 `v*` 태그, Deploy는 server-mini2 오버레이와 self-hosted runner | 병합 뒤 게시, 원하는 이미지 갱신, Argo CD 동기화 | U2, U6 |
| `product.md:99` | 로드맵 6의 범위와 순서 | CD 부분이 먼저 끝난다. 워커, 백업, 로그 수집 등은 남는다 | — |
| `product.md:141` (OI-02) | LiteLLM이 있는지 모른다 | 클러스터에 `ai/ai-gateway`로 있다. 모델과 제공자는 미결 | 조사:38 |
| `product.md:143` (OI-04) | 서브도메인 미정 | `notebook.daeho.shop` 사용 중 | 조사:69 |
| `product.md:144` (OI-05) | server-mini2를 이 PC로 받아야 한다 | 이 SPEC의 선행 조건이 아니게 되었다. gh로 접근 가능 | 조사:129, U3 |
| `structure.md:225-229`, `:235`, `:238`, `:239` | `deploy/k3s` 구성, 매니페스트를 server-mini2로 옮긴다, self-hosted runner 배포, server-mini2 구조 미확인 | kustomize와 `deploy/argocd`·`deploy/ci`, 매니페스트는 이 저장소, Argo CD 배포 | U3, U6 |
| `problem-notebook-spec.md:72`, `:75` | 운영 DB 위치·레지스트리·접근 경로 미정, Node 런타임은 HTTP Basic | 결정된 내용과 이메일·비밀번호 로그인 | 조사:131 |
| `README.md:145-186` | 손으로 빌드·푸시·`deploy.sh` 배포 | GitOps 흐름, 관리자 초기 설정, 스위치, 되돌리기, 비상 절차 | — |

이 표는 REQ-DEPLOY-021의 대상 절에 든 줄이다. 대상 절 밖에도 HTTP Basic 설명이 남아 있지만(`product.md:36`, `:65`, `structure.md:108`, `:247`, `tech.md:121`, `:331`, 2026-12-05 기준) 배포와 무관한 절이라 이 SPEC은 고치지 않는다(spec.md §7). 대상 절의 옛 표현을 하나씩 세는 명령과 그 기준값은 AC-DEPLOY-025에 있다.

## §9 공백과 미검증 항목

| 항목 | 상태 | 확인 시점 |
|---|---|---|
| 관리자 kubectl의 쓰기 권한(조사는 읽기만 함) | 확인하지 못했다 | M1 AS-0 |
| 운영 Deployment의 last-applied에 `imagePullSecrets`가 있는가, 배포 전략, `revisionHistoryLimit` | 확인하지 못했다(조사:165) | M1 AS-1 |
| 운영 이미지 `f3caf2b`의 digest | 확인하지 못했다 | M1 AS-1 |
| kustomize의 태그+digest 렌더 형식 | 확인하지 못했다 | M1 |
| Argo CD의 기본 적용 방식(클라이언트 쪽 apply) | 이번에 문서로 확인하지 않았다 | M4의 diff로 영향 확인 |
| 빈 `clusterResourceWhitelist`의 의미, `namespaceResourceWhitelist`의 정확한 동작 | 문서가 적지 않는다(review-1 때 다시 확인). `*`/`*` 거부 목록을 더해 이 해석 하나에 기대지 않는다 | 확인하지 않음, spec.md RR11 |
| 훅 리소스가 Application의 동기화 상태를 갖는가 | 확인하지 않았다(spec.md A10) | M4 4-3 |
| GHCR 토큰 발급 주소와 매니페스트 `HEAD` 응답(200·404) | 확인하지 않았다(spec.md A11). 레지스트리에 요청하지 않았다 | M4 4-1·4-6 |
| `kubectl diff`가 보이는 기록용 필드 | `metadata.generation`과 last-applied 주석은 흔히 보인다고 보며 재지 않았다(AC-DEPLOY-010의 목록) | M1 AS-2 |
| `kubectl diff`의 종료 코드(0·1·1보다 큼), 매니페스트·last-applied 밖 필드를 보이지 않는 동작, `--show-managed-fields`로만 보이는 `managedFields` | 실행하지 않았다(spec.md A14) | M1 AS-1·AS-2 |
| 운영 객체에 `kubectl-client-side-apply`가 아닌 관리자가 가진 필드가 있는가 | 확인하지 못했다(spec.md A2) | M1 AS-1, M4 4-3 |
| Deployment 메타데이터 주석 변경이 `metadata.generation`을 올리는가 | 확인하지 않았다. 판정에 쓰지 않는다 | 참고 |
| `spec.syncPolicy.retry`가 사람이 시작한 동기화에도 쓰이는가 | 확인하지 않았다. 4-7 연습은 자동 동기화로만 한다 | 참고 |
| 표지 없는 리소스는 prune하지 않는다는 명시 문장 | 찾지 못했다(두 문서에서 추론) | M4 뒤 Secret 표지 확인(AC-DEPLOY-020) |
| 기본 설치 application-controller의 ClusterRole | 이 설치에서는 보지 않았다 | 참고 |
| `argocd` CLI가 mini-server-01에 있는가, kubectl로 수동 동기화를 거는 방법 | 확인하지 못했다 | M4 |
| Pod에서 인터넷으로 나가는 경로(공개 주소 확인용) | 확인하지 못했다 | M4 |
| `argocd-server`의 NodePort가 인터넷에서 닿는가 | 확인하지 못했다 | 범위 밖, 사용자 확인 |
| `argocd` 네임스페이스에 이 저장소 HTTPS 주소와 겹치는 자격 증명 템플릿이 있는가 | 확인하지 못했다. 비밀값을 읽지 않는 확인 방법은 spec.md A4 | M4 4-2 |
| 상태 검사 필수 보호가 봇의 직접 push를 어떻게 다루는가 | 확인하지 못했다 | 브랜치 보호를 켤 때 |
| GitHub 동시성 그룹의 대기 교체 동작 | 문서로 확인했다(§6.11). 잡 수준 `queue` 예시는 문서에 없고, `queue: max`가 이 저장소에서 받아들여지는지는 실행해 보지 않았다(spec.md A12) | M4 4-1 |
| GitHub 호스티드 러너에 kubectl·kustomize·yq·shellcheck·node가 있는가 | 확인하지 못했다(spec.md A9) | M3 PR의 `deploy-check` 첫 단계 |
| retry 정책과 "실패한 커밋은 다시 시도하지 않음" 규칙의 관계, `retryCount`가 세는 방식 | 문서가 설명하지 않는다(spec.md A13) | M4 4-7 연습에서 관찰 |
| gh 인증으로 패키지 태그 목록을 읽을 수 있는가(`read:packages` 범위) | 확인하지 않았다. 읽지 못하면 AC-DEPLOY-002의 해당 항목은 미확인이다 | M4 4-5 |
| Image Updater와 Argo CD v3.6.3의 호환, `newest-build`의 태그별 조회 비용 | 확인하지 못했다 | G1을 골라 더 확인하지 않는다(미확인으로 남김) |
| `ghcr-pull` 자격 증명의 종류·범위·만료 | 확인하지 못했다(값은 읽지 않는다) | 사용자 확인 |
| drizzle 마이그레이션이 트랜잭션 하나로 묶이는가 | 확인하지 않았다 | run 단계 참고 |
| GHCR 비공개 이미지 저장 비용 | 확인하지 못했다 | 범위 밖 |
| `decide`·게시 잡·`bump`의 checkout이 실제로 대상 커밋과 전체 이력을 받는가, 확인 코드가 응답 없는 대상에서도 기한 전에 실패 줄을 남기는가 | 문서로 확인했다(§6.1·§6.2·§6.7·§6.11). 워크플로와 확인 Job이 아직 없어 실행하지 않았다 | M3의 `wf-source`(정적)와 AC-DEPLOY-005·023 시험, M4 4-1 |

## §10 출처

WebFetch로 받은 주소다. 받은 날은 2026-12-04이고, 마지막 두 묶음(교차 확인 3회차 반영, run 진입 계획 감사 반영)은 2026-12-05다. 인용은 요약 도구를 거쳤으므로 원문 대조는 주소에서 한다. 마지막 묶음은 원문도 `curl` GET으로 받아, 인용한 문장이 원문에 글자 그대로 있는지 대조했다(HTML 태그와 연속 공백은 정리한 뒤 비교).

계획 초안 때:
- Security hardening for GitHub Actions — https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- Managing GitHub Actions settings for a repository — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- Events that trigger workflows — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Configuring a package's access control and visibility — https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility
- Setting repository visibility — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
- About billing for GitHub Actions — https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions
- About protected branches(우회 목록은 조직 저장소에서만) — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches

1회차 때:
- Triggering a workflow(`GITHUB_TOKEN` 이벤트) — https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- Argo CD Best Practices — https://argo-cd.readthedocs.io/en/stable/user-guide/best_practices/
- Argo CD Resource Tracking — https://argo-cd.readthedocs.io/en/stable/user-guide/resource_tracking/
- Argo CD Upgrading 2.14 → 3.0 — https://argo-cd.readthedocs.io/en/stable/operator-manual/upgrading/2.14-3.0/
- Argo CD Automated Sync Policy — https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/
- Argo CD Projects — https://argo-cd.readthedocs.io/en/stable/user-guide/projects/
- Argo CD Orphaned Resources — https://argo-cd.readthedocs.io/en/stable/user-guide/orphaned-resources/
- Argo CD Sync Phases and Waves(훅) — https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/ (예전 `resource_hooks/` 주소는 이쪽으로 옮겨졌다고 안내한다)
- Argo CD Webhook Configuration(3분 확인) — https://argo-cd.readthedocs.io/en/stable/operator-manual/webhook/
- Argo CD Image Updater — https://argocd-image-updater.readthedocs.io/en/stable/
- Image Updater Update methods — https://argocd-image-updater.readthedocs.io/en/stable/basics/update-methods/
- Image Updater Authentication — https://argocd-image-updater.readthedocs.io/en/stable/basics/authentication/

2회차에는 새로 받은 문서가 없다.

계획 감사 1회차 반영 때(review-1, 2026-12-04):
- REST API endpoints for packages(classic PAT만 받는다) — https://docs.github.com/en/rest/packages/packages
- Working with the Container registry(`GITHUB_TOKEN`으로 인증) — https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
- OCI Distribution Specification(매니페스트 `HEAD`의 200·404) — https://github.com/opencontainers/distribution-spec/blob/main/spec.md
- Token Authentication Specification(CNCF Distribution, 토큰 흐름) — https://distribution.github.io/distribution/spec/auth/token/
- Control the concurrency of workflows and jobs(대기 교체, `queue`) — https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
- actions/checkout README(`persist-credentials`) — https://github.com/actions/checkout
- Argo CD Projects(다시 읽음, `clusterResourceBlacklist`) — https://argo-cd.readthedocs.io/en/stable/user-guide/projects/

보조 검토 반영 때(2026-12-05): 새로 받은 문서가 없다. §6.11의 동시성 인용은 오케스트레이터가 2026-12-04에 위 "Control the concurrency of workflows and jobs" 페이지에서 받은 문장이다. workflow-syntax 문서의 `jobs.<job_id>.concurrency` 절에 관한 사실도 오케스트레이터 확인이고, 그 주소는 여기에 적지 않았다.

교차 확인 3회차 반영 때(D29·D27, 2026-12-05):
- Events that trigger workflows(다시 읽음, `workflow_run` 행의 `GITHUB_REF`는 Default branch) — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Contexts reference(`needs` 문맥은 직접 의존한 잡의 출력만 담는다) — https://docs.github.com/en/actions/reference/workflows-and-actions/contexts

run 진입 계획 감사 반영 때(D31~D33, 2026-12-05). 요청에는 SPEC 내용을 넣지 않았다. GitHub 문서 네 개(이벤트, 문맥, 웹훅, REST)는 `https://docs.github.com/api/article/body?pathname=<경로>`로 본문을, 나머지는 페이지나 파일 원문을 받아 대조했다:
- actions/checkout `action.yml`(`ref`의 기본값, `path`, `fetch-depth`의 기본값 1과 0의 뜻) — https://raw.githubusercontent.com/actions/checkout/main/action.yml
- Events that trigger workflows(다시 읽음, `workflow_run`·`workflow_dispatch` 행의 `GITHUB_SHA`, `inputs` 문맥) — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Contexts reference(다시 읽음, `github.sha`·`github.event`) — https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
- Webhook events and payloads(`workflow_run` 완료 페이로드의 매개변수) — https://docs.github.com/en/webhooks/webhook-events-and-payloads
- REST API endpoints for workflow runs(워크플로 실행 객체의 필드) — https://docs.github.com/en/rest/actions/workflow-runs
- GitHub REST API 설명 파일(`workflow-run` 스키마의 `head_sha` 설명, 웹훅 스키마 `webhook-workflow-run-completed`) — https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json
- git-merge-base(`--is-ancestor`의 종료 코드) — https://git-scm.com/docs/git-merge-base
- Docker Build context(빌드 컨텍스트, `.dockerignore`의 위치) — https://docs.docker.com/build/concepts/context/
- docker buildx build(`--file`을 주지 않을 때의 Dockerfile) — https://docs.docker.com/reference/cli/docker/buildx/build/
- Kubernetes Jobs(`activeDeadlineSeconds`) — https://kubernetes.io/docs/concepts/workloads/controllers/job/
