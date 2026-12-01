# SPEC-ASSIST-001 진행 기록

## §E.1 Plan-phase Audit-Ready Signal

계획 단계 기록(2026-11-30, manager-spec 작성)

- **명확화 인터뷰(Phase 3)**: 건너뛰었다. 요청에 기술 낱말이 다섯 개 넘게 들어 있어(프롬프트, 결과 스키마, 다듬기 규칙, 예시 입력, 단일 프롬프트와 결과 틀의 코드 위치) 건너뛰기 조건에 해당했다.
- **깊은 추론**: 사용자가 요청에 ultrathink 키워드를 넣었다.
- **조사 방식**: 오케스트레이터가 관련 코드와 프로젝트 문서를 직접 읽고 발견 사항 F1~F14를 넘겼고, manager-spec이 같은 파일을 다시 읽어 확인했다. 범위가 작아 병렬 조사는 띄우지 않았다. 확인 결과(F8의 `draftTitle` 정정 포함)와 새로 찾은 사항 N1~N9는 plan.md §B에 있다.
- **사용자 결정(2026-11-30)**
  - D1: 자동 등록 없음. "초안 → 확인·선택 → 저장" 유지
  - D2: run 단계는 로드맵 ①과 첫 커밋 뒤, 로드맵 ④보다 먼저. ②와는 순서 없음. 백로그 카드 t1의 선행 조건을 대신하며, `product.md` §6에는 나중에 반영
  - D3: 구조화 출력 지원을 가정하고 OI-02에 조건 추가. run 단계는 가짜 모델로 진행하고 실제 모델 확인은 OI-02 뒤
  - D4: 코드 규칙으로 모듈 선택, 가려낼 수 없으면 전부, 작업당 모델 호출 한 번
  - D5: Tier M(spec.md, plan.md, acceptance.md), 조사 결과는 plan.md
  - D6: 모듈 낱말이 없는 후속 요청은 초안에 항목이 있는 모듈만 고름(계획 단계에서 남았던 질문 1에 대한 결정)
  - D7: 용어 뜻은 원문에 적힌 것만 쓰고, 없으면 비워 둔 채 "뜻 확인 필요"로 표시(계획 단계에서 남았던 질문 2에 대한 결정)
  - D8: 모델 응답 뒤에도 사용자가 끈 강의 선택 상태를 유지(감사 1회차 뒤 결정, plan.md §J A5 확정)
- **일부러 건너뛴 단계**: SPEC 폴더 밖에 쓰는 단계는 모두 건너뛰었다. 라우팅 기록(routing ledger), 계획 HTML 보고서 렌더, 인계(handoff)·메모리 저장, git 커밋이다. 이번 위임은 SPEC 폴더 안에만 쓰도록 제한되었다. 같은 작업 트리에서 다른 세션이 로드맵 ①을 진행 중이고 저장소에는 커밋이 없다.
- **LSP 기준선**: 계획 단계에서는 잡지 않았다. 타입 검사나 lint를 돌리면 SPEC 폴더 밖에 파일이 생길 수 있고, 로드맵 ①이 lint 상태를 바꾸는 중이라 지금 값은 run 단계의 기준이 될 수 없다. run 단계 사전 조건(plan.md §C의 C-4)으로 옮겼다.
- **미결 질문**: 두 건 모두 해결했다. 오케스트레이터가 2026-11-30 AskUserQuestion으로 사용자 결정을 받았고(D6, D7), plan.md §A.2의 3번과 4번에 있던 표시를 결정 기록으로 바꿨다.
- **감사 통과 신호**: plan-auditor 2회차 PASS(0.88, Tier M 기준 0.80). 보고서 `plan-audit-review-2.md`.
  - plan_status: audit-ready
  - plan_complete_at: 2026-11-30T22:01:58+09:00
- **통과 뒤 수정**: 감사 선택 지적 D13·D15·D17을 반영했다(spec.md 0.1.2). 감사 뒤에 산출물이 바뀌었으므로 `/moai run` 진입 때 계획 감사가 다시 돈다(예정된 동작).

## §E.2 Run-phase Evidence

_<pending run-phase>_

## §E.3 Run-phase Audit-Ready Signal

_<pending run-phase>_

## §E.4 Sync-phase Audit-Ready Signal

_<pending sync-phase>_

