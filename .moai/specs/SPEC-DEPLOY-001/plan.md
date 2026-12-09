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

# SPEC-DEPLOY-001 구현 계획

> - SPEC: SPEC-DEPLOY-001 · 등급 STRICT · Tier L(사용자 선택, U13) · 상태 `draft`
> - 작성: manager-spec, 2026-12-04. 요구사항의 기준 문서는 `spec.md`, 인수 기준은 `acceptance.md`, 구조와 객체 사양은 `design.md`다. 이 문서는 실행 순서, 단계별 주체, 위험, 파일 목록, 문서 정리, MX 태그 계획을 다룬다.
> - 근거 표기: "조사정리 §n"은 `research.md`의 절, "조사:n"은 `.moai/state/verify/4a2b11f7/cd-discovery.md`의 n행(git 제외, 이 PC의 작업 트리에만 있음. 파일 기록과 인용 대조는 조사정리 §2.8), 저장소 파일은 `path:line`이다.
> - 횟수 표기: "다시 시도 N번"은 첫 시도 뒤의 횟수이고, 합계가 필요한 곳에는 "모두 합쳐"를 함께 적는다(spec.md §2.3).
> - 일정 추정은 쓰지 않는다. 마일스톤은 순서와 우선순위로만 적는다.
> - 미결 표시는 없다. 두 차례 계획 검토에서 모두 정해졌다(§B.10).
> - 문서 순서: 바뀔 가능성이 컸던 결정(§B)을 먼저 두고, 실행 순서의 마일스톤(§C)과 기계적인 목록(§H 이후)을 뒤에 둔다.
> - 실행 주체 표시: **[코드]** run 단계 에이전트가 이 저장소에서 바꾸는 것, **[관리자]** 오케스트레이터가 단계마다 사용자 승인을 받은 뒤 mini-server-01에서 기존 관리자 kubectl로 하는 것(sudo 없음), **[사용자]** 사용자가 직접 하는 것(github.com 설정, PR 병합, Argo CD 화면), **[CD]** 완성된 워크플로가 하는 것, **[Argo CD]** 클러스터의 Argo CD가 하는 것.

## 개정 기록

| 판 | 날짜 | 내용 |
|---|---|---|
| 0.1.0 | 2026-12-04 | 첫 초안. mini-server-01의 자체 실행기가 kubectl로 배포하는 설계 |
| 0.2.0 | 2026-12-04 | 계획 검토 1회차(주석 1/6) 반영. 사용자 결정 U3 = A, U6 = Argo CD GitOps. 자체 실행기 설계를 걷어내고 Argo CD가 끌어오는 배포로 다시 썼다. 미결 두 개를 닫고 새 미결 하나(새 이미지 반영 방법)를 열었다 |
| 0.3.0 | 2026-12-04 | 계획 검토 2회차 승인. 이미지 반영을 G1으로 정해 미결을 닫았다. 세부 기본값 다섯 가지 확정, Tier L(사용자 선택). `spec.md`·`acceptance.md`·`design.md`·`spec-compact.md` 작성에 맞춰 요구사항·인수 기준 후보 절을 대응표로 바꾸고, 운영 연습을 M4에 넣고, mx_plan(§K)을 더했다 |
| 0.4.0 | 2026-12-04 | 계획 감사 1회차(review-1, FAIL 0.77)의 결함 D1~D17 반영. 빌드 전 존재 확인의 인증과 세 갈래를 정하고 `deploy/ci/image-exists.sh`를 더했다. 다시 시도 횟수 표기를 맞추고, 4-7 연습을 Deployment 메타데이터 변경으로 자동 동기화가 돌게 고치고, 첫 부모 기준 분류와 수동 실행의 이미지 항목만 바꾼 커밋 거절, AppProject 거부 목록, 고정 실행 전 K1 끄기, 갱신 대기 줄 `queue: max`, 전제 A10~A12를 더했다. 결함별 대응은 progress.md §E.1에 있다 |
| 0.5.0 | 2026-12-05 | 2회차 감사 전 보조 검토(FO-PLAN-2, `.moai/reports/plan-audit/SPEC-DEPLOY-001-lens-findings.md`)의 결함 35건 반영. 마일스톤 끝 조건을 그 마일스톤까지 나온 파일로 판정할 수 있게 `smoke-job.yaml`을 M1로 옮기고 검사 스크립트에 기대는 정적 판정을 M3로 모았다. 운영 객체의 관리자 대조(A2·A14)와 4-3의 다시 대조, AS-3의 특권 Pod dry-run, R1의 K1 끄기, 연습을 멈출 때의 복구, 감독 동기화 실패 경로, MX 판정 시점, 파일 수를 고쳤다. 결함별 대응은 progress.md §E.1에 있다 |
| 0.6.0 | 2026-12-05 | 계획 감사 2회차(review-2, PASS 0.91)와 교차 확인(crossval-2, DISAGREE)의 결함 D18~D20·D22~D25 반영. 4-7 뒤 연습 표지를 일부러 남긴다고 적고(D24), 남는 위험 범위를 RR1~RR12로 고치고(D23), MX-3의 토큰 문구를 YAML에 적어 넘기는 곳으로 좁혔다(D25). 나머지는 spec.md·design.md·acceptance.md에서 고쳤다. D21은 REQ-021을 다시 써야 해서 이번 판에서 뺐다. 결함별 대응은 progress.md §E.1에 있다 |
| 0.7.0 | 2026-12-05 | 교차 확인 3회차(crossval-3, DISAGREE)의 막는 결함 D29와 3회차 감사(review-3)의 선택 결함 D27만 반영했다(감사 3회 한도를 넘는 반영, 사용자 승인). MX-4에 `decide`의 두 조건 묶음을 이벤트 종류와 묶는다는 점을 적었다. 나머지는 spec.md·design.md·acceptance.md·research.md·spec-compact.md에서 고쳤다. 결함별 대응은 progress.md §E.1에 있다 |
| 0.8.0 | 2026-12-05 | run 진입 계획 감사(review-4, FAIL 0.89, STOP)의 막는 결함 D31과 선택 결함 D32·D33만 반영했다(감사 3회 한도를 넘는 반영, 사용자 승인). M2에 `decide`의 대상 커밋 출처, 게시 잡의 두 checkout, `decide`·`bump`의 전체 이력과 기록된 커밋을 풀 수 없을 때의 시험을 넣고, AC-DEPLOY-005의 정적 부분을 M3 끝 조건에 넣었으며, 확인 코드 시험을 열네 번으로 고쳤다. 나머지는 spec.md·design.md·acceptance.md·research.md·spec-compact.md에서 고쳤다. 결함별 대응은 progress.md §E.1에 있다 |
| 0.11.0 | 2026-12-09 | sync 단계 정정(spec.md 0.11.0과 같은 판 번호). 화면 접속 안내(§B.6, US-3)를 M4 4-2의 관찰대로 고쳤다. HTTPS NodePort는 연결이 끊기므로 HTTP NodePort를 쓰고, 터널 목적지는 접속 지점의 `localhost`가 아니라 클러스터 노드 주소다. §I 끝에 절별 내용의 기준이 REQ-DEPLOY-021과 AC-DEPLOY-025 20~28번이라는 줄을 더했다(D21). 나머지 정정(D21, AC-DEPLOY-013 ㉮)은 spec.md·acceptance.md·spec-compact.md에서 했다 |

## §A 맥락

### A.1 목표

PR이 `main`에 병합되고 CI가 통과하면 이미지를 GHCR에 올리고, 그 이미지를 Git의 원하는 상태(`deploy/k3s`)로 기록하고, 이미 설치된 Argo CD가 그 상태를 끌어와 k3s Deployment `problem-notebook`을 바꾼다. 저장소는 공개로 두고 자체 실행기는 쓰지 않는다. CD의 첫 배포는 최신 `main`이다.

### A.2 지금 상태

