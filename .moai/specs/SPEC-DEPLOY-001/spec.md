---
id: SPEC-DEPLOY-001
title: "운영 배포 자동화(CD) — main 병합 뒤 GHCR 게시와 Argo CD GitOps 배포"
version: "0.11.0"
status: completed
created: 2026-12-04
updated: 2026-12-09
author: antam2010
priority: P1
phase: "v0.4.0 target"
module: ".github/workflows/cd.yml, .github/workflows/ci.yml, deploy/k3s/, deploy/argocd/, deploy/ci/"
lifecycle: spec-anchored
tags: "deploy, cd, gitops, argocd, ghcr, k3s, kustomize, github-actions"
tier: L
---

# SPEC-DEPLOY-001 — 운영 배포 자동화(CD)

## HISTORY

| 판 | 날짜 | 작성 | 내용 |
|---|---|---|---|
| 0.1.0 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 초안. mini-server-01의 자체 실행기가 kubectl로 배포하는 설계 |
| 0.2.0 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 검토 1회차(주석 1/6). U3 = A, U6 = Argo CD GitOps. 자체 실행기 설계를 걷어내고 Argo CD가 끌어오는 배포로 다시 썼다 |
| 0.3.0 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 검토 2회차 승인. 이미지 반영 G1, 세부 기본값 다섯 가지, Tier L(U7~U13). `spec.md`·`acceptance.md`·`design.md`·`spec-compact.md` 최초 작성. 요구사항 21개, 인수 기준 25개 |
| 0.4.0 | 2026-12-04 | antam2010 (manager-spec 작성) | 계획 감사 1회차(`.moai/reports/plan-audit/SPEC-DEPLOY-001-review-1.md`, FAIL 0.77)의 결함 D1~D17 반영. 요구사항 문형을 GEARS로 고르고, 빌드 전 존재 확인의 인증과 있음·없음·오류 세 갈래(REQ-003·015, `deploy/ci/image-exists.sh`), 수동 실행에서 이미지 항목만 바꾼 커밋 거절(REQ-007), 첫 부모 기준 변경 집합, 다시 시도 횟수 표기(§2.3), 결과로 다시 쓴 첫 배포 감독(REQ-014), AppProject 거부 목록, 전제 A10~A12를 더했다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.5.0 | 2026-12-05 | antam2010 (manager-spec 작성) | 2회차 감사 전 보조 검토(FO-PLAN-2, 렌즈 세 개, `.moai/reports/plan-audit/SPEC-DEPLOY-001-lens-findings.md`)의 결함 35건(막는 결함 9건 포함) 반영. 이미지 규칙은 렌더 결과에, 원격 리소스·Secret 규칙은 원본 파일에 걸고(REQ-008), 대기 중인 갱신의 취소·밀어내기 금지(REQ-006), 부모 없는 커밋 거절(REQ-007), `main` 밖 수동 실행(REQ-002), CI 이름 결합(REQ-001), 커밋별 게시 동시성(REQ-003), 통과한 감독 동기화 기준(REQ-014), 되돌리기의 유지 기간과 R1의 K1 끄기(REQ-020), 문서 정합의 대상 절과 예외(REQ-021)를 정했다. A2를 반증할 수 있게 고쳐 쓰고 A7·A9·A12를 고쳤으며, Argo CD retry(A13)와 실행하지 않은 kubectl 동작(A14)을 전제로 더했다. 검사 스크립트의 규칙마다 위반 사례를 두었다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.6.0 | 2026-12-05 | antam2010 (manager-spec 작성) | 계획 감사 2회차(`.moai/reports/plan-audit/SPEC-DEPLOY-001-review-2.md`, PASS 0.91)와 교차 확인(`.moai/reports/plan-audit/SPEC-DEPLOY-001-crossval-2.md`, DISAGREE)의 결함 D18~D20·D22~D25 반영. `bump`가 `decide`를 `needs`에 직접 두게 하고 그 위반 사례를 더했다(D18, 막는 결함). A2의 예외를 필드 경로로 적고(D19), 게시 잡 단계 순서가 상대적인 순서임을 밝히고(D20), REQ-020의 `CD_ENABLED` 조건을 **Where**로 바꾸고(D22), 매니페스트와 앱 코드를 함께 바꾼 PR의 두 번 동기화를 RR12로 받아들이고(D23), 연습 표지를 일부러 남긴다고 적고(D24), A9의 도구 목록과 checkout의 자격 증명 표현을 바로잡았다(D25). D21은 REQ-021을 다시 써야 해서 이번 판에서 뺐다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.7.0 | 2026-12-05 | antam2010 (manager-spec 작성) | 교차 확인 3회차(`.moai/reports/plan-audit/SPEC-DEPLOY-001-crossval-3.md`, DISAGREE)의 막는 결함 D29와 3회차 감사(`.moai/reports/plan-audit/SPEC-DEPLOY-001-review-3.md`)의 선택 결함 D27만 반영했다. 감사 3회 한도를 넘는 반영이며 사용자가 승인했다. `decide`의 자동 조건은 `github.event_name == 'workflow_run'`과, 수동 조건은 `github.event_name == 'workflow_dispatch'`와 묶고, `wf-decide`가 그 묶음을 요구하며 위반 사례 ㉣을 더했다(D29). `workflow_run`의 `GITHUB_REF`와 `needs` 문맥 범위의 출처를 research.md §6.1·§10에 적었다(D27). 이 판에서 spec.md는 REQ-002의 근거 줄만 고쳤고 요구사항 문장은 바꾸지 않았다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.8.0 | 2026-12-05 | antam2010 (manager-spec 작성) | run 진입 계획 감사(`.moai/reports/plan-audit/SPEC-DEPLOY-001-review-4.md`, FAIL 0.89, STOP)의 막는 결함 D31과 선택 결함 D32·D33만 반영했다. 감사 3회 한도를 넘는 반영이며 사용자가 승인했다. `decide`의 대상 커밋은 자동이면 `github.event.workflow_run.head_sha`, 수동이면 `inputs.commit`이고 `github.sha`는 쓰지 않는다. 게시 잡은 대상 커밋의 트리를 빌드하고 존재 확인 스크립트는 `main`에서 읽는다. 검사 규칙 `wf-source`와 위반 사례 셋을 더했다(D31). `decide`·`bump`는 전체 이력을 받고, 조상 판정과 기록된 커밋 풀기가 git 오류로 끝나면 종료 코드 1로 실패한다(D32). 확인 Job의 시도별 제한 시간(5초)과 간격(3초)을 정하고 응답 지연 시험 사례를 더했다(D33). 이 판에서 spec.md는 REQ-001·005·020의 근거 줄만 고쳤고 요구사항 문장은 바꾸지 않았다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.9.0 | 2026-12-08 | antam2010 (manager-spec 작성) | M3 독립 평가 1회차(FAIL)에서 AC-DEPLOY-021 1단계 셸 추적 검색이 1줄을 냈다. 그 줄은 `deploy/ci/test/image-exists-test.sh`의 `xtrace` 사례 이름 문자열이고, 이 사례는 `image-exists.sh`를 일부러 `bash -x`로 불러 토큰이 찍히지 않음을 증명한다. 사용자 결정(2026-12-08)대로 시험은 두고, acceptance.md의 AC-DEPLOY-021만 고쳤다. 예외는 그 한 줄을 파일 이름과 줄 내용 전체로 고정해 빼고, 예외 줄 수 1·나머지 0·`xtrace` 사례 통과를 함께 요구한다. 제품 스크립트와 `cd.yml`은 예외 없이 0줄이다. 이 판에서 spec.md는 frontmatter와 이 줄만 바꿨다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.10.0 | 2026-12-08 | antam2010 (manager-spec 작성) | 첫 push 전 공개 저장소 정리. 사용자 결정(2026-12-08)대로 서버 접속 세부(접속 지점과 포트, 서버 로그인 계정과 그 그룹·sudo 동작, 사설 주소, 사설 서버의 내부 포트 번호, ssh 터널 예시 명령)와 이 PC의 파일 경로를 SPEC 폴더의 모든 문서에서 지우고 중립 문구로 바꿨다. 서버 별칭, 다른 인프라 저장소 이름과 그 자격 증명 객체 이름, Ingress와 상태 확인에 쓰는 공개 서비스 도메인은 요구사항에 필요해 남겼다. 이 판에서 spec.md는 frontmatter, 전제 A1의 계정 표기, 이 줄만 바꿨다. 요구사항과 인수 기준의 뜻과 번호는 그대로다. 요구사항 21개, 인수 기준 25개 그대로 |
| 0.11.0 | 2026-12-09 | antam2010 (manager-spec 작성) | sync 단계 정정 세 건. ① D21: REQ-DEPLOY-021에 대상 절마다 담을 내용을 plan.md §I대로 적고(절별 내용), AC-DEPLOY-025에 절별 확인 명령 20~28번(`problem-notebook-spec.md` §5 포함)과 acceptance.md §3.1 절별 대응표를 더했다. ② 화면 접속 안내 정정: M4 4-2 US-3에서 HTTPS NodePort는 연결이 끊기고 HTTP NodePort가 200을 돌려주었으며, 터널 목적지는 접속 지점의 `localhost`가 아니라 클러스터 노드 주소여야 했다(progress.md M4 4-2). plan.md·design.md·research.md의 안내를 고쳤다. ③ AC-DEPLOY-013 1단계 ㉮를 "실제 파일에서 `syncPolicy`를 지운 것"으로 고쳤다(4-5 뒤 실제 파일은 켠 뒤 상태다). 이 판에서 spec.md는 frontmatter, REQ-DEPLOY-021, 이 줄만 바꿨다. 요구사항 21개, 인수 기준 25개 그대로(새 ID 없음) |