## §G 계획 단계 이어하기 (2026-11-30)

- **감사 1회차**: FAIL, 0.79(Tier M 기준 0.80). 필수 통과 7개는 모두 통과. 보고서는 `plan-audit-review-1.md`.
- **고칠 것**: 감사 지적 D1~D5(막는 결함)와 선택 지적 가운데 D6, D7, D11. 감사 지적 번호는 위 §E.1의 결정 번호와 다른 체계다.
- **결정 D8(사용자)**: 모델 응답 뒤에도 사용자가 끈 강의 선택 상태를 유지한다(plan.md §J의 A5 확정). 감사 지적 D1을 고칠 때 REQ-ASSIST-008에 넣고, 결정 목록(spec.md §2, plan.md)에도 더한다.
- **진행 방식(사용자 선택)**: 새 대화에서 오케스트레이터가 직접 고친 뒤 plan-auditor 2회차를 돌린다. 요구사항과 인수 기준은 16/16 상한이라 새 번호를 만들지 않는다. 고친 뒤 spec-compact.md도 맞춘다.
- **계속 지킬 제약**: 다른 세션이 로드맵 ①을 진행하는 동안에는 이 SPEC 폴더에만 쓰고 git 커밋을 하지 않는다. 2회차 보고서는 `plan-audit-review-2.md`로 이 폴더에 남긴다. 프로젝트 내용을 밖으로 보내는 감사 도구(codex, glm, multi)는 쓰지 않는다.
- **2회차 통과 뒤**: §E.1에 `plan_complete_at`과 `plan_status: audit-ready`를 적는다. → 적었다.
- **감사 2회차(완료)**: PASS, 0.88(0.79에서 상승). 감사 지적 D1~D5 해결, 새 막는 결함 없음. D6·D7·D11도 해결. 감사가 직접 짚지 않은 빈틈 두 곳(REQ-004의 낱말이 있을 때 규칙, REQ-015의 콜론 뒤가 비면 빈 값)도 한 구절씩 보탰다. 새 선택 지적 D13~D18(모두 minor)은 판정에 영향이 없다.
- **선택 지적 처리(사용자 선택, 2026-11-30)**: D13·D15·D17을 반영했고 D14·D16·D18은 남겼다. D17은 감사가 제안한 문장을 모듈 칸(`lecture`·`problems`·`exam`·`terms`)으로 좁혀 적었다. 항목 안 `selected`의 기본값까지 없애면 정상 응답도 실패하기 때문이다. 반영 뒤 번호 16/16, 요약본 문장 일치, `moai spec lint` 통과를 확인했다. 감사는 다시 돌리지 않았다.
- **동시 작업 확인(22:09)**: 같은 작업 트리에서 다른 세션이 `SPEC-INFRA-001`(로드맵 ① 기반 정리)을 작성 중이었다. `moai session list`에는 보이지 않았으므로, 목록이 비어 보여도 다른 세션이 없다고 판단하지 않는다.
- **run 전에 할 일**: plan.md §C의 C-7대로 spec.md frontmatter에 `depends_on`(`SPEC-INFRA-001`)을 넣는다. manager-spec의 frontmatter 정정이다.
- **메모리·handoff 저장**: 다른 세션이 있어 SPEC 폴더 밖에는 쓰지 않았다. `.moai/state/handoff/pending.json`에는 로드맵 ① plan용 기록(18:43 저장)이 있어 덮어쓰지 않았다. 아래가 이어하기 메시지의 보관본이다.

```text
✂──── 여기부터 복사 ────✂

ultrathink. SPEC-ASSIST-001 run 진입.
applied lessons: 없음
source_session_id: 95be0bd9-fb4f-4b8f-832d-52d81f2bea8e

전제 검증:
1) grep '^status:' .moai/specs/SPEC-INFRA-001/spec.md → status: completed
2) git rev-parse --verify HEAD → 종료 코드 0 (첫 커밋 있음)
3) npx --no-install vitest --version && npm run lint → 종료 코드 0
4) grep -c '^  - plan_status: audit-ready' .moai/specs/SPEC-ASSIST-001/progress.md → 1

실행: /moai run SPEC-ASSIST-001

후속: run 통과 뒤 /moai sync SPEC-ASSIST-001

✂──── 여기까지 복사 ────✂
```
