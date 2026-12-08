# SPEC-DEPLOY-001 인터뷰 기록

> - 작성: manager-spec, 2026-12-04. 같은 날 계획 검토 1회차(주석 1/6)와 2회차 결정을 반영해 고쳤다.
> - Phase 3 인터뷰 루프는 돌리지 않았다. 요청에 기술 키워드가 다섯 개 이상(CD, CI, GHCR, k3s Deployment, self-hosted runner, mini-server-01) 있어 명확도 점수가 인터뷰 기준을 넘었기 때문이다.
> - 아래 결정은 모두 오케스트레이터가 AskUserQuestion 라운드에서 받은 답이다. 질문 원문은 이 문서 작성자에게 전달되지 않았다. 그래서 질문은 요지로 적고, 답은 전달받은 내용 그대로 옮긴다.
> - 결정의 근거가 된 운영 사실은 `.moai/state/verify/4a2b11f7/cd-discovery.md`(git 제외, 이 PC에만 있음)에 있다.

## 요청

PR이 `main`에 병합되고 CI가 통과하면 이미지를 빌드해 GHCR에 올리고 k3s Deployment `problem-notebook`을 새 이미지로 바꾼다. CD의 첫 배포는 최신 `main`을 배포한다. 운영은 지금 `f3caf2b`이고 `main`보다 18커밋 뒤처져 있다. 처음 요청은 mini-server-01의 자체 실행기가 배포하는 방식이었으나, 1회차 검토에서 Argo CD GitOps로 바뀌었다(U6).

## 처음 결정 (2026-12-04, 계획 작성 전)

| # | 질문 요지 | 답 | 지금 상태 |
|---|---|---|---|
| U1 | CD를 만들기 전에 운영을 손으로 최신으로 맞출지 | CD를 먼저 만든다. 그 전에 손으로 다시 배포하지 않는다. CD의 첫 배포가 최신 `main`을 배포한다 | 유지. GitOps에서는 첫 Argo CD 동기화가 최신 `main`을 배포한다 |
| U2 | 운영 배포를 무엇으로 시작할지 | `main`에 병합될 때마다, CI가 통과한 뒤 배포한다. 태그로 시작하지 않는다 | 유지. GitOps로는 "게시 → 원하는 이미지 갱신 → Argo CD 자동 동기화"다. `tech.md:265`의 `v*` 태그 권장안을 바꾸는 결정이다 |
| U3 | 매니페스트를 어디에 둘지 | 처음에는 정하지 않고 비교를 요청했다 | 1회차에서 A로 정했다 |
| U4 | GHCR에 올릴 자격 증명 | 패키지 `problem-notebook`과 이 저장소를 잇는다. 사용자가 github.com의 패키지 설정에서 이 저장소에 Actions 쓰기 권한을 한 번 준다. 게시 잡에서만 `GITHUB_TOKEN`(`packages: write`)을 쓴다. PAT는 쓰지 않는다 | 유지 |
| U5 | 실행기를 어느 계정으로 돌릴지 | mini-server-01의 기존 `gh-runner`(dongle 실행기와 공유)로 실행기를 하나 더 설치하고, sudo가 필요한 설치는 사용자가 직접 한다 | 대체됨. 1회차에서 사용자는 먼저 전용 계정을 골랐고, 같은 라운드에서 GitOps(U6)를 골라 실행기 자체가 없어졌다 |

## 계획 초안 뒤 확인된 사실 (2026-12-04)

- `antam2010/problem-notebook`은 공개 저장소다. `main`에는 보호 규칙이 없고, 워크플로 기본 토큰 권한은 `read`다.
- GitHub 문서는 공개 저장소에서 자체 실행기를 거의 쓰지 말라고 한다. 누구나 pull request를 열어 실행기 환경을 침해할 수 있기 때문이다(research.md §4.1).
- dongle은 자기 실행기를 호스트 root에 준하는 권한으로 기록했고, U5는 그 계정을 공유했다.

이 사실을 근거로 1회차 검토에서 공개 범위와 실행기 계정을 다시 물었다.

## 계획 검토 1회차 결정 (2026-12-04)