> 근거 표기: `path:line`은 저장소 루트 기준이다. "조사:n"은 `.moai/state/verify/4a2b11f7/cd-discovery.md`의 n행(git 제외, 이 PC의 작업 트리에만 있음. 파일 기록과 인용 대조는 research.md §2.8이고, 요구사항이 기대는 사실은 모두 research.md §2에 옮겼다)이고, "research.md §n"·"plan.md §n"·"design.md §n"은 이 폴더의 문서다. 결정의 이유는 §2와 design.md §7에 함께 적었다.

## 1. 개요

### 1.1 목적

PR이 `main`에 병합되고 CI가 통과하면, 사람 손 없이 이미지를 GHCR에 올리고, 그 이미지를 Git의 원하는 상태로 기록하고, 이미 설치된 Argo CD가 그 상태를 끌어와 k3s Deployment `problem-notebook`을 바꾼다. 저장소는 공개로 두고 자체 실행기는 쓰지 않는다. CD의 첫 배포는 최신 `main`이다.

### 1.2 배경

- 운영은 손으로 아홉 번 배포되었고(조사:126) 지금 `ghcr.io/antam2010/problem-notebook:f3caf2b`를 돌린다. `main`보다 18커밋 뒤처졌다(조사:73-74). 그 18커밋은 화면·도우미 코드만 바꾸고 스키마·의존성·빌드 입력·매니페스트·환경 변수는 바꾸지 않았다(research.md §2.4).
- 저장소의 `deploy/k3s/`에는 운영에 있는 `imagePullSecrets: ghcr-pull`과 Ingress가 없다(조사:79-82).
- GHCR 패키지는 비공개이고 저장소와 연결되지 않아 워크플로 토큰으로 올릴 수 없다(조사:92-97).
- 저장소는 공개이고 `main` 보호가 없다(조사:136-138). GitHub 문서는 공개 저장소에서 자체 실행기를 거의 쓰지 말라고 한다(research.md §4.1). 그래서 사용자는 Argo CD GitOps를 골랐다.
- Argo CD v3.6.3이 정상으로 돌고 있다. AppProject는 `default`뿐이고 추적 방식 설정이 없으며 Image Updater는 없다(조사:144-154).

### 1.3 흐름

| 순서 | 일어나는 일 | 맡는 쪽 |
|---|---|---|
| 1 | PR이 `main`에 병합된다(커밋 M) | 사람 |
| 2 | CI가 통과한다 | GitHub 호스티드 |
| 3 | CD가 대상과 모드를 정하고(`decide`) `sha-<M>` 이미지를 게시한다(`publish`) | GitHub 호스티드 |
| 4 | CD가 `deploy/k3s/kustomization.yaml`의 이미지 항목을 고친 갱신 커밋을 `main`에 남긴다(`bump`). 이 커밋은 워크플로를 다시 부르지 않는다 | GitHub 호스티드 |
| 5 | Argo CD가 3분 안에 `main`을 읽고 `problem-notebook` 네임스페이스를 동기화한다 | 클러스터 |
| 6 | 새 Pod가 init 마이그레이션 뒤 준비되면 PostSync 확인 Job이 상태 확인 경로를 본다 | 클러스터 |

GitHub에는 클러스터 자격 증명이 없고, 클러스터에는 GitHub 쓰기 자격 증명이 없다. 구조와 객체 사양은 design.md에 있다.

### 1.4 문서 구성

| 문서 | 내용 |
|---|---|
| `spec.md` | 이 문서. 결정, 변경 범위, 요구사항 21개, 제약, 수용한 잔여 위험, 제외 범위 |
| `design.md` | 구조와 데이터 흐름, 객체·워크플로 사양, 경합, 실패와 되돌리기, 보안 경계, 결정 기록 |
| `plan.md` | 마일스톤 M1~M5, 사용자·관리자 단계, 위험, 파일 목록, 문서 정리 목록, mx_plan |
| `acceptance.md` | 인수 기준 25개, 추적표, 경계 상황, 품질 게이트, 완료 정의 |
| `research.md` | 근거와 출처, 검증·미검증 표시 |
| `spec-compact.md` | run 단계용 요약 |
| `interview.md`, `progress.md` | 결정 기록, 단계별 진행 기록 |

## 2. 결정과 전제

### 2.1 사용자 결정 (2026-12-04)

| # | 결정 | 시점 |
|---|---|---|
| U1 | CD를 먼저 만들고 그 전에 손으로 재배포하지 않는다. CD의 첫 배포가 최신 `main`을 배포한다 | 계획 전 |
| U2 | 병합마다 CI가 통과하면 자동으로 운영까지 간다. 태그 방식이 아니다(`tech.md:265`의 `v*` 권장안을 바꾼다) | 계획 전 |
| U3 | 매니페스트는 이 저장소 `deploy/k3s/`에 둔다. Argo CD는 이 공개 저장소를 HTTPS로 자격 증명 없이 읽는다 | 1회차 |
| U4 | 게시는 `GITHUB_TOKEN`(`packages: write`)으로만 한다. 패키지와 저장소는 사용자가 github.com에서 잇는다. PAT는 쓰지 않는다 | 계획 전 |
| U5 | (대체됨) 실행기 계정. U6로 실행기가 없어졌다 | 1회차 |
| U6 | 이미 설치된 Argo CD가 끌어오는 GitOps. 저장소는 공개로 두고 자체 실행기는 두지 않는다 | 1회차 |
| D13 | 첫 배포: 자동 동기화 없이 Application을 만들고, 첫 게시가 최신 `main` 이미지를 기록하고, 수동 동기화로 배포한 뒤, 확인하고 자동 동기화를 켠다 | 1회차 |
| U7 | 새 이미지 반영은 G1: 게시 뒤 갱신 잡이 이미지 태그와 digest를 `main`의 `deploy/k3s/kustomization.yaml`에 커밋한다. `contents: write`는 그 잡에만 준다 | 2회차 |
| U8 | 자동 동기화는 selfHeal 켬, prune 끔, retry 3번(첫 시도 뒤 다시 시도 3번, §2.3) | 2회차 |
| U9 | `deploy/k3s/deploy.sh`는 은퇴하고 비상 절차는 README의 kubectl 명령으로 남긴다 | 2회차 |
| U10 | 동기화 뒤 확인은 PostSync 확인 Job이 맡고, 첫 배포에는 오케스트레이터가 ssh로 한 번 더 확인한다 | 2회차 |
| U11 | `CD_ENABLED`는 병합 전에 켠다. 첫 배포의 실제 문은 자동 동기화가 꺼진 Application이다 | 2회차 |
| U12 | AppProject 허용 목록에 ReplicaSet·Pod를 넣지 않는다 | 2회차 |
| U13 | Tier L(권장했던 M 대신) | 2회차 |

