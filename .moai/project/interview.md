# Project Interview

> 기존 프로젝트(Phase 3 코드 분석 후) 인터뷰 기록. 사용자가 최초 요청과 결정 메시지에서 먼저 답한 항목은 "자발 응답"으로, 선택 질문으로 받은 항목은 "결정 로그"에 원문 그대로 기록한다.
> 상태: 모든 항목 확정 (2026-11-30).

## Stage A Round 1: Ownership, Purpose, and Goal
Question: (자발 응답 — 최초 요청) 이 프로젝트의 현재 위치와 목표는 무엇인가요?
Answer: ChatGPT Sites에서 만든 코드를 가져왔고 아직 실행해 보지 않았다. 문서를 먼저 정리한 뒤 SPEC 단위로 기능을 다듬어 k3s 미니서버에 운영 배포한다. 개인 프로젝트 수준이다.
Domain: web-app — 학습 노트(문제·빈칸 답, 시험 복습, 강의 필기, 용어사전, AI 학습 도우미) (auto-populated from codebase analysis)
Goal: 누구나 가입해 자기 데이터를 따로 쓰는 문제노트를 server-mini2 기반 k3s 미니서버에서 PostgreSQL로 운영하고, AI 작업은 큐에서 처리해 화면이 알아서 갱신되게 하며, ChatGPT Sites와 로컬 개발을 함께 유지한다.

## Stage A Round 2: Constraints and Non-Goals
Question: (자발 응답 — 최초 요청 + 결정 메시지) 지켜야 할 기술·운영 제약은 무엇인가요?
Answer: DB는 PostgreSQL. Next.js 하나로 화면과 서버를 함께 운영하고 서버에서는 Node로 실행한다. 운영 환경은 k3s이며 매니페스트는 server-mini2 저장소로 옮긴다. ChatGPT Sites와 로컬 양쪽에서 계속 개발한다. AI 처리는 웹에서 기다리지 않고 큐에서 처리되어 알아서 갱신되어야 한다.
Constraints:
- 운영 DB: PostgreSQL (server-mini2 호스트의 PostgreSQL 18에 앱 전용 계정·DB, dongle 방식). 로컬 compose는 현재 17 → 버전 정렬 필요
- 웹은 단일 Next.js(Node.js 24) 앱. 화면·API 분리 안 함
- AI 작업은 PostgreSQL 작업 표 기반 큐 + 별도 워커(웹과 같은 이미지, 실행 명령만 다름)로 처리. 웹 요청은 접수 즉시 응답하고 AI를 호출하지 않음. Redis·별도 메시지 큐 서버는 도입하지 않음
- k3s 매니페스트·Ingress·Secret 운영은 server-mini2 저장소(kustomize, dongle 방식)에서 관리. 이 저장소는 Dockerfile·CI·배포 스크립트만 보유
- 이중 런타임 유지: ChatGPT Sites(Cloudflare Workers + D1) + Node.js(PostgreSQL). 서버 기능·DB 스키마 변경은 두 런타임에 모두 반영
- 운영 기준은 Node.js/PostgreSQL. Sites는 미리보기에 필요한 범위만 구현 가능(예: AI는 규칙 모드, 큐 없음)
- 기준 소스는 GitHub 저장소 하나. ChatGPT에서 만든 변경도 git으로 합친다
- CI는 Node 빌드와 Sites 빌드를 모두 확인한다
- 개인 프로젝트 규모. 단, 공개 가입이므로 가입·메일·AI 사용량에 남용 방지 장치가 필요

## Stage A Round 3: Scope, Boundaries, and Documentation Priority
Question: (자발 응답 + 결정 로그) 이번 운영화에서 반드시 포함할 것과 제외할 것은 무엇인가요?
Answer: 데이터를 사용자별로 나눠야 하므로 로그인은 필요하고, 누구나 가입할 수 있다. 양 도우미는 운영에 포함한다. AI 결과는 초안으로 두고 앱 안에서 알린다. k3s 설정은 server-mini2로 옮긴다. 테스트 방식은 오케스트레이터가 정한다.
Scope:
- In scope:
  - 공개 가입 + 로그인: 가입, 이메일 인증, 비밀번호 찾기, 메일 발송(SMTP), 이용약관·개인정보 안내, 가입 열기/닫기 스위치, 로그인 시도·메일 발송 횟수 제한. 기존 owner 칸으로 사용자별 데이터 분리, 기존 "owner" 데이터는 첫 관리자 계정에 연결
  - AI 작업 큐 + 자동 갱신: 작업 표(대기·진행·완료·실패, 재시도 횟수, lease), 별도 워커, 결과는 등록 초안으로 저장 후 앱 안 알림(토스트·양 도우미 배지), 진행 중 작업이 있을 때만 몇 초 간격 확인
  - 양 도우미 운영 포함(LiteLLM 연결, 모델 미정)
  - 운영 배포 파이프라인(GHCR, GitHub Actions, server-mini2 배포, 웹·워커 Deployment)
  - 테스트·CI 기반, .gitignore/.dockerignore 정리, lint 오류 0