| 항목 | 상태 | 근거 |
|---|---|---|
| 배포 방식 | 손으로 적용, rollout revision 9, Argo CD 추적 없음 | 조사:49-51 |
| 운영 이미지 | `ghcr.io/antam2010/problem-notebook:f3caf2b` | 조사:35 |
| 저장소 매니페스트 | 일반 YAML, `imagePullSecrets` 없음, Ingress 없음 | 조사:79-82 |
| GHCR | 비공개, 저장소와 연결되지 않아 `GITHUB_TOKEN`으로 못 올린다 | 조사:92-97 |
| Argo CD | v3.6.3, 구성 요소 모두 정상. AppProject는 `default`뿐. 추적 방식 설정 없음(v3 기본값). Image Updater 없음. 화면은 NodePort | 조사:144-154 |
| 저장소 설정 | 공개, `main` 보호 없음, 기본 토큰 `read` | 조사:136-138 |
| 첫 배포의 변경 | 18커밋, 화면·도우미 코드뿐. 스키마·의존성·빌드 입력·매니페스트·환경 변수 변화 없음 | 조사정리 §2.4 |
| CI | `ci.yml`, 읽기 권한만 쓰고 레지스트리에 올리지 않는다 | `.github/workflows/ci.yml:9`, `:22-23` |

### A.3 결정 요약

전체 목록과 시점은 spec.md §2.1에 있다.

| # | 결정 |
|---|---|
| U1 | CD를 먼저 만들고 첫 CD 배포가 최신 `main`을 배포한다 |
| U2 | 병합마다 CI 통과 뒤 자동 배포. 태그 방식이 아니다 |
| U3 | 매니페스트는 이 저장소 `deploy/k3s/` |
| U4 | 게시는 `GITHUB_TOKEN`(`packages: write`)만, PAT 없음 |
| U5 | (대체됨) |
| U6 | Argo CD가 끌어오는 GitOps, 저장소 공개 유지, 자체 실행기 없음 |
| D13 | 첫 배포는 자동 동기화 없이 시작해 수동 동기화와 확인 뒤 자동 동기화를 켠다 |
| U7 | 이미지 반영은 G1 |
| U8 | 자동 동기화: selfHeal 켬, prune 끔, retry 3번 |
| U9 | `deploy.sh` 은퇴, 비상 절차는 README |
| U10 | PostSync 확인 Job, 첫 배포에는 오케스트레이터 확인을 더함 |
| U11 | `CD_ENABLED`는 병합 전에 켠다 |
| U12 | AppProject 허용 목록에 ReplicaSet·Pod를 넣지 않는다 |
| U13 | Tier L |

### A.4 등급과 Tier

- 등급 STRICT. 운영 배포 경로, 클러스터의 Argo CD 객체, 공유 클러스터의 권한 경계를 바꾼다(`.claude/rules/moai/workflow/task-grading.md`).
- Tier L. 사용자가 권장했던 M 대신 L을 골랐다(U13).
  - 산출물: `spec.md`, `plan.md`, `acceptance.md`, `design.md`, `research.md`에 `spec-compact.md`, `interview.md`, `progress.md`.
  - plan-auditor 통과 기준 0.85, 요구사항·인수 기준 한도 각 25개. 최종은 요구사항 21개, 인수 기준 25개다.
- 파일 규모: 구현 파일 14~15개(새 파일 11~12, 수정 2, 삭제 1). sync 단계 문서 6개를 더하면 20~21개다. 줄 수는 약 550~720줄로 잡았으나, 0.5.0에서 검사 규칙마다 위반 사례 시험을 두게 되어 시험 코드만큼 늘 수 있다. 0.4.0에서 빌드 전 존재 확인 스크립트(`deploy/ci/image-exists.sh`)와 그 시험이 늘었다.
- 개발 방식은 `quality.yaml`의 `ddd`다. 매니페스트는 지금 `deploy.sh --render` 출력을 기준선으로 고정한 뒤 kustomize로 옮기고(DDD), 새 스크립트는 `cycle_type: tdd`로 위임한다(`tech.md:163`).

### A.5 흐름

design.md §1.2에 단계별 입력·출력·실패가 있다. 요약하면 병합(M) → CI 통과 → `decide` → `publish`(`sha-<M>`) → `bump`(갱신 커밋 B, 워크플로를 다시 부르지 않음) → Argo CD가 3분 안에 동기화 → 롤아웃 → PostSync 확인이다.

### A.6 마일스톤 개요 (실행 순서)

| # | 내용 | 주된 실행 주체 |
|---|---|---|
| M1 | kustomize 전환(확인 Job 포함), 운영 객체와 정합, `deploy.sh` 은퇴 | [코드], [관리자·읽기] |
| M2 | CD 워크플로(`decide`·`publish`·`bump`)와 갱신·존재 확인 스크립트 | [코드], [사용자] 패키지 권한·스위치 |
| M3 | Argo CD 객체, 검사 스크립트와 배포 검사 CI, PSA 라벨 | [코드], [관리자] |
| M4 | 운영 전환: 첫 감독 배포, 자동 동기화 켜기, 운영 연습 | [사용자], [관리자], [CD], [Argo CD] |
| M5 | 문서 정리(sync 단계) | manager-docs |

## §B 결정

### B.1 새 이미지 반영 방법 — G1로 결정 (2회차)

| # | 방법 | 판단 |
|---|---|---|
| G1 | 게시 뒤 GitHub 호스티드 잡이 `kustomization.yaml`의 이미지 항목을 고쳐 `main`에 커밋 | **채택(U7)** |
| G2 | Argo CD Image Updater 설치 | 채택하지 않음. v3.6.3 호환이 확인되지 않았고, GHCR 비밀값 사본이 필요하며, 기본 쓰기 방식은 원하는 이미지를 Git에 남기지 않는다 |
| G3 | server-mini2를 설정 저장소로 | 채택하지 않음. A 결정과 다르고, `repo-server-mini2` 키 수리와 교차 저장소 쓰기 자격 증명이 필요하다 |

결정 이유:
1. 원하는 상태가 통째로 Git에 남아, 언제 무엇이 배포됐는지 커밋으로 보이고 `git revert`로 되돌린다.
2. 클러스터에 새 구성 요소를 들이지 않는다.
3. 새 자격 증명이 없다. 잡 하나에만 `GITHUB_TOKEN`의 `contents: write`를 준다.
4. 게시 잡의 digest를 그대로 기록하므로 "가장 최근 빌드"를 추측하지 않는다.
5. `GITHUB_TOKEN`으로 만든 이벤트는 새 워크플로 실행을 만들지 않으므로(GitHub 문서) Argo CD 권장 사항이 걱정하는 루프가 생기지 않는다.

받아들인 비용: 병합마다 봇 커밋 하나, `main` 보호를 켤 때의 제약(개인 저장소는 우회 목록 불가), 설정 저장소 분리 권장 사항과의 차이. 근거와 출처는 조사정리 §6.3, 결정 기록은 design.md §7 DR-3이다.

### B.2 Argo CD 객체와 동기화 정책 (결정)

- AppProject와 Application은 `deploy/argocd/`에 두고 관리자가 적용한다. Argo CD는 이 두 객체를 스스로 관리하지 않는다. 필드는 design.md §3.3·§3.4에 있다.
- AppProject: 출처는 이 저장소 하나, 대상은 클러스터 안 `problem-notebook` 하나, 클러스터 범위 리소스 없음(빈 허용 목록과 `group: '*'`, `kind: '*'` 거부 목록, design.md DR-11), 네임스페이스 종류는 Deployment·Service·Ingress·Job. ReplicaSet·Pod는 넣지 않는다(U12). 그래서 화면 트리에서 자식 리소스가 빠진다.
- Application: 처음에는 자동 동기화가 없다. 첫 배포 확인 뒤 `selfHeal: true`, `prune: false`, retry(첫 시도 뒤 3번 다시 시도, `limit: 3`, 30초에서 두 배씩, 최대 5분)를 켠다(U8). `syncOptions`는 쓰지 않는다. 검사 스크립트는 이 두 상태만 받는다(design.md §3.4).
  - prune을 끄는 이유: `kustomization.yaml` 실수 하나로 운영 리소스가 지워지지 않게 한다.
  - selfHeal을 켜는 이유: Git이 늘 운영을 설명하게 한다. 비상 때는 먼저 자동 동기화를 끈다(K2).
  - retry를 두는 이유: 자동 동기화는 같은 커밋으로 실패한 동기화를 다시 시도하지 않는다(문서). 일시 장애를 흡수한다. 다시 시도를 세는 방식과 다 쓴 뒤의 동작은 spec.md A13이다.
- 저장소 접근에는 자격 증명이 없다(공개 HTTPS).

### B.3 운영 객체 입양