설계 기본값 D1~D16은 plan.md §B.9에 있고, 이 문서의 요구사항이 그 가운데 지켜야 할 것을 묶는다.

### 2.2 run 단계에서 확인할 전제

| # | 전제 | 확인 | 틀리면 |
|---|---|---|---|
| A1 | 관리자 kubectl로 `argocd`에 AppProject·Application을 만들고 `problem-notebook` 네임스페이스 라벨을 바꿀 수 있다 | AS-0(`kubectl auth can-i`) | 권한 있는 계정으로 그 단계를 할지 사용자가 정한다 |
| A2 | 운영 Deployment·Service·Ingress에서 `kubectl-client-side-apply`가 아닌 관리자가 가진 필드는 없거나, 있다면 모두 렌더 결과에 같은 값으로 있다. 서버가 쓰는 `status` 하위 리소스의 필드는 뺀다. 필드 경로 `metadata.annotations."deployment.kubernetes.io/revision"`도 그 필드를 가진 관리자가 누구든 뺀다(관리자 이름으로 가리지 않는다. 이 클러스터의 Deployment 관리자는 `kubectl-client-side-apply`와 `k3s`로 기록되어 있다, research.md §2.2). 손으로 덧붙인 필드(`kubectl edit`·`patch`·`set` 등)가 Git에서 빠져 있지 않다는 뜻이다 | AS-1에서 `--show-managed-fields`로 받은 YAML의 `metadata.managedFields`를 관리자별로 렌더와 대조한다(AC-DEPLOY-010). M4 4-3에서 감독 동기화가 적용할 리비전의 렌더로 다시 대조한다 | 첫 동기화 전에 멈춘다. 렌더에 없거나 값이 다른 필드와 그 관리자를 progress.md에 적고, 매니페스트에 넣을지 정하는 주석 회차를 연다 |
| A3 | kustomize가 태그와 digest를 함께 렌더한다(렌더 형식은 확인 대상) | M1 렌더 | digest만으로 고정하고 태그는 이미지 항목에만 둔다 |
| A4 | Argo CD는 공개 HTTPS 저장소를 자격 증명 없이 읽고, `argocd`에 이 주소와 겹치는 자격 증명 템플릿이 없다 | M4 4-2, 비밀값을 읽지 않는다. ① (관리자) AS-4 전에 `kubectl -n argocd get secrets -l argocd.argoproj.io/secret-type=repo-creds -o name`의 줄 수가 0이다(템플릿이 없으면 겹칠 수 없다). ② AS-4 뒤 Application의 `{.status.sync.status}`가 `Unknown`이 아니고 `{.status.conditions[*].type}`에 `ComparisonError`가 없다(Argo CD가 이 저장소를 읽었다). AC-DEPLOY-018이 두 값을 기록한다 | ①이 0이 아니면 사용자가 Argo CD 화면에서 템플릿 URL을 보고 겹치는지와 그 처리를 정한다. ②가 아니면 원인을 고칠 때까지 4-3으로 가지 않는다 |
| A5 | 클러스터 Pod에서 공개 주소로 나갈 수 있다 | 첫 동기화 | 확인 Job의 공개 주소 확인을 오케스트레이터 확인으로 옮기는 주석 회차를 연다 |
| A6 | 빈 `clusterResourceWhitelist`는 클러스터 범위 리소스를 막는다(문서 문장에서의 추론) | 확인하지 않는다. 거부 목록 `group: '*'`, `kind: '*'`를 함께 두어 이 추론 하나에 기대지 않고, 남는 위험은 §6 RR11로 받아들였다 | — |
| A7 | 복제본 1개의 기본 RollingUpdate에서는 새 Pod가 준비되지 않으면 이전 Pod가 남는다(maxUnavailable 0으로 계산) | AS-1에서 운영 Deployment의 `spec.strategy`를 읽는다 | 전략 값을 매니페스트에 명시한다. 그 줄은 첫 동기화에서 운영을 바꾸므로, AC-DEPLOY-010의 허용 줄에 더하는 주석 회차를 함께 연다(REQ-DEPLOY-010) |
| A8 | kubectl로 Application에 수동 동기화를 걸 수 있다 | AS-6 | 사용자가 화면에서 동기화한다(US-4) |
| A9 | GitHub 호스티드 러너(`ubuntu-latest`)에 `kubectl`(kustomize 내장) 또는 `kustomize`, `yq`, `shellcheck`, `node`가 기본으로 깔려 있다. `decide`·`publish`·`bump` 잡과 그 잡들이 부르는 `bump-image.sh`·`image-exists.sh`는 러너에 깔린 도구(예: `bash`, `git`, `curl`, `docker`, `sed`, `grep`, coreutils)만 쓰고 아무것도 내려받거나 설치하지 않는다. YAML 도구는 `deploy-check` 잡의 `check-manifests.sh`와 시험만 쓴다 | M3 PR의 CI: `deploy-check` 잡의 첫 단계가 `command -v kubectl kustomize yq shellcheck node`의 결과와 각 도구의 판을 남긴다 | `deploy-check` 잡(읽기 권한만 가진 CI 잡)에서만 판과 체크섬을 고정한 도구를 받는다. `decide`·`publish`·`bump`에서는 내려받지 않는다(REQ-DEPLOY-015) |
| A10 | `argocd.argoproj.io/hook` 주석이 붙은 리소스(PostSync 확인 Job)는 Application의 동기화 상태를 갖지도 바꾸지도 않는다. 그래서 훅 리소스만 바꾼 커밋은 자동 동기화를 시작하지 않는다(문서로 확인하지 않음) | M4 4-3(AS-5): 동기화 전 `.status.resources`에 확인 Job이 있는지, 있으면 그 `status` 값을 progress.md에 기록한다 | 확인 Job이 동기화 상태를 가지면 AC-DEPLOY-016의 기대 집합을 고치는 주석 회차를 연다. 4-7 연습은 Deployment 메타데이터를 함께 바꾸므로 A10과 관계없이 그대로다 |
| A11 | GHCR는 레지스트리 토큰 흐름을 따른다. 게시 잡의 `GITHUB_TOKEN`으로 `https://ghcr.io/token`에서 `repository:antam2010/problem-notebook:pull` 범위의 bearer 토큰을 받을 수 있고, 그 토큰으로 보낸 `HEAD /v2/antam2010/problem-notebook/manifests/<태그>`에 태그가 있으면 200, 없으면 404로 답한다(OCI 배포 명세의 규칙이고 GHCR에서는 재지 않았다) | M4 4-1: 첫 CD 실행의 존재 확인 줄이 HTTP 404와 `exists=false`다. M4 4-6: M2 수동 실행의 줄이 HTTP 200과 `exists=true`다 | 존재 확인이 실패하므로 게시와 갱신이 멈추고 운영은 그대로다. 실제 응답을 progress.md에 적고 응답 대응을 고치는 주석 회차를 연다 |
| A12 | GitHub Actions가 갱신 잡의 잡 수준 동시성 그룹에서 `queue: max`를 받아들인다. 그러면 그룹마다 대기 100개까지 대기 중인 실행을 취소하지 않고, 대기가 가득 찬 뒤에 오는 실행만 취소한다(문서). 대기한 실행이 시작하는 순서는 보장되지 않는다(문서: "ordering is not guaranteed"). `queue` 설명은 GitHub 동시성 안내에 있고, workflow-syntax 문서의 `jobs.<job_id>.concurrency` 절은 같은 값을 되풀이할 뿐 잡 수준 `queue` 예시를 보이지 않는다(2026-12-04 확인). 이 저장소에서는 실행해 보지 않았다 | M4 4-1: 첫 CD 실행이 워크플로 검증 오류 없이 만들어지고 `bump` 잡까지 돈다 | 검증 오류 문구와 실행 번호를 progress.md에 적고(A12 증거), REQ-DEPLOY-006의 대기 금지 문구·AC-DEPLOY-006의 `queue: max` 기대·`check-manifests.sh`의 `wf-concurrency` 규칙을 함께 고치는 주석 회차를 연다. 그 회차 전까지 CD는 돌지 않으므로 운영은 그대로이고, 그사이 병합된 커밋은 고친 뒤 수동 실행으로 올린다 |
| A13 | Argo CD의 retry 동작(문서가 설명하지 않아 확인하지 않음). ① 자동 동기화 operation이 실패하면 `retry.limit`(3)번까지 다시 시도하고, 다시 시도할 때마다 `status.operationState.retryCount`를 하나씩 올린다. 그래서 늘 실패하는 커밋에서는 `retryCount`가 3에 이른 뒤 `phase`가 `Failed`로 끝난다. ② 다시 시도를 다 쓴 뒤에는 같은 커밋으로 자동 동기화를 새로 시작하지 않는다. 문서는 자동 동기화가 같은 커밋으로 실패한 동기화를 "will not reattempt"한다고만 적고, retry 정책과의 관계는 설명하지 않는다 | M4 4-7: 늘 실패하는 커밋 X의 자동 operation이 `retryCount` 3, `Failed`로 끝나고, Y를 병합할 때까지 X의 리비전으로 새 operation이 시작되지 않는다(AC-DEPLOY-013) | 관찰한 `retryCount`와 operation 목록을 progress.md에 적고, REQ-DEPLOY-012의 다시 시도 문구·AC-DEPLOY-013의 기대·§6 RR10을 고치는 주석 회차를 연다 |
| A14 | 실행해 보지 않은 kubectl 동작 세 가지. ① `kubectl diff`는 차이가 없으면 0, 있으면 1, 오류면 1보다 큰 종료 코드를 낸다. ② `kubectl diff`는 서버 dry-run 적용 결과와 운영 객체를 비교하므로, 매니페스트에도 last-applied에도 없는 운영 필드는 보여 주지 않는다. ③ `kubectl get -o yaml`은 `metadata.managedFields`를 기본으로 감추고, `--show-managed-fields`를 주면 보여 준다 | ① AS-2: 바뀐 줄이 있으면 종료 코드가 1이고, 없으면 0이다. ② AS-2: A2 대조가 찾은 "렌더에 없는 필드"가 diff에 보였는지 기록한다. ②가 맞든 틀리든 A2 대조가 그 공백을 메운다. ③ AS-1: 저장한 YAML에 `managedFields` 항목이 하나 이상 있다 | ①이 틀리면 AC-DEPLOY-010의 종료 코드 기대를 실제 동작에 맞추는 주석 회차를 연다. ③이 틀려 `managedFields`를 받지 못하면 A2를 확인하지 못한 것이므로 첫 동기화 전에 멈춘다 |