- Out of scope:
  - AI 결과의 자동 등록(검토 없이 노트 반영)
  - 브라우저 알림·푸시 알림
  - SSE 실시간 푸시(후속 후보 — 화면은 그대로 두고 확인 방식만 교체 가능하게 설계)
  - Redis/BullMQ 등 큐 서버, ChatGPT Sites 경로 삭제, 화면·API 분리, 모바일 앱
- Documentation priority: 아키텍처 결정과 운영 배포 구성(요청 내용에서 도출, 별도 질문 없음)

## Stage B Round 4: Verification, Surfaces, and Sharing
Verification: Vitest(단위·통합, 테스트용 PostgreSQL 컨테이너 포함) + Playwright(로그인 이후 핵심 흐름 2~3개) + GitHub Actions CI(lint → 타입 검사 → 테스트 → Node 빌드 → Sites 빌드). 새 코드 커버리지 85% 이상, 기존 코드는 변경 시 테스트 추가. 현재 테스트 0개. 2026-11-30 운영 이미지 스모크 확인(.moai/state/verify/bf7c1846/summary.txt)
UI surface: has-ui (auto-populated from codebase analysis)
External systems: PostgreSQL(운영 호스트 PG 18, 로컬 PG 17), LiteLLM Proxy(OpenAI 호환 Chat Completions, 뒤에 붙일 모델 미정), SMTP 메일 발송(제공자 미정 — dongle은 Resend, 로컬은 Mailpit), Cloudflare D1(ChatGPT Sites 런타임), GHCR, GitHub Actions(self-hosted runner), Cloudflare → 호스트 nginx → k3s Traefik 접속 경로
Team sharing: solo (auto-populated — "개인 프로젝트 수준")

## 결정 로그 (원문)

| 질문 | 답 | 출처 |
|---|---|---|
| 로그인이 필요한가 | "데이터를 개인화해야하깐 로그인은 그냥필요해" | 결정 메시지 |
| ChatGPT Sites 코드 | "챗지피티에서도 개발하고 로컬에서도하고 그럴려고 하는데" → 이중 런타임 유지, 규칙 3가지 적용 | 결정 메시지 |
| 양 도우미 | "양 도우미를 넣었으면좋겠어" | 결정 메시지 |
| k3s 설정 위치 | "SERVER-MINI2 로옮길거야" | 결정 메시지 |
| 테스트 방식 | "이건 뭐 정해줘" → 오케스트레이터 결정(Verification 항목) | 결정 메시지 |
| AI 처리 방식 | "AI 를 활용해서 처리하는걸 웹에서 기다리지말고 큐에서 처리되고 알아서 업데이트되는것을 원하는건데" | 결정 메시지 |
| AI 결과 처리 | 초안으로 두고 알림 (권장) | 선택 질문 |
| 알림 범위 | 앱 화면 안에서만 (권장) | 선택 질문 |
| 가입 방식 | 누구나 가입 | 선택 질문 |
| 첫 커밋 방식(OI-12) | B. 정리 끝나고 첫 커밋 — `.gitignore` MoAI 항목은 2026-11-30 추가 완료 | 선택 질문 |
| 개발 환경 | TypeScript 언어 서버 설치(`~/.local`, 6.1.0), MCP `playwright`·`context7` 추가 | 선택 질문 |

## 남은 결정 (문서의 미결 항목으로 이관)

- 공개 가입 상태에서 AI 사용량 제한 정책(사용자별 하루 횟수, 관리자 승인 여부 등) — 유료 모델 비용이 가입자 수만큼 늘 수 있음
- LiteLLM이 server-mini2에 이미 있는지, 뒤에 붙일 AI 모델·제공자
- 메일 발송 제공자(SMTP)
- 서비스 주소(서브도메인)
- server-mini2 저장소를 이 PC로 받아 오기(운영 배포 SPEC 선행 조건)
- 로컬 PostgreSQL 버전을 18로 맞출지