1. M1에서 매니페스트를 운영과 맞춘다(`imagePullSecrets: ghcr-pull`, Ingress, AS-1에서 드러난 차이).
2. Application이 생기기 전에 `kubectl kustomize deploy/k3s`의 결과를 `kubectl diff`(서버 dry-run)로 운영과 비교한다. 이미지 표기와 새 확인 Job 말고 차이가 없어야 한다. `kubectl diff`가 보여 주지 않는 손으로 덧붙인 필드는 `metadata.managedFields`의 관리자 대조로 찾는다(spec.md A2·A14).
3. Application은 SPEC 변경이 `main`에 병합된 뒤에 만든다. 병합 전의 `main`에는 이미지 자리 표시만 있는 일반 YAML이 있어, 잘못 동기화하면 운영이 깨진다.
4. Application을 자동 동기화 없이 만든 뒤 리소스별 상태를 보고, 이미지·확인 Job·추적 표지 말고 차이가 없을 때만 수동 동기화한다. 동기화하기 전에 그 리비전의 렌더로 diff와 관리자 대조를 다시 한다(4-3).
5. 추적은 v3 기본값인 annotation(`argocd.argoproj.io/tracking-id`)이다. Secret 두 개는 Git 밖에 두고, 어느 Application에도 속하지 않으므로 추적·삭제되지 않는다(조사정리 §6.5, AC-DEPLOY-020으로 확인).

### B.4 kustomize 전환과 `deploy.sh` 은퇴 (결정)

- `deploy/k3s/kustomization.yaml`이 리소스 네 개를 묶고 이미지 항목 하나로 이미지를 고정한다(design.md §3.1·§3.2). 병합 때 이미지 항목은 운영 이미지 `f3caf2b`와 그 digest이고, 첫 갱신 커밋이 `sha-<M>`으로 바꾼다.
- `deploy.sh`는 삭제한다(U9). selfHeal이 손 적용을 되돌리고, 렌더·적용·롤아웃 확인은 kustomize와 Argo CD가 맡으며, `:latest` 거부는 CI 배포 검사로 옮긴다.
- 비상 절차는 README에 kubectl 명령으로 적는다(design.md §5.3).

### B.5 동기화 뒤 확인 (결정)

- 상시: PostSync 확인 Job(design.md §3.5). 앱 이미지를 같은 digest로 쓰고, 비밀값과 서비스 계정 토큰 없이 PSA `restricted`를 지킨다. 실패하면 동기화가 실패로 남는다.
- 첫 배포: 오케스트레이터가 ssh로 관리자 kubectl 읽기(Synced·Healthy, Pod `imageID`, rollout 이력)와 PC의 `curl`로 한 번 더 확인한다(U10).
- 확인 Job의 Pod 라벨은 Service 선택자와 겹치지 않게 한다(겹치면 확인 Pod가 트래픽을 받을 수 있다).
- Pod에서 공개 주소로 나가는 경로가 막혀 있으면(spec.md A5), 공개 주소 확인을 오케스트레이터 확인으로 옮기는 주석 회차를 연다.

### B.6 보이기

- Argo CD 화면은 사용자가 ssh 터널로 `argocd-server`의 HTTP NodePort를 자기 PC로 가져와 브라우저로 연다. 터널의 목적지는 접속 지점의 `localhost`가 아니라 클러스터 노드의 주소다. HTTPS NodePort는 연결이 끊기고 HTTP NodePort는 200을 돌려준다. 처음 안내대로 `localhost`의 HTTPS 포트를 목적지로 두면 `Connection refused`가 난다(M4 4-2 US-3에서 확인, progress.md). 접속 지점, 계정, 주소, 포트 번호는 공개 저장소라 적지 않는다. 관리자 비밀번호는 사용자만 다룬다.
- 오케스트레이터는 화면 대신 kubectl로 Application 상태를 읽는다(design.md §8).
- GitHub 쪽에는 갱신 커밋까지만 보인다. 배포 결과 알림(argocd-notifications)은 범위 밖이다.

### B.7 스위치

| # | 스위치 | 끄면 | 누가 바꾸나 |
|---|---|---|---|
| K1 | 저장소 변수 `CD_ENABLED`(`true`일 때만 자동 실행에서 이미지 갱신) | 새 이미지가 원하는 상태로 가지 않는다. 게시는 계속되고, 다른 매니페스트 변경은 Argo CD가 계속 동기화한다. 수동 실행은 스위치와 관계없다. 되돌리기(R1·R2) 전에는 먼저 끈다(design.md §5.2) | [사용자] github.com |
| K2 | Application 자동 동기화 끄기(`automated`와 `retry`를 지워 design.md §3.4의 처음 상태로) | Argo CD가 클러스터를 바꾸지 않고 selfHeal도 멈춘다 | [관리자] kubectl, `deploy/argocd/application.yaml`도 함께 맞춘다 |

`CD_ENABLED`는 병합 전에 켠다(U11). 첫 배포의 실제 문은 자동 동기화가 꺼진 Application이다.

### B.8 되돌리기

R1 갱신 커밋 `git revert`, R2 이전 코드 커밋으로 수동 실행, R3 문제 코드의 병합 커밋 revert, R4 비상(K2 뒤 `kubectl rollout undo`). R1과 R2는 먼저 K1을 끄고 끝나지 않은 CD 실행이 없을 때 시작하며, 되돌린 이미지는 K1이 꺼져 있는 동안 유지된다. 속도와 조건, R1·R2의 절차는 design.md §5.2에 있다. 자동으로 되돌리지는 않는다.

### B.9 설계 기본값 (확정)

| # | 기본값 | 근거 |
|---|---|---|
| D1 | `.github/workflows/cd.yml`(이름 `CD`)이 CI 완료(`workflow_run`, CI 이름 `CI`)와 수동 실행(`workflow_dispatch`, `main`에서만, 입력 `commit`)으로 돈다. 자동 실행 조건은 결론 `success`, 이벤트 `push`, 브랜치 `main`, head 저장소 = 이 저장소 | 조사정리 §6.1 |
| D2 | 태그는 `sha-<40자리>` 하나. 빌드 앞 단계에서 `GITHUB_TOKEN`으로 받은 bearer 토큰으로 매니페스트를 `HEAD`로 묻는다. 200이면 digest 재사용, 404면 빌드, 그 밖이면 실패. 빌드는 `docker build` 안이고, 빌드 중 러너에 레지스트리 자격 증명이 없다(checkout `persist-credentials: false`, 로그인은 빌드 뒤). OCI 라벨은 `docker build --label`로 붙인다 | 조사정리 §6.2·§6.12, design.md DR-10 |
| D3 | 갱신 잡이 `deploy/ci/bump-image.sh`로 이미지 항목을 고쳐 `main`에 커밋한다. `contents: write`는 이 잡에만. 갱신 잡의 동시성 그룹은 하나이고 취소하지 않으며 `queue: max`로 대기를 밀어내지 않는다 | U7, design.md DR-12 |
| D4 | 스위치 K1과 K2 | §B.7 |
| D5 | 자동으로 되돌리지 않는다. 되돌리기 경로는 R1~R4 | §B.8 |
| D6 | 순서 보호: 자동 갱신 대상이 기록된 커밋의 조상이면 건너뛴다. 수동 실행은 순서 보호를 받지 않되 형식, `origin/main` 도달, 이미지 항목만 바꾼 커밋이 아님을 확인한다 | 조사정리 §6.11 |
| D7 | Argo CD 객체는 `deploy/argocd/`, 관리자 적용. 처음에는 자동 동기화 없음, 켠 뒤 selfHeal 켬·prune 끔·retry 3번(첫 시도 뒤 다시 시도 횟수) | U8 |
| D8 | AppProject(출처 하나, 대상 하나, 클러스터 리소스 없음 — 빈 허용 목록과 `*`/`*` 거부 목록, 종류 네 개, ReplicaSet·Pod 없음)와 네임스페이스 PSA `enforce: restricted` | U12, design.md DR-11 |
| D9 | PostSync 확인 Job, 첫 배포에는 오케스트레이터 확인 | U10 |
| D10 | 출력은 상태 줄만. 값·토큰·자격 증명·컨테이너 로그를 쓰지 않고 셸 추적을 켜지 않는다 | `dongle-deploy.sh:23-27` |
| D11 | 이미지 항목만 바꾼 커밋(첫 부모와의 차이로 판정)은 자동이면 게시도 갱신도 하지 않고, 수동이면 그 이미지를 만든 코드 커밋을 고르라고 알리며 거절한다. 부모가 없는 커밋은 두 모드 모두 거절한다 | §B.1 |
| D12 | 마이그레이션은 init 컨테이너가 advisory lock을 잡고 돌린다 | `tech.md:206-210` |
| D13 | 첫 배포: 병합 전 `CD_ENABLED=true` → 병합으로 게시·갱신 커밋 → Application 생성(자동 동기화 없음) → 차이 확인 → 수동 동기화 → 확인 → 자동 동기화 켜기. 감독 동기화가 AC-DEPLOY-022를 통과할 때까지 자동 동기화를 켜지 않는다 | U1, U11 |
| D14 | `ci.yml`에 읽기 전용 `deploy-check` 잡 | REQ-INFRA-011 유지 |
| D15 | 입양: 매니페스트를 운영과 맞추고 첫 동기화 전에 diff와 관리자 대조 | §B.3 |
| D16 | kustomize 전환, `deploy.sh` 은퇴 | U9 |