### 2.3 횟수 표기

이 SPEC에서 "다시 시도 N번"은 첫 시도 뒤의 횟수다. Argo CD `retry.limit`과 같은 뜻으로 쓴다(Argo CD가 실제로 그렇게 세는지는 전제 A13). 시도 전체가 중요한 곳에는 "모두 합쳐 M번"을 함께 적는다. 예를 들어 갱신 push는 첫 시도 뒤 3번까지 다시 시도하므로 모두 합쳐 4번 시도한다.

## 3. 변경 범위 (Delta)

| 경로 | 표시 | 내용 |
|---|---|---|
| `deploy/k3s/deployment.yaml` | [MODIFY] | `imagePullSecrets: ghcr-pull`, 운영과 다른 필드 정합. 이미지 자리(`example.invalid/problem-notebook:unconfigured`)는 그대로 둔다 |
| `deploy/k3s/service.yaml` | [EXISTING] | 바꾸지 않는다(diff로 확인) |
| `deploy/k3s/kustomization.yaml` | [NEW] | 리소스 네 개와 이미지 항목 |
| `deploy/k3s/ingress.yaml` | [NEW] | 운영 Ingress 기록 |
| `deploy/k3s/smoke-job.yaml` | [NEW] | PostSync 확인 Job |
| `deploy/k3s/deploy.sh` | [REMOVE] | 은퇴(U9) |
| `.github/workflows/ci.yml` | [MODIFY] | 읽기 전용 `deploy-check` 잡 추가 |
| `.github/workflows/ci.yml`의 `Verify`·`Docker build` 잡과 `contents: read` 권한 | [EXISTING] | 바꾸지 않는다(SPEC-INFRA-001 REQ-INFRA-011) |
| `.github/workflows/cd.yml` | [NEW] | `decide`, `publish`, `bump` 잡 |
| `deploy/argocd/appproject.yaml`, `deploy/argocd/application.yaml` | [NEW] | 관리자가 적용하는 Argo CD 객체 |
| `deploy/ci/bump-image.sh`, `deploy/ci/check-manifests.sh`, `deploy/ci/image-exists.sh`, `deploy/ci/test/` | [NEW] | 갱신·검사·빌드 전 존재 확인 스크립트와 시험 |
| `Dockerfile`, `.dockerignore`, `scripts/migrate-postgres.mjs`, 앱 코드 | [EXISTING] | 바꾸지 않는다 |
| 클러스터: `problem-notebook` 네임스페이스 라벨 | [MODIFY] | PSA `enforce: restricted`(관리자) |
| 클러스터: 운영 Deployment·Service·Ingress | [MODIFY] | Argo CD가 입양해 추적 표지가 붙고 이미지가 바뀐다 |
| 클러스터: `argocd`의 AppProject·Application `problem-notebook` | [NEW] | 관리자가 적용 |
| 클러스터: Secret `problem-notebook`·`ghcr-pull`, `argocd-cm`, `default` 프로젝트, `card` | [EXISTING] | 손대지 않는다 |
| README, `tech.md`, `product.md`, `structure.md`, `problem-notebook-spec.md`, CHANGELOG | [MODIFY] | sync 단계 |

## 4. 요구사항 (GEARS 21개, 5개 모듈)

| 모듈 | 요구사항 |
|---|---|
| 1. 게시 | REQ-DEPLOY-001~003 |
| 2. 원하는 이미지 갱신 | REQ-DEPLOY-004~007 |
| 3. 매니페스트와 Argo CD 동기화 | REQ-DEPLOY-008~014 |
| 4. 보안 경계 | REQ-DEPLOY-015~018 |
| 5. 확인·되돌리기·문서 | REQ-DEPLOY-019~021 |

### 모듈 1 — 게시

#### REQ-DEPLOY-001 — `main` 병합 뒤 이미지 게시 [Event-driven, Ubiquitous]

**When** CI 워크플로가 이 저장소 `main`의 push로 시작되어 성공으로 끝나면, CD 워크플로의 게시 잡은 REQ-DEPLOY-007의 경우(이미지 항목만 바꾼 커밋, 부모 없는 커밋)를 빼고 REQ-DEPLOY-003의 규칙대로 그 커밋의 소스로 만든 이미지를 `ghcr.io/antam2010/problem-notebook`에 마련하고(새로 빌드해 올리거나 이미 있는 이미지를 다시 쓴다), 그 이미지의 digest를 이미지 갱신 잡에 넘겨야 한다(shall). CD 워크플로의 자동 실행 트리거는 `ci.yml`의 워크플로 이름(`CI`)과 같은 이름을 가리켜야 한다(shall). **When** 두 이름이 어긋나는 변경이 들어오면, CI의 배포 검사 잡은 그 변경을 실패시켜야 한다(shall).

- 근거: U2, U4, U6; plan.md D1·D2. 이름이 어긋나면 CD가 오류 없이 멈춘다(plan.md R17).
- 대상 커밋과 빌드 소스: design.md §3.7 "잡이 읽는 커밋과 이력". 자동 실행의 대상은 CI가 돈 커밋(`github.event.workflow_run.head_sha`)이고, 게시 잡은 그 커밋의 트리를 빌드한다. 검사 규칙은 `wf-source`다.

#### REQ-DEPLOY-002 — 게시하지 않는 실행 [Unwanted, Event-driven]

CD 워크플로는 pull request(포크에서 온 것 포함)로 시작된 CI 실행, 다른 저장소에서 온 실행, `main`이 아닌 브랜치의 실행, 성공하지 않은 실행에 대해 이미지를 게시하거나 원하는 이미지를 바꾸지 않아야 한다(shall not). **When** CD 워크플로가 `main`이 아닌 ref에서 수동 실행되면, CD 워크플로는 이미지를 게시하거나 원하는 이미지를 바꾸지 않아야 한다(shall not).