| # | 질문 요지 | 답 | 영향 |
|---|---|---|---|
| U6 | 공개 저장소에서 자체 실행기를 어떻게 할지 | 사용자는 "정석" 방식을 원했고, 미니 서버에 필요한 것을 설치해도 된다고 했다. 설명을 들은 뒤 이미 설치된 Argo CD로 끌어오는(pull) GitOps 배포를 골랐다. 저장소는 공개로 둔다. 자체 실행기는 두지 않는다 | 실행기, 실행기용 kubeconfig와 Role, sudo 단계, 실행기 사전 점검, 계약 표지를 계획에서 걷어냈다 |
| U3 | 매니페스트 위치 | A. 이 저장소 `deploy/k3s/`에 둔다. Argo CD는 이 공개 저장소를 HTTPS로 자격 증명 없이 읽는다 | `tech.md` §3.9의 결정(server-mini2 kustomize와 자체 실행기)을 대체한다 |
| U5 | 실행기 계정(다시 물음) | 처음에는 전용 계정을 골랐다. 이어서 U6를 골라 질문 자체가 의미를 잃었다 | 대체됨 |
| D13 | 첫 배포 방식 | 감독 2단계를 GitOps에 맞춘다. (1) Application은 자동 동기화를 끈 채 시작한다. (2) 첫 게시가 최신 `main` 이미지를 만들고 그 태그나 digest를 기록한다. (3) 수동 동기화로 최신 `main`을 배포한다. (4) 확인한 뒤 자동 동기화를 켠다 | plan.md D13, M4 |
| U2·U4 | 유지 확인 | 병합마다 CI가 통과하면 자동으로 운영까지 간다. 게시 잡은 패키지·저장소 연결과 `GITHUB_TOKEN`(`packages: write`)을 쓰고 PAT는 쓰지 않는다 | plan.md D1, D2 |

## 1회차 뒤 확인된 Argo CD 사실 (조사:144-154)

- Argo CD v3.6.3, 구성 요소 일곱 개가 모두 돌고 있다.
- `card`가 Sync `Unknown`인 것은 저장소 자격 증명 `repo-server-mini2`가 server-mini2에 SSH 인증을 못 하기 때문이다. Argo CD 자체는 정상이다.
- `argocd-server`는 NodePort(HTTP·HTTPS에 노드 포트 하나씩, 번호는 적지 않음)이고 `argocd` 네임스페이스에 Ingress가 없다.
- AppProject는 `default`만 있다.
- `argocd-cm`의 `resourceTrackingMethod`와 kustomize 빌드 옵션이 비어 있다.
- Argo CD Image Updater는 설치되어 있지 않다.

## 계획 검토 2회차 결정 (2026-12-04)

| # | 질문 요지 | 답 | 영향 |
|---|---|---|---|
| U7 | 새 이미지 반영 방법 | G1. 게시 뒤 갱신 잡이 이미지 태그와 digest를 `main`의 `deploy/k3s/kustomization.yaml`에 커밋한다. `GITHUB_TOKEN`의 `contents: write`는 그 잡에만 준다 | 미결 표시를 닫았다. spec.md REQ-DEPLOY-004~007 |
| U8 | 자동 동기화 설정 | 권장대로: selfHeal 켬, prune 끔, retry 3번 | REQ-DEPLOY-012 |
| U9 | `deploy.sh` | 권장대로: 은퇴하고 비상 kubectl 절차는 README에 | REQ-DEPLOY-009 |
| U10 | 동기화 뒤 확인 | 권장대로: PostSync 확인 Job, 첫 배포에는 오케스트레이터가 ssh로 한 번 더 확인 | REQ-DEPLOY-019 |
| U11 | `CD_ENABLED` 켜는 때 | 권장대로: 병합 전. 자동 동기화가 꺼진 것이 실제 문이다 | REQ-DEPLOY-013·014 |
| U12 | AppProject 허용 목록 | 권장대로: ReplicaSet·Pod를 넣지 않는다 | REQ-DEPLOY-017 |
| U13 | Tier | L. 권장했던 M 대신 사용자가 L을 골랐다. 산출물 다섯 가지(spec, plan, acceptance, design, research), plan-auditor 기준 0.85, 요구사항·인수 기준 한도 각 25개 | design.md를 새로 썼다. 최종 요구사항 21개, 인수 기준 25개 |

## 남은 질문

없다. run 단계에서 확인할 전제는 spec.md §2.2(A1~A12)에 있다. A10~A12는 계획 감사 1회차 반영 때 더했다.