### B.10 결정 기록

- 1회차(주석 1/6): 공개 저장소와 자체 실행기 → Argo CD GitOps(U6). 매니페스트 위치 → A(U3). 실행기 계정 → 대체(U5). 첫 배포 방식을 GitOps에 맞춤(D13).
- 2회차: 새 이미지 반영 → G1(U7). 자동 동기화 설정(U8), `deploy.sh` 은퇴(U9), 확인 방식(U10), `CD_ENABLED` 켜는 때(U11), 허용 목록(U12), Tier L(U13).

### B.11 남은 질문

없다. run 단계에서 확인할 전제는 spec.md §2.2(A1~A14)에 있고, 틀리면 할 일도 거기에 적었다. A6은 거부 목록을 더해 확인하지 않기로 했고(spec.md RR11), A10~A12는 계획 감사 1회차 반영 때, A13·A14는 보조 검토 반영 때 더했다.

## §C 마일스톤 (실행 순서)

마일스톤의 끝 조건은 acceptance.md의 인수 기준으로 판정한다(§F). 끝 조건은 그 마일스톤까지 나온 파일만으로 판정할 수 있게 나눴다. 병합은 지금까지처럼 PR로 한다(#1~#7).

### M1 — kustomize 전환과 운영 객체 정합 (우선순위 높음)

- [관리자·읽기] AS-0: `kubectl auth can-i`로 관리자 쓰기 권한 확인(spec.md A1).
- [관리자·읽기] AS-1: 운영 Deployment·Service·Ingress YAML을 `--show-managed-fields`로 받는다(대조에서 상태 칸은 뺀다). last-applied의 `imagePullSecrets`, 배포 전략(`spec.strategy`, A7), `revisionHistoryLimit`, 실행 중 Pod의 `imageID`(`f3caf2b`의 digest)도 읽는다.
- [코드] 지금 `deploy.sh --render` 출력을 기준선으로 저장한다(DDD 고정).
- [코드] `kustomization.yaml`(이미지 항목 = `f3caf2b`와 그 digest), `deployment.yaml`에 `imagePullSecrets`와 AS-1의 차이, `ingress.yaml`, `smoke-job.yaml`(확인 코드 포함. kustomization이 묶는 리소스라 M1에 둔다), `deploy.sh` 삭제.
- [코드] `kubectl kustomize deploy/k3s` 결과를 기준선과 비교한다. 렌더 형식을 기록한다(spec.md A3).
- [관리자·읽기] AS-2: 렌더 결과의 `kubectl diff`와 `managedFields` 관리자 대조(spec.md A2·A14).
- 끝 조건: AC-DEPLOY-008의 렌더 부분(렌더 성공, 이미지 세 개 고정, 확인 Job 라벨), AC-DEPLOY-009, AC-DEPLOY-010의 M1 부분(AS-1·AS-2, 렌더의 `imagePullSecrets` 두 줄).

### M2 — CD 워크플로와 갱신 스크립트 (우선순위 높음)

- [코드] `cd.yml`: 트리거와 `decide`·`publish`·`bump` 잡(design.md §3.7), `decide`의 대상 커밋 출처와 게시 잡의 두 checkout(빌드 소스는 대상 커밋, 스크립트는 `main`), `decide`·`bump`의 전체 이력(design.md §3.7 "잡이 읽는 커밋과 이력"), 게시 잡의 자격 증명 배치와 커밋별 게시 동시성, 갱신 잡의 `queue: max`, 스위치 K1.
- [코드] `deploy/ci/image-exists.sh`와 시험: 있음(200), 없음(404), 오류(매니페스트 401·403·429·500, 토큰 발급 401, 닫힌 포트), 파일·`GITHUB_ENV`·`curl` 인자·출력에 토큰을 남기지 않음.
- [코드] `deploy/ci/bump-image.sh`(`classify`·`apply`)와 시험: 형식 오류, 도달 불가, 부모 없는 커밋, 이미지 항목만 바뀐 커밋(단일 부모와 병합 커밋, 자동은 건너뜀·수동은 거절), 다른 파일도 바꾼 병합 커밋, 조상, 같음, 자손, push 한 번 거절 뒤 성공, 처음 세 push 거절 뒤 네 번째 성공, 네 push 모두 거절(첫 시도와 다시 시도 3번), 옛 7자리 기록, 기록된 커밋을 풀 수 없음(종료 코드 1).
- [사용자·github.com] US-1(패키지 Actions 쓰기 권한), US-2(`CD_ENABLED=true`). 둘 다 병합 전.
- 끝 조건: 스크립트 시험 부분. AC-DEPLOY-003(`image-exists.sh` 여덟 경우), AC-DEPLOY-005(`apply` 시험), AC-DEPLOY-006(push 세 경우), AC-DEPLOY-007(`classify` 시험), AC-DEPLOY-017(`image-exists.sh` 격리 시험), AC-DEPLOY-024(잘못된 수동 입력 넷). 검사 스크립트가 있어야 하는 정적 부분은 M3 끝 조건이다.

### M3 — Argo CD 객체, 검사 스크립트, 배포 검사 (우선순위 높음, M1·M2 뒤)

- [코드] `deploy/argocd/appproject.yaml`(빈 클러스터 허용 목록과 `*`/`*` 거부 목록), `deploy/argocd/application.yaml`(자동 동기화 없음), `deploy/ci/check-manifests.sh`(design.md §3.8의 규칙)와 시험(규칙마다 위반 사례, 정상 사례, 확인 코드 시험 열네 번), `ci.yml`의 `deploy-check` 잡(첫 단계에서 도구 확인, spec.md A9).
- [관리자·변경] AS-3: PSA 라벨을 서버 dry-run으로 확인한 뒤 적용하고, 적용 뒤 특권 Pod 매니페스트를 서버 dry-run으로 보내 거절되는지 본다.
- 끝 조건: AC-DEPLOY-008 전체, 검사 스크립트로 보는 1단계 부분(AC-DEPLOY-001·002·003·005·006·007·013·014·017·018), AC-DEPLOY-011·019·020·021·023의 1단계 부분.

### M4 — 운영 전환 (우선순위 높음, M1~M3 뒤)

| 단계 | 내용 | 주체 | 인수 기준 |
|---|---|---|---|
| 4-1 | SPEC PR 병합(M). CD가 `sha-<M>`을 게시하고 갱신 커밋 B를 남긴다. B에 워크플로 실행이 없는지 읽는다. 첫 CD 실행이 검증 오류 없이 만들어졌는지(A12)와 게시 잡의 존재 확인 줄이 HTTP 404·`exists=false`인지(A11)를 기록한다. 레지스트리에 처음 닿는 단계다 | [사용자], [CD], 오케스트레이터 읽기 | AC-001, 003, 004, 007 |
| 4-2 | AS-4: AppProject와 Application 적용(자동 동기화 없음). 적용 전에 저장소 자격 증명 Secret 이름 목록과 `repo-creds` Secret 줄 수를, 적용 뒤에 Application의 동기화 상태와 조건을 기록한다(A4, 비밀값은 읽지 않음). 사용자가 Argo CD 화면의 저장소 목록에 이 저장소 주소의 항목이 없는지 본다(US-3) | [관리자], [사용자] 화면 | AC-011, 019, 018 |
| 4-3 | AS-5: 동기화 전 상태와 리소스별 차이 확인. 확인 Job이 `.status.resources`에 있는지, 있으면 동기화 상태 값이 무엇인지 기록(A10). Secret 두 개의 uid·resourceVersion 기록. 감독 동기화가 적용할 리비전(처음에는 B)의 렌더로 `kubectl diff`와 관리자 대조를 다시 한다(A2). K2 연습(Service 라벨을 바꿔도 되돌려지지 않음, 뒤에 손으로 복구) | [관리자] | AC-015, 016(앞부분), 010(다시 대조), 020(기록) |
| 4-4 | AS-6 수동 동기화 → AS-7 확인(Synced·Healthy·리비전 B·Succeeded, 확인 Job, Pod `imageID`, revision 10, PC의 `curl`) | [관리자] 또는 [사용자] 화면 | AC-016, 022, 010, 020 |
| 4-5 | `application.yaml`에 자동 동기화를 더한 PR(`retry.limit` 3, 그 PR의 CI에서 `deploy-check` 통과, 그 PR의 CI 뒤 CD가 돌지 않음을 관찰) → 병합(M2, CD가 B2) → AS-8 적용 → Argo CD가 B2를 스스로 동기화 → selfHeal 연습(Service 라벨) | [사용자], [관리자], [Argo CD] | AC-012, 013(2단계 앞부분), 002, 020 |
| 4-6 | 되돌리기 연습(R1·R2 모두 design.md §5.2 절차): `CD_ENABLED=false` → 끝나지 않은 CD 실행이 없음을 기록 → `git revert B2` PR 병합(R, 첫 부모 기준으로 이미지 항목만 바꾼 병합 커밋) → Argo CD가 I1로 → 끝나지 않은 CD 실행이 없음을 다시 기록 → 수동 실행 `commit=M2`(M2 존재 확인 줄 HTTP 200·`exists=true`, A11) → I2로 복귀. `CD_ENABLED`는 4-7이 끝나거나 멈출 때까지 꺼 둔다 | [사용자], 승인 뒤 오케스트레이터 | AC-024, 003 |
| 4-7 | 스위치·실패 연습(`CD_ENABLED=false`는 4-6부터 이어짐): 커밋 X 병합. X는 확인 Job의 공개 확인 경로를 없는 경로로 바꾸고, Deployment 객체 자체의 `metadata.annotations`에 연습 표지를 더한다(Pod 템플릿은 건드리지 않는다). 그래서 앱이 `OutOfSync`가 되고 자동 동기화가 retry 정책으로 돈다 → 자동 operation이 `retryCount` 3으로 `Failed`가 되는지 관찰(A13) → 커밋 Y 병합(확인 경로를 되돌리고 연습 표지 값을 바꾼다) → 자동 operation 성공 → `CD_ENABLED=true`. X 병합 뒤 10분 안에 자동 operation이 시작되지 않으면 연습을 멈춘다. 멈춰도 Y를 병합해 확인 경로를 되돌리고 `CD_ENABLED=true`로 되돌린 뒤 미확인으로 기록한다. 수동 동기화로 대신하지 않는다. 연습 표지(Y 뒤 값 `y`)는 일부러 남긴다. 표지는 Pod 템플릿(`spec.template`) 밖에 있어 Pod를 다시 띄우지 않고(AC-DEPLOY-013이 X·Y 동안 Pod uid와 rollout revision으로 확인한다), 지우려면 운영 배포를 한 번 더 해야 하기 때문이다(지우는 PR도 병합되면 게시·갱신·동기화를 거친다). 표지는 다음에 `deploy/k3s/deployment.yaml`을 고치는 PR에서 함께 지운다 | [사용자], [관리자] 읽기 | AC-013, 014, 023 |
| 4-8 | 운영 전환 동안의 CD 로그와 확인 Job 로그, 증거 폴더 점검. 저장소 자격 증명 Secret 이름 목록을 다시 읽어 비교 | 오케스트레이터 | AC-021, 018 |

- 연습은 모두 사용자 승인 뒤에 한다. 워크로드를 바꾸지 않는 방식(라벨, 확인 경로, Deployment 메타데이터의 주석)이거나 되돌릴 수 있는 방식(revert, 수동 실행)만 쓴다. 메타데이터 주석은 Pod 템플릿이 아니라서 Pod를 다시 띄우지 않을 것으로 보며, AC-DEPLOY-013이 Pod uid와 rollout revision으로 확인한다.
- 실패하면:
  - 4-2·4-3에서 멈추면 클러스터 워크로드는 그대로다.
  - 4-4의 감독 동기화가 AC-DEPLOY-022를 통과하지 못하면 자동 동기화를 켜지 않는다(REQ-DEPLOY-014). 새 Pod가 준비되지 않았다면 이전 Pod가 남는다(A7). 관리자가 `kubectl rollout undo`로 `f3caf2b`로 돌리고, R1 절차(design.md §5.2: K1 끄기, 끝나지 않은 CD 실행 없음 확인, 갱신 커밋 revert)로 `main`의 이미지 항목을 운영과 맞춘 뒤 원인을 고친다.
  - 원인을 고친 커밋은 수동 실행(고정)으로 기록하거나 K1을 켠 뒤의 병합으로 기록한다. 그 갱신 커밋으로 4-3(동기화 전 상태 기록과 다시 대조)과 4-4(감독 동기화)를 되풀이하고, 그 감독 동기화가 AC-DEPLOY-022를 통과한 뒤에 4-5로 간다. AC-DEPLOY-016·022의 B는 통과한 감독 동기화의 갱신 커밋이다(acceptance.md §1).

### M5 — 문서 정리 (sync 단계, manager-docs)

- §I의 목록을 고친다. 끝 조건은 AC-DEPLOY-025다. CHANGELOG는 manager-docs가 쓴다.

## §D 사용자 단계와 관리자 단계

sudo가 필요한 단계는 없다. 서버 호스트의 파일·사용자·서비스를 만들거나 고치지 않고, 클러스터 변경은 모두 관리자의 기존 kubectl(조사:20)로 하며, 저장소와 패키지 설정은 github.com에서 한다.

### D.1 사용자 단계

- **US-1 (병합 전)**: github.com 프로필 → Packages → `problem-notebook` → Package settings → Manage Actions access → Add repository → `antam2010/problem-notebook` → Role: Write. 이미 올린 패키지를 나중에 연결하면 기존 권한이 그대로 남는다(문서).
- **US-2 (병합 전)**: 저장소 Settings → Secrets and variables → Actions → Variables → New repository variable → 이름 `CD_ENABLED`, 값 `true`.
- **US-3 (4-2에서 필요, 그 밖에는 선택)**: Argo CD 화면을 ssh 터널로 열어(목적지는 클러스터 노드 주소의 HTTP NodePort, §B.6) diff와 동기화 결과를 본다. 관리자 비밀번호는 사용자가 직접 다룬다. 4-2에서 저장소 목록(Settings의 Repositories)에 `https://github.com/antam2010/problem-notebook.git` 항목이 없는지 보고 progress.md에 적는다(AC-DEPLOY-018). `repo-creds` Secret이 하나 이상이면 템플릿 URL을 보고 겹치는지 정하고(spec.md A4), 4-3에서 Service·Ingress가 `OutOfSync`이면 화면 diff를 본다(AC-DEPLOY-016).
- **US-4 (필요할 때)**: AS-6의 kubectl 방식 수동 동기화가 되지 않으면 화면의 Sync 버튼을 누른다(spec.md A8).
- **US-5 (M4 연습)**: 연습용 PR 병합, `CD_ENABLED` 끄고 켜기(4-6에서 끄고 4-7이 끝나거나 멈출 때 켠다), 수동 실행 승인.

### D.2 관리자 단계 (오케스트레이터가 단계마다 승인을 받은 뒤 실행)

| # | 종류 | 내용 |
|---|---|---|
| AS-0 | 읽기 | `kubectl auth can-i`로 `argocd`의 `appprojects`·`applications` 생성, `problem-notebook` 네임스페이스 라벨 변경 권한 확인 |
| AS-1 | 읽기 | Deployment·Service·Ingress YAML(`--show-managed-fields`), last-applied의 `imagePullSecrets`, 배포 전략, `revisionHistoryLimit`, Pod `imageID` |
| AS-2 | 읽기(서버 dry-run) | `kubectl kustomize deploy/k3s` 결과의 `kubectl diff`와 `managedFields` 관리자 대조 |
| AS-3 | 변경 | `kubectl label --dry-run=server`로 확인한 뒤 `pod-security.kubernetes.io/enforce=restricted`. 적용 뒤 특권 컨테이너를 가진 Pod 매니페스트를 `kubectl -n problem-notebook apply --dry-run=server -f -`로 보내 거절되는지 본다(AC-DEPLOY-019) |
| AS-4 | 변경 | `deploy/argocd/appproject.yaml`, `application.yaml` 적용(자동 동기화 없음) |
| AS-5 | 읽기 | Application 동기화 상태와 리소스별 상태, Secret 두 개의 uid·resourceVersion, 감독 동기화가 적용할 리비전 렌더의 `kubectl diff`와 관리자 대조 |
| AS-6 | 변경 | 수동 동기화. kubectl로 Application에 동기화 operation을 거는 방법을 run 단계에서 확인하고, 안 되면 US-4 |
| AS-7 | 읽기 | Synced·Healthy, 리비전, Pod `imageID`, 확인 Job 결과, rollout 이력, PC의 `curl` |
| AS-8 | 변경 | 자동 동기화를 더한 Application 다시 적용 |
| AS-9 | 변경(연습) | Service 라벨 연습(K2·selfHeal). 바꾼 뒤 원래 값 복구 |

관리자 단계는 Secret 값과 Argo CD 관리자 비밀번호를 읽지 않는다.

## §E 요구사항과 마일스톤

요구사항 문구는 spec.md §4에 있다.

| 요구사항 | 모듈 | 마일스톤 |
|---|---|---|
| REQ-DEPLOY-001 | 게시 | M2, M3, M4 4-1 |
| REQ-DEPLOY-002 | 게시 | M2, M3, M4 4-5 |
| REQ-DEPLOY-003 | 게시 | M2, M3, M4 4-1·4-6 |
| REQ-DEPLOY-004 | 갱신 | M2, M4 4-1 |
| REQ-DEPLOY-005 | 갱신 | M2, M3 |
| REQ-DEPLOY-006 | 갱신 | M2, M3 |
| REQ-DEPLOY-007 | 갱신 | M2, M3, M4 4-1 |
| REQ-DEPLOY-008 | 매니페스트·동기화 | M1, M3 |
| REQ-DEPLOY-009 | 매니페스트·동기화 | M1, M5 |
| REQ-DEPLOY-010 | 매니페스트·동기화 | M1, M4 4-3·4-4 |
| REQ-DEPLOY-011 | 매니페스트·동기화 | M3, M4 4-2 |
| REQ-DEPLOY-012 | 매니페스트·동기화 | M3, M4 4-5·4-7 |
| REQ-DEPLOY-013 | 매니페스트·동기화 | M2, M3, M4 4-3·4-6·4-7 |
| REQ-DEPLOY-014 | 매니페스트·동기화 | M4 4-2~4-5(감독 동기화가 실패하면 4-3·4-4를 되풀이) |
| REQ-DEPLOY-015 | 보안 경계 | M2, M3 |
| REQ-DEPLOY-016 | 보안 경계 | M3, M4 4-2·4-8 |
| REQ-DEPLOY-017 | 보안 경계 | M3, M4 4-2 |
| REQ-DEPLOY-018 | 보안 경계 | M1, M3, M4 4-3~4-8 |
| REQ-DEPLOY-019 | 확인·되돌리기·문서 | M1, M3, M4 4-4·4-7 |
| REQ-DEPLOY-020 | 확인·되돌리기·문서 | M2, M3, M4 4-6 |
| REQ-DEPLOY-021 | 확인·되돌리기·문서 | M5 |

## §F 인수 기준과 단계

판정 방법은 acceptance.md에 있다.

| 인수 기준 | 요구사항 | 단계 | 확인하는 때 |
|---|---|---|---|
| AC-DEPLOY-001 | 001 | 1·2 | M3 검사, M4 4-1 |
| AC-DEPLOY-002 | 002 | 1·2 | M3 검사, M4 4-5 |
| AC-DEPLOY-003 | 003 | 1·2 | M2 시험, M3 검사, M4 4-1·4-6 |
| AC-DEPLOY-004 | 004 | 2 | M4 4-1 |
| AC-DEPLOY-005 | 005 | 1 | M2 시험, M3 검사 |
| AC-DEPLOY-006 | 006 | 1 | M2 시험, M3 검사 |
| AC-DEPLOY-007 | 007 | 1·2 | M2 시험, M3 검사, M4 4-1 |
| AC-DEPLOY-008 | 008 | 1 | M1(렌더 부분), M3 |
| AC-DEPLOY-009 | 009 | 1 | M1 |
| AC-DEPLOY-010 | 010 | 1·2 | M1 AS-1·AS-2, M4 4-3·4-4 |
| AC-DEPLOY-011 | 011 | 1·2 | M3, M4 4-2 |
| AC-DEPLOY-012 | 012 | 2 | M4 4-5 |
| AC-DEPLOY-013 | 012 | 1·2 | M3 검사, M4 4-5·4-7 |
| AC-DEPLOY-014 | 013 | 1·2 | M3 검사, M4 4-6·4-7 |
| AC-DEPLOY-015 | 013 | 2 | M4 4-3 |
| AC-DEPLOY-016 | 014 | 2 | M4 4-2~4-5 |
| AC-DEPLOY-017 | 015 | 1 | M2 시험, M3 검사 |
| AC-DEPLOY-018 | 016 | 1·2 | M3 검사, M4 4-2·4-8 |
| AC-DEPLOY-019 | 017 | 1·2 | M3(AS-3 포함), M4 4-2 |
| AC-DEPLOY-020 | 018 | 1·2 | M3 정적, M4 4-3~4-5 |
| AC-DEPLOY-021 | 018 | 1·2 | M3 정적, M4 4-8 |
| AC-DEPLOY-022 | 019 | 2 | M4 4-4 |
| AC-DEPLOY-023 | 019 | 1·2 | M3 시험, M4 4-7 |
| AC-DEPLOY-024 | 020 | 1·2 | M2 시험, M4 4-6 |
| AC-DEPLOY-025 | 021 | 3 | M5 |

## §G 위험

### G.1 위험과 대응

| # | 위험 | 가능성 | 영향 | 대응 |
|---|---|---|---|---|
| R1 | 병합된 PR의 매니페스트 변경이 그대로 운영에 간다. Ingress 호스트로 다른 앱 도메인에 끼어들 수도 있다 | 낮음(소유자만 병합) | 높음 | PR 검토, AppProject 제한, PSA `restricted` |
| R2 | 첫 동기화에서 last-applied 3-way 병합으로 `ghcr-pull` 같은 필드가 빠지거나, 손으로 덧붙인 필드가 Git에 빠진 채 남는다 | 중간(last-applied 미확인) | 높음(새 Pod 실패, 이전 Pod는 남음) | M1 정합, AS-2의 diff와 관리자 대조(spec.md A2·A14), 4-3에서 다시 대조 |
| R3 | 연속 병합 때 갱신 push가 거절된다 | 중간 | 낮음 | 동시성 그룹, 다시 받아 첫 시도 뒤 3번까지 다시 시도(모두 합쳐 4번) |
| R4 | CI 완료 순서가 어긋나 옛 커밋이 새 커밋을 덮거나, 늦게 대기한 옛 실행이 새 갱신 대기를 밀어낸다 | 중간 | 중간 | 순서 보호(D6), 갱신 대기 줄 `queue: max`(대기 100개까지, spec.md A12) |
| R5 | 나중에 `main` 보호를 켜면 봇 push가 막힌다(개인 저장소는 우회 목록 불가) | 보호를 켤 때 확실 | 중간(자동 배포 멈춤) | 갱신 대상을 전용 브랜치로 옮기거나 방식을 바꾼다 |
| R6 | `main` 이력에 봇 커밋이 쌓인다 | 확실 | 낮음 | 정해진 머리말과 작성자로 걸러 보기 |
| R7 | Argo CD 컨트롤러가 클러스터 전체 권한을 가진다 | 확실(기본 설치) | 높음(경계가 틀리면) | 전용 AppProject, `deploy-check`가 정의 검사, `default` 프로젝트 쓰지 않음 |
| R8 | Argo CD 화면 NodePort가 인터넷에 열려 있을 수 있다 | 모름 | 높음 | 범위 밖. 사용자 확인 권고 |
| R9 | 실패한 동기화를 같은 커밋으로 다시 시도하지 않는다 | 실패할 때 확실(문서). retry를 다 쓴 뒤의 동작은 spec.md A13 | 중간 | retry 3번, 수동 동기화, 다음 커밋 |
| R10 | 확인 Job이 바깥 경로 때문에 거짓으로 실패한다 | 낮음 | 낮음 | 재시도, 클러스터 안 확인과 공개 확인을 따로 출력. 바깥 경로가 막혀 있으면 공개 확인을 오케스트레이터로 옮긴다 |
| R11 | 배포 결과가 GitHub에 보이지 않는다 | 확실 | 중간 | Argo CD 화면과 kubectl 읽기 |
| R12 | `ghcr-pull` 자격 증명이 만료된다(상태 미확인) | 모름 | 중간(새 Pod 실패, 이전 Pod는 남음) | 사용자 확인 |
| R13 | 게시 잡의 쓰기 토큰이 빌드 중 의존성 코드에 노출된다 | 낮음 | 중간 | 빌드 중 러너에 레지스트리 자격 증명을 두지 않는다. checkout `persist-credentials: false`, 존재 확인은 빌드 앞 단계에서 끝나고 아무것도 남기지 않음, 로그인은 빌드 뒤(design.md §3.7) |
| R14 | 갱신 잡의 `contents: write`가 오용된다 | 낮음 | 높음 | 신뢰된 push 실행에서만, 빌드·`npm` 없이 `main` 스크립트만, 러너 기본 도구만(spec.md A9) |
| R15 | 첫 배포의 18커밋에서 화면·도우미가 퇴행한다 | 중간 | 중간 | 스키마·환경 변수 변화 없음 확인, 감독 동기화, 되돌리기 경로 |
| R16 | kustomize의 태그+digest 렌더 형식이 예상과 다르다 | 낮음 | 낮음 | M1에서 렌더 확인 |
| R17 | CI 워크플로 이름이 바뀌면 CD가 조용히 멈춘다 | 낮음 | 중간 | `check-manifests.sh`의 `wf-trigger` 규칙이 이름 결합을 검사(REQ-DEPLOY-001) |
| R18 | GHCR 이미지가 병합마다 쌓인다 | 확실 | 낮음(비용 미확인) | 정리 정책은 범위 밖 |
| R19 | 확인 Job Pod가 Service 엔드포인트에 들어가 트래픽을 받는다 | 낮음(규칙으로 막음) | 중간 | 라벨 규칙, `check-manifests.sh`의 `smoke-labels` 규칙(AC-DEPLOY-008) |
| R20 | 운영 연습이 서비스에 영향을 준다 | 낮음 | 낮음 | 사용자 승인 뒤, 워크로드를 바꾸지 않거나 되돌릴 수 있는 연습만. 연습을 멈춰도 확인 경로와 `CD_ENABLED`를 되돌린다 |
| R21 | GHCR의 존재 확인 응답이 예상(200·404)과 다르다 | 낮음 | 낮음(게시가 실패할 뿐 운영은 그대로) | 오류를 있음·없음으로 읽지 않고 실패한다. 레지스트리에 처음 닿는 M4 4-1에서 확인한다(spec.md A11) |
| R22 | 되돌리기(R1·R2)를 앞선 병합의 자동 갱신이 덮는다 | 낮음 | 중간 | 두 경로 모두 먼저 K1을 끄고, 끝나지 않은 CD 실행이 없을 때 시작한다(design.md §5.2) |

### G.2 남는 위험

spec.md §6(RR1~RR12)에 수용 위험으로 적었다.

## §H 변경 예정 파일

### H.1 구현과 문서

| 파일 | 구분 | 마일스톤 | 이유 |
|---|---|---|---|
| `.github/workflows/cd.yml` | NEW | M2 | `decide`, `publish`, `bump` |
| `.github/workflows/ci.yml` | MODIFY | M3 | 읽기 전용 `deploy-check` 잡. 기존 잡과 권한은 그대로 |
| `deploy/k3s/kustomization.yaml` | NEW | M1 | 리소스 묶음과 이미지 항목 |
| `deploy/k3s/deployment.yaml` | MODIFY | M1 | `imagePullSecrets: ghcr-pull`, AS-1 차이 |
| `deploy/k3s/service.yaml` | 바뀔 예정 없음 | M1 | diff로 확인만 한다 |
| `deploy/k3s/ingress.yaml` | NEW | M1 | 운영 Ingress 기록 |
| `deploy/k3s/smoke-job.yaml` | NEW | M1 | PostSync 확인 Job(확인 코드 포함). 시험은 M3 |
| `deploy/k3s/deploy.sh` | DELETE | M1 | 은퇴 |
| `deploy/argocd/appproject.yaml` | NEW | M3 | AppProject(관리자 적용) |
| `deploy/argocd/application.yaml` | NEW | M3·M4 | Application(관리자 적용). M4 4-5에서 자동 동기화를 더한다 |
| `deploy/ci/bump-image.sh` | NEW | M2 | 판정과 갱신 |
| `deploy/ci/check-manifests.sh` | NEW | M3 | design.md §3.8의 규칙(원본·렌더·Argo CD 객체·워크플로) |
| `deploy/ci/image-exists.sh` | NEW | M2 | 빌드 전 존재 확인(있음·없음·오류) |
| `deploy/ci/test/` 아래 시험 파일 2~3개 | NEW | M2·M3 | 셸 시험(`*.sh`)과, 가짜 레지스트리·로컬 시험 서버가 필요한 시험의 Node 도우미(`*.mjs`). 임시 git 저장소, 가짜 원격, 실제 파일에서 한 곳만 바꿔 만드는 위반 사례 |
| `README.md`, `.moai/project/tech.md`, `.moai/project/product.md`, `.moai/project/structure.md`, `problem-notebook-spec.md`, `CHANGELOG.md` | MODIFY | M5 | §I |

### H.2 SPEC 산출물

`spec.md`, `plan.md`, `acceptance.md`, `design.md`, `research.md`, `spec-compact.md`, `interview.md`, `progress.md`.

### H.3 바꾸지 않는 파일

`Dockerfile`, `.dockerignore`, `scripts/migrate-postgres.mjs`, `compose*.yaml`, `package.json`, `package-lock.json`, `app/`, `features/`, `runtime/`, `db/`, `drizzle-postgres/`, `.github/workflows/label-sync.yml`, `.github/actions/`, 다른 SPEC 폴더, `.claude/`. 클러스터의 다른 네임스페이스와 `argocd-cm`, `default` 프로젝트, `card` Application도 바꾸지 않는다.

## §I sync 단계 문서 정리 (M5)

| 위치 | 바꿀 내용 | 근거 |
|---|---|---|
| `tech.md:154-157` | §3.9 결정을 "Argo CD GitOps, 매니페스트는 이 저장소 `deploy/k3s`(kustomize), 게시는 GitHub 호스티드 워크플로, 이미지 반영은 `main` 갱신 커밋"으로 바꾸고, server-mini2 kustomize·자체 실행기·`v*` 태그 결정이 대체되었다고 적는다 | U3, U6, U7 |
| `tech.md:265-266` | §7 목표의 Release·Deploy 행을 게시 → 원하는 이미지 갱신 → Argo CD 동기화로 | U2, U6 |
| `tech.md:255-257` | §7 현재: CD 워크플로와 Argo CD, 수동 배포 이력, README 줄 번호 | 조사:126 |
| `tech.md:229` | CI 권한 행에 `cd.yml`의 잡별 권한 | REQ-DEPLOY-015 |
| `tech.md:208-210` | 마이그레이션은 init 컨테이너 유지 | D12 |
| `tech.md:62-63`, `:178-179`, `:218` | §2·§4·§5의 로컬·운영 인증은 이메일·비밀번호, 쓰지 않는 `NOTEBOOK_USER`·`NOTEBOOK_PASSWORD` 행 정리 | 커밋 `a8be9ef`, 조사정리 §3 |
| `product.md:99` | 로드맵 6에서 CD 부분이 먼저 끝났고 워커·백업·로그 수집 등은 남는다 | — |
| `product.md:141` | OI-02: LiteLLM은 `ai/ai-gateway`로 있다(모델·제공자는 미결) | 조사:38 |
| `product.md:143` | OI-04: `notebook.daeho.shop` | 조사:69 |
| `product.md:144` | OI-05: 이 SPEC의 선행 조건이 아니게 되었다 | U3 |
| `structure.md:225-229`, `:235`, `:238`, `:239` | `deploy/k3s` 구성(kustomize, Ingress, 확인 Job, `deploy.sh` 은퇴), `deploy/argocd`·`deploy/ci`, 매니페스트는 이 저장소, Argo CD 배포 | U3, U6 |
| `problem-notebook-spec.md:72`, `:75` | 운영 DB·레지스트리·접근 경로, 로그인 방식 | 조사:131 |
| `README.md:145-186` | GitOps 흐름, 관리자 초기 설정(네임스페이스, Secret, PSA, AppProject·Application), 스위치(K1, K2의 `automated` 지우기), 되돌리기(R1·R2와 K1 끄기 절차), 비상 절차, 로컬 점검(`check-manifests.sh`), 첫 계정 만들기 | REQ-DEPLOY-021 |
| `CHANGELOG.md` | manager-docs가 쓴다 | — |

대상 절 밖의 HTTP Basic 설명은 고치지 않는다(spec.md §7). AC-DEPLOY-025는 대상 절의 제목 번호로 범위를 자르므로 제목 번호는 그대로 둔다. 절마다 담을 내용의 기준은 이 표를 옮긴 spec.md REQ-DEPLOY-021의 "절별 내용"이고, 그 확인 명령은 AC-DEPLOY-025 20~28번이다(대응표는 acceptance.md §3.1).

## §J 제외 범위

spec.md §7과 같다. 이 문서에 따로 적지 않는다.

## §K mx_plan (Phase 14 MX 태그 계획)

- 형식: YAML과 셸 주석으로 `# @MX:<TAG>: [AUTO] <설명>`을 쓰고, WARN과 ANCHOR에는 `# @MX:REASON: <이유>` 줄을 붙이며, 모든 태그에 `# @MX:SPEC: SPEC-DEPLOY-001`을 단다. 설명은 한국어로 쓴다(`code_comments: ko`).
- 검증: run 단계를 마칠 때 1단계 게이트(acceptance.md §5.1)에서 `grep -rn '@MX:' .github/workflows/cd.yml .github/workflows/ci.yml deploy/`로 아래 목록이 모두 있는지 본다. MX 태그의 합격 판정은 이 한 번이다.

| # | 위치 | 태그 | 내용 | 이유 |
|---|---|---|---|---|
| MX-1 | `cd.yml` `bump` 잡의 `permissions` | @MX:WARN + @MX:REASON | `contents: write`는 이 잡에만 둔다. 이 잡에 빌드·`npm`·다른 액션을 더하지 않는다 | 쓰기 토큰이 닿는 코드를 줄인다(REQ-DEPLOY-015) |
| MX-2 | `cd.yml` `bump` 잡의 `concurrency` | @MX:WARN + @MX:REASON | 진행 중인 갱신을 취소하지 않고(`cancel-in-progress: false`), 대기 중인 갱신을 밀어내지 않는다(`queue: max`) | 반쯤 된 push와 경합을 막고, 늦게 대기한 옛 실행이 새 갱신을 지우지 않게 한다(REQ-DEPLOY-006, DR-12) |
| MX-3 | `cd.yml` `publish` 잡의 `concurrency`, `permissions`, 단계 배치 | @MX:WARN + @MX:REASON | 같은 커밋 게시를 겹치지 않게 하고 취소하지 않는다. `packages: write`는 이 잡에만 둔다. checkout은 `persist-credentials: false`이고, YAML에 적는 토큰은 존재 확인과 로그인·푸시 단계의 단계 수준 `env`로만 넘긴다 | 태그 덮어쓰기 방지와 빌드 중 자격 증명 없음(REQ-DEPLOY-003·015) |
| MX-4 | `cd.yml` `decide` 잡의 실행 조건 | @MX:WARN + @MX:REASON | 자동 실행 네 조건은 `github.event_name == 'workflow_run'`과, 수동 실행의 `main` 조건은 `github.event_name == 'workflow_dispatch'`와 묶는다. 조건을 하나라도 빼거나 이벤트 종류와의 묶음을 풀면 pull request, 다른 브랜치, 실패한 CI의 실행이 쓰기 토큰 잡을 부른다(`workflow_run` 실행의 `github.ref`는 늘 기본 브랜치다) | REQ-DEPLOY-002 |
| MX-5 | `cd.yml`의 "이미지 항목만 바뀐 커밋" 건너뛰기 조건 | @MX:NOTE | D11 루프 방지. 이 조건을 빼면 revert 되돌리기가 다시 덮인다 | REQ-DEPLOY-007 |
| MX-6 | `deploy/k3s/kustomization.yaml`의 이미지 항목 | @MX:NOTE | 이미지 항목 계약(design.md §3.2): 항목 하나, `newTag`·`digest`만 바뀐다, 쓰는 쪽과 읽는 쪽 | 갱신 스크립트·검사·Argo CD가 기댄다 |
| MX-7 | `deploy/ci/bump-image.sh` 머리 | @MX:ANCHOR + @MX:REASON | 호출 형식(`classify`·`apply`), 판정 순서, 종료 코드. 호출처 세 곳: `decide` 잡, `bump` 잡, 시험 | 세 곳 이상에서 부른다 |
| MX-8 | `deploy/ci/bump-image.sh`의 이미지 항목만 판정 | @MX:NOTE | D11 판정 규칙: 변경 집합은 첫 부모와의 차이(`git diff <커밋>^1 <커밋>`)이고, 바뀐 파일이 `kustomization.yaml` 하나이며 바뀐 줄이 이미지 항목의 `newTag`·`digest`뿐일 때다. 자동은 건너뛰고 수동은 거절한다. 부모가 없는 커밋은 거절한다 | REQ-DEPLOY-007 |
| MX-9 | `deploy/ci/check-manifests.sh` 머리 | @MX:ANCHOR + @MX:REASON | 고정·금지·경계·워크플로 규칙을 두는 한 곳. 규칙 이름은 design.md §3.8과 같게 둔다. 호출처 세 곳: `deploy-check` 잡, 시험, README의 로컬 점검 | 세 곳 이상에서 부른다. 시험이 원인 줄의 규칙 이름으로 판정한다 |
| MX-10 | `deploy/argocd/appproject.yaml` | @MX:WARN + @MX:REASON | 출처·대상·허용 종류를 넓히지 않는다. 클러스터 범위 허용 목록은 비워 두고, `*`/`*` 거부 목록은 지우지 않는다. ReplicaSet·Pod는 일부러 넣지 않았다(U12) | 컨트롤러가 클러스터 전체 권한을 가져 이 객체가 경계다(REQ-DEPLOY-017, DR-11) |
| MX-11 | `deploy/argocd/application.yaml`의 `syncPolicy` | @MX:NOTE | prune를 끈 이유, selfHeal과 K2(자동 동기화 끄기)의 관계, 검사 스크립트가 받는 두 상태, 관리자가 적용한다는 점 | 비상 절차와 이어진다(REQ-DEPLOY-012·013) |
| MX-12 | `deploy/k3s/smoke-job.yaml` | @MX:NOTE | PostSync 확인, PSA 준수, 비밀값·서비스 계정 토큰 없음, Pod 라벨은 Service 선택자와 겹치면 안 됨, 확인 대상은 환경 변수에서만 읽음 | REQ-DEPLOY-019, R19 |
| MX-13 | `ci.yml`의 `deploy-check` 잡 | @MX:NOTE | 읽기 권한만 쓴다(SPEC-INFRA-001 REQ-INFRA-011 유지) | 이전 SPEC 결정 보존 |
| MX-14 | `deploy/ci/image-exists.sh` 머리 | @MX:WARN + @MX:REASON | 200만 있음, 404만 없음, 그 밖은 모두 실패다. 토큰과 bearer 토큰을 파일·`$GITHUB_ENV`·출력·명령 인자에 두지 않는다 | 오류를 없음으로 읽으면 있는 태그를 덮을 수 있고, 있음으로 읽으면 없는 이미지를 재사용하려다 실패한다. 토큰이 남으면 빌드 단계가 볼 수 있다(REQ-DEPLOY-003·015) |

@MX:TODO는 계획하지 않는다. 새 스크립트는 모두 시험을 함께 쓴다.

## §L run 단계 시작 전 점검

| # | 점검 | 방법 | 실패하면 |
|---|---|---|---|
| C-1 | plan-auditor 통과(기준 0.85) | 감사 보고서 | run에 들어가지 않는다 |
| C-2 | Implementation Kickoff Approval | 오케스트레이터 | — |
| C-3 | 다른 세션과 겹치지 않고 작업 트리가 맞다 | Pre-Spawn Sync Check, `git rev-parse --short HEAD`, 브랜치 `worktree-deploy-cd` | 격리하거나 기다린다 |
| C-4 | 도구 | `bash --version`, `shellcheck --version`, `kubectl version --client` 또는 `kustomize version`, `yq --version`, `curl --version`, `node --version` | 사용자에게 보고한다 |
| C-5 | 매니페스트 기준선 | `deploy.sh --render` 출력 저장 | — |
| C-6 | 운영 기준선과 관리자 권한 | AS-0, AS-1(승인 뒤) | spec.md §2.2의 "틀리면"을 따른다 |