- 근거: research.md §6.1(`workflow_run`은 비밀값과 쓰기 토큰을 가진다, `branches` 필터만으로는 포크 실행을 거르지 못할 수 있다, `workflow_run` 실행의 `github.ref`는 늘 기본 브랜치다). 조건은 design.md §3.7 `decide`이고, 자동 조건은 `github.event_name`이 `workflow_run`일 때만, 수동 조건(`github.ref`가 `refs/heads/main`)은 `workflow_dispatch`일 때만 본다.

#### REQ-DEPLOY-003 — 태그 규칙, 존재 확인, 덮어쓰기 금지 [Ubiquitous, Unwanted, Event-driven, State-driven]

게시 잡은 이미지를 `sha-<40자리 커밋>` 태그 하나로만 올리고, 출처(`org.opencontainers.image.source`)와 커밋(`org.opencontainers.image.revision`) 라벨을 달아야 한다(shall). 게시 잡은 `latest`나 다른 움직이는 태그를 올리지 않아야 한다(shall not). **When** 빌드 전 존재 확인에서 레지스트리가 그 태그가 있다고 답하면, 게시 잡은 다시 빌드하거나 덮어쓰지 않고 그 이미지를 다시 써야 한다(shall). **When** 레지스트리가 그 태그가 없다고 답하면, 게시 잡은 이미지를 새로 빌드해 올려야 한다(shall). **When** 존재 확인이 있음·없음이 아닌 결과(인증 오류, 요청 한도, 서버 오류, 네트워크 오류 등)로 끝나면, 게시 잡은 빌드도 재사용도 하지 않고 실패해야 한다(shall). **While** 한 커밋의 게시 잡이 돌고 있으면, CD 워크플로는 같은 커밋의 게시 잡을 그와 겹쳐 돌리지 않아야 한다(shall not).

- 근거: plan.md D2; `tech.md:155`; `dongle-release.yml:96-117`, `dongle-tag-check.sh:119-138`.
- 있음·없음·오류를 가르는 방법: design.md §3.8의 `image-exists.sh`와 DR-10, 전제 A11.
- 같은 커밋의 게시가 겹치는 경우(자동 실행과 수동 실행): design.md §4, 커밋별 게시 동시성.

### 모듈 2 — 원하는 이미지 갱신

#### REQ-DEPLOY-004 — 원하는 이미지 기록 [Event-driven]

**When** 게시 잡이 성공하면, 이미지 갱신 잡은 REQ-DEPLOY-005의 경우, REQ-DEPLOY-006에서 push가 모두 거절된 경우, REQ-DEPLOY-013이 갱신을 막는 경우를 빼고, 그 이미지의 태그와 digest를 `main`의 `deploy/k3s/kustomization.yaml` 이미지 항목에 기록하고 원본 커밋과 digest를 적은 커밋을 `main`에 push해야 한다(shall).

- 근거: U2, U7; plan.md D3; design.md §3.2(이미지 항목 계약).

#### REQ-DEPLOY-005 — 갱신 순서 [Event-driven, Unwanted]

**When** 자동 갱신의 대상 커밋이 지금 이미지 항목에 기록된 커밋의 조상인 것이 드러나면, 이미지 갱신 잡은 커밋을 만들지 않고 건너뛰었다는 줄을 남긴 뒤 성공으로 끝나야 한다(shall). **When** 이미지 항목에 기록된 값이 대상과 같으면, 이미지 갱신 잡은 아무것도 바꾸지 않아야 하고(shall not) 성공으로 끝나야 한다(shall).

- 근거: plan.md D6; research.md §6.11.
- 이력과 판정할 수 없을 때: design.md §3.7(`bump`의 checkout은 `fetch-depth: 0`)과 §3.8 "git 오류"(조상 판정이나 기록된 커밋 풀기가 git 오류로 끝나면 건너뛰지도 갱신하지도 않고 종료 코드 1로 실패한다), AC-DEPLOY-005.

#### REQ-DEPLOY-006 — 갱신 경합 [State-driven, Unwanted, Event-driven]

**While** 이미지 갱신 잡이 돌고 있거나 대기 중이면, CD 워크플로는 다른 갱신 잡을 그와 겹쳐 돌리지 않아야 하고, 진행 중인 갱신 잡을 취소하지 않아야 하며, 대기 중인 갱신 잡을 취소하거나 더 늦게 대기한 실행으로 밀어내지 않아야 한다(shall not). 이 금지는 GitHub의 대기 한도 안에서 지킨다. 동시성 그룹의 대기가 100개로 가득 찬 뒤에 GitHub이 취소하는 실행은 이 금지에서 뺀다. **When** 앞서 들어온 커밋 때문에 push가 거절되면, 이미지 갱신 잡은 최신 `main`을 다시 받아 같은 변경을 다시 적용한 뒤 강제 push 없이 다시 push해야 하며, 이 다시 시도는 첫 시도 뒤 3번까지여야 한다(shall). **When** 첫 시도와 다시 시도 3번, 모두 합쳐 4번의 push가 모두 거절되면, 이미지 갱신 잡은 실패로 끝나야 한다(shall).

- 근거: plan.md §B.1, D3; design.md §4(대기 줄 `queue: max`, 시작 순서는 보장되지 않음)·DR-12; 횟수 표기는 §2.3.
- 전제 A12: 틀리면 이 요구사항의 대기 금지 문구, AC-DEPLOY-006, 검사 규칙 `wf-concurrency`를 A12의 증거와 함께 주석 회차에서 고친다.

#### REQ-DEPLOY-007 — 다시 돌기 방지, 이미지 항목만 바꾼 커밋, 부모 없는 커밋 [Event-driven, Unwanted, Ubiquitous]

**When** 자동 실행의 대상 커밋이 `deploy/k3s/kustomization.yaml`의 이미지 항목만 바꾼 커밋이면, CD 워크플로는 그 커밋에 대해 이미지를 게시하거나 원하는 이미지를 다시 쓰지 않아야 한다(shall not). **When** 수동 실행의 대상 커밋이 이미지 항목만 바꾼 커밋이면, CD 워크플로는 아무것도 바꾸지 않고 실패하며 그 이미지를 만든 코드 커밋을 고르라는 줄을 남겨야 한다(shall). **When** 대상 커밋에 부모가 없으면, CD 워크플로는 자동 실행과 수동 실행 모두에서 그 커밋을 판정하지 않고, 아무것도 게시하거나 바꾸지 않은 채 실패해야 한다(shall). 이미지 갱신 잡은 `GITHUB_TOKEN`으로 push해, 그 push가 CI나 CD 실행을 새로 만들지 않게 해야 한다(shall).

- 근거: plan.md D11; GitHub "Triggering a workflow from a workflow"(research.md §6.3).
- 판정 기준: 커밋이 바꾼 것은 첫 부모와의 차이로 정한다. PR은 두 부모 병합 커밋으로 들어오므로, 병합 커밋은 그 병합이 `main`에 들여온 변경으로 분류된다(design.md §3.8, research.md §2.4). 부모가 없는 커밋은 첫 부모가 없어 변경 집합을 정할 수 없으므로 진행으로 치지 않는다.

### 모듈 3 — 매니페스트와 Argo CD 동기화

#### REQ-DEPLOY-008 — kustomize 묶음과 이미지 고정 [Ubiquitous, Unwanted, Event-driven]

`deploy/k3s`는 `deployment.yaml`, `service.yaml`, `ingress.yaml`, `smoke-job.yaml`을 묶는 kustomization이어야 하고, 그 렌더 결과의 모든 컨테이너 이미지는 `ghcr.io/antam2010/problem-notebook`의 digest로 고정되어야 한다(shall). 렌더 결과에는 `latest` 태그와 digest 없는 이미지 참조가 없어야 하고, `deploy/k3s`의 원본 파일에는 원격 리소스와 `kind: Secret`이 없어야 한다(shall not). **When** 변경이 이 규칙을 어기면, CI의 배포 검사 잡은 그 변경을 실패시켜야 한다(shall).

- 적용 대상: 이미지 규칙은 렌더 결과에 건다. 원본의 이미지 자리(`example.invalid/problem-notebook:unconfigured`, `deploy/k3s/deployment.yaml:27`, `:48`)는 렌더에서 바뀌므로 이 금지에 걸리지 않는다. 원격 리소스와 `kind: Secret` 규칙은 원본 파일에 건다.
- 근거: plan.md D14·D16; `tech.md:155`(`:latest` 거부 규칙 유지); Argo CD 권장 사항(원격 베이스 고정).
- 변경 표시: `kustomization.yaml`·`ingress.yaml`·`smoke-job.yaml` [NEW], `deployment.yaml`·`ci.yml` [MODIFY], `service.yaml` [EXISTING].

#### REQ-DEPLOY-009 — 배포 경로는 Argo CD 하나 [Unwanted, Ubiquitous]

저장소에는 `deploy/k3s/deploy.sh`가 없어야 하고, 이 저장소의 워크플로와 스크립트는 클러스터에 매니페스트를 직접 적용하지 않아야 한다(shall not). 손으로 하는 비상 절차는 README의 kubectl 명령으로만 남아야 한다(shall).

- 근거: U9; plan.md §B.4.
- 변경 표시: `deploy/k3s/deploy.sh` [REMOVE].

#### REQ-DEPLOY-010 — 운영 객체 입양 [State-driven, Ubiquitous]

**While** 운영 객체가 아직 Argo CD로 동기화된 적이 없으면, `deploy/k3s`의 렌더 결과는 운영의 Deployment·Service·Ingress와 이미지 표기 말고는 같아야 한다(shall). `deploy/k3s`의 Deployment는 `imagePullSecrets`로 `ghcr-pull`을 가리켜야 한다(shall).

- 근거: plan.md D15; 조사:79-82; research.md §6.5.
- 비교 범위: 서버가 적용할 때 고치는 기록용 필드(AC-DEPLOY-010의 목록)는 비교에서 뺀다.
- 비교 방법: `kubectl diff`(last-applied에 있는 필드의 차이)와 `metadata.managedFields`의 관리자 대조(손으로 덧붙인 필드)를 함께 쓴다(전제 A2·A14, AC-DEPLOY-010).

#### REQ-DEPLOY-011 — Argo CD Application과 관리 주체 [Ubiquitous, Unwanted]

Application `problem-notebook`은 프로젝트 `problem-notebook`에 속하고, 출처를 `https://github.com/antam2010/problem-notebook.git`의 `deploy/k3s`(리비전 `main`)로, 대상을 클러스터 안 `problem-notebook` 네임스페이스로 가져야 한다(shall). AppProject와 Application의 정의는 `deploy/argocd/`에 두고 관리자가 적용해야 한다(shall). Argo CD가 이 두 객체를 스스로 관리하게 하지 않아야 한다(shall not).

- 근거: U3, U6; plan.md D7; design.md §3.3·§3.4.

#### REQ-DEPLOY-012 — 자동 동기화 [Capability gate, Unwanted]

**Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 `main`의 `deploy/k3s`에 맞춰 동기화하고, 클러스터에서 생긴 차이를 되돌리며, 실패한 동기화를 첫 시도 뒤 3번까지 다시 시도해야 한다(shall). **Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 Git에서 사라진 리소스를 지우지 않아야 한다(shall not).

- 근거: U2, U8; plan.md §B.2; Argo CD 자동 동기화 안내(research.md §6.7). `retry.limit: 3`을 첫 시도 뒤의 다시 시도 3번으로 본다(§2.3). Argo CD가 다시 시도를 세는 방식과 다 쓴 뒤의 동작은 전제 A13이다.

#### REQ-DEPLOY-013 — 두 개의 배포 스위치 [Capability gate, Ubiquitous, Unwanted]

**Where** 저장소 변수 `CD_ENABLED`가 `true`가 아니면, CD 워크플로는 자동 실행에서 원하는 이미지를 바꾸지 않아야 하고(shall not), 게시 여부는 `CD_ENABLED`가 아니라 REQ-DEPLOY-001·002·003·007로만 정해야 한다(shall). **Where** Application의 자동 동기화가 꺼져 있으면, Argo CD는 사람이 동기화하기 전까지 클러스터를 바꾸지 않아야 하고, 관리자가 클러스터에서 직접 바꾼 내용을 되돌리지 않아야 한다(shall not). CD 워크플로의 수동 실행은 `CD_ENABLED` 값과 관계없이 동작해야 한다(shall).

- 근거: U11; plan.md D4, §B.7.

#### REQ-DEPLOY-014 — 첫 배포 감독 [Ubiquitous, State-driven, Unwanted]

Application `problem-notebook`은 SPEC 변경이 `main`에 병합된 뒤에 만들어져야 하고, AC-DEPLOY-022를 통과한 감독 동기화가 있을 때까지 그 동기화는 모두 동기화 전 리소스별 상태를 기록한 뒤 사람이 시작한 수동 동기화여야 한다(shall). **While** AC-DEPLOY-022를 통과한 감독 동기화가 아직 없으면, Application은 자동 동기화를 갖지 않아야 한다(shall not).

- 근거: U1, D13, U11. 순서와 단계는 plan.md M4 4-2~4-5에 둔다.
- 감독 동기화가 AC-DEPLOY-022에서 실패하면: 원인을 고친 커밋의 갱신 커밋으로 4-3·4-4를 되풀이한다. 자동 동기화는 그 가운데 하나가 AC-DEPLOY-022를 통과한 뒤에 켠다(plan.md M4 실패 경로).

### 모듈 4 — 보안 경계

#### REQ-DEPLOY-015 — 토큰 범위와 빌드 중 자격 증명 [Ubiquitous, State-driven, Unwanted]

`packages: write`는 게시 잡에만, `contents: write`는 이미지 갱신 잡에만 있어야 하고, CD 워크플로의 나머지 잡(`decide`)과 `ci.yml`의 모든 잡은 `contents: read`만 가져야 한다(shall). **While** 게시 잡이 이미지를 빌드하는 동안, 러너에는 레지스트리 자격 증명이 디스크에도, 빌드 단계가 볼 수 있는 환경 변수에도 없어야 한다(shall not). 이미지 갱신 잡은 의존성을 설치하거나 빌드하지 않아야 한다(shall not). CD 워크플로는 개인 접근 토큰과 저장소 비밀값을 쓰지 않아야 한다(shall not).

- 근거: U4, U7; plan.md D2·D3.
- 이 성질을 지키는 단계 배치: design.md §3.7의 자격 증명 배치 표, §6.2, DR-10.
- 대상 밖: `label-sync.yml`(이슈 라벨 쓰기 권한)은 이 SPEC이 바꾸지 않는 기존 워크플로이고 이 요구사항의 대상이 아니다.

#### REQ-DEPLOY-016 — 자체 실행기와 클러스터 자격 증명 없음 [Unwanted]

이 저장소의 어떤 워크플로도 자체 실행기에서 돌지 않아야 하고, GitHub에는 클러스터 자격 증명을, Argo CD에는 이 저장소를 읽기 위한 자격 증명을 두지 않아야 한다(shall not).

- 근거: U6; research.md §4.2.

#### REQ-DEPLOY-017 — AppProject 경계와 Pod Security [Ubiquitous, Unwanted]

AppProject `problem-notebook`은 출처를 이 저장소 하나로, 대상을 클러스터 안 `problem-notebook` 네임스페이스 하나로 제한하고, 네임스페이스 리소스는 Deployment·Service·Ingress·Job만 허용해야 한다(shall). AppProject는 클러스터 범위 리소스를 허용하지 않아야 한다(shall not). `problem-notebook` 네임스페이스는 Pod Security `restricted`를 강제해야 한다(shall).

- 근거: U12; plan.md D8; research.md §4.3·§6.4.
- 방법: 클러스터 범위 허용 목록은 비우고 거부 목록에 `group: '*'`, `kind: '*'`를 둔다(design.md §3.3·DR-11, §6 RR11).

#### REQ-DEPLOY-018 — 비밀값과 로그 [Unwanted]

Secret `problem-notebook`과 `ghcr-pull`은 Git에 들어가거나 Argo CD의 추적·삭제 대상이 되지 않아야 한다(shall not). CD 워크플로와 확인 Job은 비밀값, 토큰, 자격 증명, 컨테이너 로그 내용을 로그에 쓰지 않아야 하고, 자동화 단계는 Argo CD 관리자 비밀번호를 읽거나 출력하지 않아야 한다(shall not).

- 근거: plan.md D10·D15; research.md §6.5·§6.8.

### 모듈 5 — 확인·되돌리기·문서

#### REQ-DEPLOY-019 — 동기화 뒤 확인 [Event-driven, State-driven]

**When** 동기화한 리소스가 모두 Healthy가 되면, PostSync 확인 Job은 클러스터 안 `/api/healthz`와 `https://notebook.daeho.shop/api/healthz`가 200과 `ok`를, `https://notebook.daeho.shop/login`이 200을 돌려주는지 확인해야 한다(shall). **When** 그 확인 가운데 하나라도 정해진 다시 시도(design.md §3.5)를 다 쓴 뒤에도 기대와 다르면, 확인 Job은 0이 아닌 종료 코드로 끝나 동기화를 실패로 남겨야 한다(shall). **While** Application이 Synced·Healthy이면, 실행 중인 `notebook` 컨테이너의 이미지 digest는 Application의 `status.sync.revision`에 있는 `deploy/k3s/kustomization.yaml` 이미지 항목의 digest와 같아야 한다(shall).

- 근거: U10; plan.md D9; `proxy.ts:8`; `app/api/healthz/route.ts:5-12`.

#### REQ-DEPLOY-020 — 되돌리기 [Event-driven, Capability gate, Unwanted]

**When** 운영자가 갱신 커밋을 `git revert`해 `main`에 넣거나 `main`에서 도달할 수 있는 이전 코드 커밋으로 CD 워크플로를 수동 실행하면, 원하는 이미지는 그 이전 이미지가 되어야 한다(shall). **Where** `CD_ENABLED`가 `true`가 아니면, 되돌린 원하는 이미지는 다음 수동 실행 전까지 자동 실행으로 바뀌지 않아야 한다(shall not). **Where** Application의 자동 동기화가 켜져 있으면, Argo CD는 사람 손 없이 그 이미지로 동기화해야 한다(shall). **When** 수동 실행의 대상이 40자리 커밋이 아니거나, `main`에서 도달할 수 없거나, REQ-DEPLOY-007이 거절하는 커밋(이미지 항목만 바꾼 커밋, 부모 없는 커밋)이면, CD 워크플로는 아무것도 바꾸지 않고 실패해야 한다(shall).

- 근거: plan.md D5·D6, §B.8; design.md §5.2.
- 수동 실행의 빌드 소스: 게시 잡은 입력 `commit`의 트리를 빌드하고 존재 확인 스크립트는 `main`에서 읽으므로, 이 SPEC 병합 전의 코드 커밋도 대상이 된다(design.md §3.7·§3.9, 검사 규칙 `wf-source`, AC-DEPLOY-001).
- 유지 기간: 되돌린 원하는 이미지는 K1(`CD_ENABLED`)이 꺼져 있는 동안 유지된다. K1을 다시 켠 뒤 처음 기록되는 자동 갱신이나, 그 전의 수동 실행이 원하는 이미지를 바꾼다. 그래서 두 경로(R1 `git revert`, R2 고정 실행) 모두 K1을 먼저 끄고 끝나지 않은 CD 실행이 없을 때 시작하며, 원인을 고친 커밋이 `main`에 들어온 뒤에만 K1을 켠다(design.md §5.2).

#### REQ-DEPLOY-021 — 문서 정합 [Ubiquitous, Unwanted]

README의 k3s 배포 절, `tech.md` §2·§3.9·§4·§5·§7, `product.md`의 로드맵 6 행과 OI-02·OI-04·OI-05 행, `structure.md` §5, `problem-notebook-spec.md` §5(아래 "대상 절")는 각각 아래 "절별 내용"에 그 절의 몫으로 적은 내용을 담아야 한다(shall). 대상 절은 지금 상태를 말하는 문장에서 아래 운영 사실과 어긋나지 않아야 한다(shall not).

- 절별 내용(근거는 plan.md §I, 확인 명령은 AC-DEPLOY-025, 절과 명령 번호의 대응은 acceptance.md §3.1)
  - README의 k3s 배포 절: GitOps 흐름(병합 → CI → GHCR `ghcr.io/antam2010/problem-notebook` 게시 → `deploy/k3s/kustomization.yaml` 이미지 항목의 갱신 커밋 → Argo CD 동기화), 사용자 단계(패키지의 Manage Actions access에 이 저장소를 Write로 연결, 저장소 변수 `CD_ENABLED`), 관리자 초기 설정(네임스페이스, Secret `problem-notebook`·`ghcr-pull`, Pod Security `restricted` 라벨, `deploy/argocd/appproject.yaml`·`deploy/argocd/application.yaml` 적용), 두 스위치(K1 `CD_ENABLED`, K2 `spec.syncPolicy.automated` 지우기), 되돌리기(R1 `git revert`와 R2 고정 실행 `gh workflow run cd.yml`, 둘 다 `CD_ENABLED`를 `false`로 끄고 `gh run list --workflow cd.yml`로 끝나지 않은 CD 실행이 없음을 확인한 뒤 시작하는 절차), 비상 절차(kubectl `rollout undo`), 로컬 점검(`deploy/ci/check-manifests.sh`), 첫 계정 만들기(`scripts/create-user.mjs`).
  - `tech.md` §2: 로컬과 운영의 로그인은 이메일·비밀번호 방식이고 `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`를 쓰지 않는다.
  - `tech.md` §3.9: 지금의 결정(Argo CD GitOps, 매니페스트는 이 저장소 `deploy/k3s`의 kustomize, 게시는 GitHub 호스티드 워크플로, 이미지 반영은 `main`의 갱신 커밋)과, 이전 결정(server-mini2 kustomize, 자체 실행기, `v*` 태그 출시)이 대체되었다는 기록.
  - `tech.md` §4: `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD` 행이 없고, 운영 마이그레이션은 init 컨테이너(초기화 컨테이너)로 한다.
  - `tech.md` §5: 인증은 이메일·비밀번호 로그인과 세션이고, CI 권한 행에 `cd.yml`의 잡별 권한(`packages: write`는 게시 잡, `contents: write`는 갱신 잡, 나머지는 `contents: read`)이 있다.
  - `tech.md` §7: 현재 상태에 CD 워크플로(`cd.yml`)와 Argo CD가 있고, 목표의 Release·Deploy가 병합 뒤 게시 → 원하는 이미지의 갱신 커밋 → Argo CD 동기화다.
  - `product.md` 로드맵 6 행: CD 부분(Argo CD 배포)이 먼저 끝났고 워커·백업·로그 수집 등 나머지 범위가 남는다.
  - `product.md` OI-02 행: LiteLLM은 클러스터에 `ai/ai-gateway`로 있고 모델과 제공자는 미결이다. OI-04 행: 서비스 주소는 `notebook.daeho.shop`이다. OI-05 행: server-mini2 저장소 확보는 이 SPEC의 선행 조건이 아니게 되었다(문구 "선행 조건이 아니").
  - `structure.md` §5: `deploy/k3s`의 kustomize 구성(`kustomization.yaml`, `ingress.yaml`, 확인 Job `smoke-job.yaml`, `deploy.sh` 은퇴), `deploy/argocd`와 `deploy/ci`, 매니페스트는 이 저장소에 두고 Argo CD가 배포한다는 것.
  - `problem-notebook-spec.md` §5: 운영 배포는 Argo CD GitOps이고, 이미지 레지스트리는 비공개 GHCR 패키지 `ghcr.io/antam2010/problem-notebook`, 외부 접속 경로는 `notebook.daeho.shop`이며, 운영 PostgreSQL 접속 정보는 Secret `problem-notebook`의 `DATABASE_URL`로 전달하고(주소는 적지 않는다), Node.js 런타임의 로그인은 이메일·비밀번호다.

- 운영 사실(research.md §2·§3·§8): 로그인은 이메일·비밀번호 방식이고(세션 쿠키, 2026-12-05 앱 코드로 다시 확인, research.md §3), HTTP Basic과 `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD`는 쓰지 않는다. 서비스 주소는 `notebook.daeho.shop`이고, LiteLLM은 클러스터의 `ai/ai-gateway`이며, 이미지는 비공개 GHCR 패키지 `ghcr.io/antam2010/problem-notebook`에 있고, 배포 경로는 Argo CD 하나다(REQ-DEPLOY-009).
- 금지 범위: 대상 절 밖의 문장은 이 요구사항이 다루지 않는다(§7 "배포와 무관한 문서 절의 로그인 설명"). 대상 절 안에서도 `tech.md` §3.9의 대체된 결정 기록과, `대체`나 `은퇴`를 함께 적어 지난 결정이나 은퇴한 파일임을 밝힌 줄은 지금 상태를 말하는 문장이 아니다(AC-DEPLOY-025의 예외).
- 근거: research.md §2·§8; U3, U6.

## 5. 제약

1. 앱 코드(`app/`, `features/`, `runtime/`, `db/`, `drizzle-postgres/`), `Dockerfile`, `.dockerignore`, `scripts/migrate-postgres.mjs`, `package.json`, `package-lock.json`은 바꾸지 않는다. 이미지 라벨은 `docker build --label`로 붙이므로 Dockerfile을 고치지 않는다.
2. `ci.yml`의 기존 잡과 읽기 권한은 그대로 두고, 새 잡도 `contents: read`만 쓴다.
3. GitHub 쪽 자격 증명은 `GITHUB_TOKEN`뿐이다. PAT, 저장소 비밀값, 자체 실행기를 쓰지 않는다.
4. 클러스터 변경은 관리자 kubectl로 하고 단계마다 사용자 승인을 받는다. sudo가 필요한 단계는 없다. `argocd-cm`, `default` 프로젝트, `card` Application, 다른 네임스페이스는 바꾸지 않는다.
5. Secret 값과 Argo CD 관리자 비밀번호를 읽거나 출력하지 않는다.
6. 코드 주석과 커밋 메시지는 한국어로 쓴다. 워크플로의 잡·단계 이름은 짧은 영어로 쓴다(`ci.yml`·`label-sync.yml` 관례).
7. git: 기본 체크아웃에서 브랜치를 바꾸지 않고, 경로를 지정해 스테이징한다. 병합은 PR로 하고 강제 push를 하지 않는다.
8. 출력이 긴 명령은 파일로 돌리고 종료 코드와 끝부분만 인용한다.
9. 일정 추정을 쓰지 않는다.

## 6. 수용한 잔여 위험

| # | 위험 | 받아들이는 이유 | 지켜볼 곳 |
|---|---|---|---|
| RR1 | 병합은 곧 운영 배포다. 병합된 매니페스트로 Ingress 호스트를 바꿔 다른 앱 도메인에 끼어들 수도 있다 | U2의 의도다. 병합할 수 있는 사람은 소유자 한 명이고, AppProject가 대상·종류를 묶고 PSA가 특권 Pod를 막는다 | PR 검토 |
| RR2 | Argo CD 컨트롤러는 클러스터 전체 권한을 가진다(기본 설치). AppProject 경계는 그 정의만큼만 강하다 | 이미 설치된 Argo CD를 쓰기로 했다(U6). 정의는 `deploy-check`가 검사한다 | `deploy/argocd/` 변경 검토 |
| RR3 | Deployment를 바꿀 수 있는 쪽은 그 네임스페이스의 비밀값을 Pod에 붙일 수 있다 | 운영 앱이 그 비밀값을 써야 하므로 피할 수 없다. 이미지 허용 목록은 범위 밖이다 | — |
| RR4 | 배포 결과가 GitHub에 보이지 않는다 | 알림에는 GitHub App이나 PAT가 필요하다(범위 밖) | Argo CD 화면, kubectl 읽기 |
| RR5 | `main`에 봇 커밋이 병합마다 하나씩 붙는다. 앞으로 `main` 보호(PR 필수·상태 검사 필수)를 켜면 봇 push가 막힐 수 있다(개인 저장소는 우회 목록 불가) | G1의 대가다(U7). 보호를 켤 때 갱신 대상을 옮기거나 방식을 바꾼다 | 저장소 설정을 바꿀 때 |
| RR6 | `ghcr-pull` 자격 증명의 종류·만료를 모른다 | 값을 읽지 않는다. 만료되면 새 Pod가 이미지를 받지 못하고 이전 Pod가 남는다 | `ImagePullBackOff` |
| RR7 | 공개 주소 확인은 응답이 새 판에서 왔는지 직접 보지 못한다 | 앱이 판 정보를 내놓지 않는다(범위 밖). 복제본 1개와 롤아웃 완료로 갈음한다 | 확인 Job 결과 |
| RR8 | 스테이징 없이 운영에 바로 배포한다 | 개인 프로젝트 규모. 되돌리기 경로 네 가지가 있다 | — |
| RR9 | Argo CD 화면 NodePort가 인터넷에서 닿는지 모른다 | 이번 범위 밖이다 | 사용자 확인 |
| RR10 | 자동 동기화는 retry를 다 쓴 뒤 같은 커밋으로 다시 시도하지 않는다 | 실패한 동기화를 같은 커밋으로 다시 시작하지 않는다는 것은 문서에 있다("will not reattempt"). retry를 다 쓴 뒤에도 그렇다는 것과 다시 시도 횟수를 세는 방식은 문서가 설명하지 않아 전제 A13으로 두고 M4 4-7에서 확인한다. 다음 커밋이나 수동 동기화로 다시 시작한다 | Application `operationState` |
| RR11 | AppProject의 클러스터 범위 차단은 빈 허용 목록과 `group: '*'`, `kind: '*'` 거부 목록에 기댄다. 빈 허용 목록의 뜻과 거부 목록에서 `*`의 뜻은 모두 문서 문장에서의 추론이다(A6) | 두 장치가 모두 틀려야 뚫린다. `deploy/k3s`에는 클러스터 범위 리소스가 없고, 동기화 옵션도 그런 리소스를 만들지 않으며, 병합은 소유자만 한다 | `deploy/argocd/`·`deploy/k3s/` 변경 검토 |
| RR12 | `deploy/k3s`와 앱 코드를 함께 바꾼 PR은 두 번 동기화된다. Argo CD가 새 매니페스트를 이전 이미지로 먼저 동기화하고, 게시·갱신이 끝난 뒤 갱신 커밋으로 다시 동기화한다. 새 매니페스트가 새 코드에 기대면 그 사이에 새 Pod가 준비되지 못하거나 PostSync 확인이 실패해 `Failed`가 남을 수 있다. M4 연습은 이 경우를 지나지 않는다 | 병합마다 자동 배포하고(U2) 이미지는 게시 뒤의 갱신 커밋으로 기록하므로(U7) 매니페스트와 이미지는 다른 커밋으로 들어온다. 새 Pod가 준비되지 않으면 이전 Pod가 남고(A7), 중간 상태는 갱신 커밋의 동기화가 끝날 때까지다. 운영 지침: 매니페스트 변경과 코드 변경을 다른 PR로 나누거나, 나누지 않을 때는 중간 실패를 받아들인다(design.md §4) | PR 검토, Application `operationState` |

## 7. 제외 범위 (Out of Scope)

이 SPEC에서 만들지 않는 것이다.

### Out of Scope — `card`의 Argo CD 저장소 키

- `repo-server-mini2` 자격 증명 수리와 `card` Application의 Sync `Unknown` 해소.

### Out of Scope — 배포 알림

- argocd-notifications와 GitHub 커밋 상태 보고. GitHub App이나 PAT가 필요하다.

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

- REQ-DEPLOY-021의 대상 절 밖에 남은 HTTP Basic 관련 설명(2026-12-05 기준): `product.md`의 사용자 표와 기능 표(`:36`, `:65`), `structure.md` §3·§6(`:108`, `:247`), `tech.md` §3.6(`:121`)과 §10의 검증 기록(`:331`).

### Out of Scope — 이번에 하지 않는 강화

- 이미지 허용 목록(ValidatingAdmissionPolicy), GHCR 이미지 정리 정책, `main` 보호 규칙, Git 웹훅으로 동기화 앞당기기, 스테이징 환경, 버전 태그 출시, 앱의 판 정보 노출, 기반 이미지 digest 고정, 앱 코드 변경.
