import { describe, expect, it } from "vitest";
import { emptyProposal, type Draft, type Proposal } from "./assistant-model";
import {
  answerFilled, answerMissing, assistantView, blankFilled, canDelete, canSave, chooseExam, commitReason, countItems, customRequestReason,
  definitionFilled, draftBody, editBlankAnswer, editProblemAnswer, editProblemText, editTermDefinition, examBadges, examChoice, examSummary,
  hasCandidate, isLocked, isPending, knownWordSet, lectureSummary, matchingNotes, modeLabel, patchExam, patchLecture, patchProblem,
  patchTerm, problemBadges, problemSummary, requestMenu, savedSummary, selectedCount, sendBody, termBadges, termBlank, termKnown,
  termSummary, type Activity, type Mode, type ViewState,
} from "./assistant-view-model";

type ProblemItem = Proposal["problems"][number];
type TermItem = Proposal["terms"][number];

const id = "11111111-1111-4111-8111-111111111111";
const image = "data:image/jpeg;base64,AAAA";
const problem = (over: Partial<ProblemItem> = {}): ProblemItem =>
  ({ problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true, ...over });
const term = (over: Partial<TermItem> = {}): TermItem => ({ word: "세포", definition: "생물의 기본 단위", aiDefinition: false, selected: true, ...over });
const lecture = (over: Partial<NonNullable<Proposal["lecture"]>> = {}) => ({ title: "세포", description: "", body: "본문", selected: true, ...over });
const proposalWith = (over: Partial<Proposal> = {}): Proposal => ({ ...emptyProposal, ...over });
const draftWith = (over: Partial<Draft> = {}): Draft => ({
  id, revision: 1, updatedAt: 0, messages: [], source: "", image: null, proposal: emptyProposal, job: null, receipt: null, ...over,
});
const job = (state: "queued" | "running" | "failed") => ({ token: "t", state, lease: 0 });

// 도우미 창을 다시 짜기 전의 화면이 인라인으로 계산하던 값들이다. 지금 동작을 그대로 고정하는 특성 시험이라
// 옳고 그름이 아니라 "기존 코드가 실제로 내던 값"을 적는다.
describe("특성 고정: 기존 화면의 파생값", () => {
  describe("isPending·isLocked", () => {
    it.each([
      ["queued", true], ["running", true], ["failed", false],
    ] as const)("작업이 %s이면 진행 중은 %s", (state, expected) => {
      expect(isPending(draftWith({ job: job(state) }))).toBe(expected);
    });

    it("작업이 없거나 대화가 없으면 진행 중이 아니다", () => {
      expect(isPending(draftWith())).toBe(false);
      expect(isPending(null)).toBe(false);
    });

    it.each([
      ["요청 중", draftWith(), true, true],
      ["작업 진행 중", draftWith({ job: job("running") }), false, true],
      ["저장을 마친 대화", draftWith({ receipt: { lecture: true, problems: 0, exams: false } }), false, true],
      ["실패한 작업만 남은 대화", draftWith({ job: job("failed") }), false, false],
      ["아무 일도 없는 대화", draftWith(), false, false],
      ["대화를 아직 못 불러온 상태", null, false, false],
    ] as const)("%s에서 입력 잠금은 %s", (_name, draft, busy, expected) => {
      expect(isLocked(draft, busy)).toBe(expected);
    });
  });

  describe("selectedCount", () => {
    it("고른 문제와 고른 강의 노트와 고른 용어를 더한다", () => {
      const proposal = proposalWith({
        lecture: lecture(), problems: [problem(), problem({ selected: false }), problem()],
        terms: [term(), term({ word: "핵", selected: false })],
      });
      expect(selectedCount(proposal)).toBe(2 + 1 + 1);
    });

    it("고르지 않은 강의 노트는 세지 않는다", () => {
      expect(selectedCount(proposalWith({ lecture: lecture({ selected: false }) }))).toBe(0);
    });

    it("시험은 고르는 항목이 아니라서 세지 않는다", () => {
      expect(selectedCount(proposalWith({ exam: { title: "중간고사", date: "2026-12-15" } }))).toBe(0);
    });
  });

  // 옛 화면은 아래 판별을 "고른 항목 개수"로 모아 한 줄 요약에 썼다. 그 개수 세기는 spec.md가 대체하므로(REQ-ASSIST-011 → 028·029,
  // 개수는 결과 제목·묶음·저장 버튼에서 세고 "뜻 확인 필요"는 배지가 맡는다) 집계 함수는 없애고, 항목마다 같은 판별을 그대로 둔다.
  describe("knownWordSet·termKnown", () => {
    it("용어사전 낱말은 대소문자를 합쳐 비교한다", () => {
      const known = knownWordSet([{ word: "Cell" }]);
      expect([term({ word: "cell" }), term({ word: "CELL" }), term({ word: "핵" })].map((item) => termKnown(item, known))).toEqual([true, true, false]);
    });

    it("고르지 않은 용어도 이미 있는 용어로 읽는다", () => {
      expect(termKnown(term({ word: "cell", selected: false }), knownWordSet([{ word: "cell" }]))).toBe(true);
    });

    it("초안 낱말의 앞뒤 공백은 자르고 비교하지만 용어사전 낱말은 자르지 않는다", () => {
      expect(termKnown(term({ word: "  cell  " }), knownWordSet([{ word: "cell" }]))).toBe(true);
      expect(termKnown(term({ word: "cell" }), knownWordSet([{ word: " cell" }]))).toBe(false);
    });

    it("한글 낱말은 NFC로 맞춰 비교한다", () => {
      const decomposed = "세포".normalize("NFD");
      expect(termKnown(term({ word: decomposed }), knownWordSet([{ word: "세포" }]))).toBe(true);
    });
  });

  describe("termBlank", () => {
    it("뜻이 비었거나 공백뿐이면 비었다고 읽는다", () => {
      expect([term({ definition: "" }), term({ definition: "   " }), term({ definition: "있음" })].map(termBlank)).toEqual([true, true, false]);
    });
  });

  describe("answerMissing", () => {
    it("빈칸 없는 문제는 답이 비면 답이 없다고 읽는다", () => {
      expect([problem({ answer: "" }), problem()].map(answerMissing)).toEqual([true, false]);
    });

    it("빈칸 문제는 빈칸 답이 하나라도 비면 답이 없다고 읽는다", () => {
      const blank = problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", ""] });
      const filled = problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", "나"] });
      expect([blank, filled].map(answerMissing)).toEqual([true, false]);
    });

    it("본문에는 빈칸이 있는데 빈칸 답 목록이 비어 있으면 없다고 읽지 않는다(기존 동작)", () => {
      // blankAnswers.every(Boolean)이 빈 목록에서 참이라 생기는 결과다. 지금은 그대로 둔다.
      expect(answerMissing(problem({ problem: "()이다", answer: "", blankAnswers: [] }))).toBe(false);
    });
  });

  describe("matchingNotes·hasCandidate", () => {
    const note = (text: string, name: string) => ({ problem: text, name });

    it("같은 문제 키를 가진 기존 문제는 먼저 나온 하나만 후보로 둔다", () => {
      const found = matchingNotes([note("수도는?", "첫째"), note("수도는?", "둘째")]);
      expect(found.size).toBe(1);
      expect(found.get("수도는?")?.name).toBe("첫째");
    });

    it("문제 키는 공백과 대소문자를 합쳐 비교한다", () => {
      const found = matchingNotes([note("What   is X?", "영어")]);
      expect(hasCandidate(problem({ problem: "  what is x?  " }), found)).toBe(true);
      expect(hasCandidate(problem({ problem: "다른 문제" }), found)).toBe(false);
    });
  });

  // 옛 화면은 일괄 저장 버튼을 "서버에 저장하지 않은 초안이거나 시험 제목이 비면" 막았다. 새 화면은 같은 두 조건을 이유 글과 함께 막는다.
  describe("commitReason: 옛 일괄 저장 버튼의 막는 조건", () => {
    const base = proposalWith({ lecture: lecture() });

    it("서버에 저장하지 않은 초안(revision 0)은 막는다", () => {
      expect(commitReason(draftWith({ revision: 0, proposal: base }))).not.toBeNull();
      expect(commitReason(draftWith({ revision: 1, proposal: base }))).toBeNull();
    });

    it("시험 제목이 비면 막고, 제목이 있거나 시험이 없으면 막지 않는다", () => {
      const withExam = (title: string) => draftWith({ proposal: { ...base, exam: { title, date: "2026-12-15" } } });
      expect(commitReason(withExam("   "))).not.toBeNull();
      expect(commitReason(withExam("중간고사"))).toBeNull();
      expect(commitReason(draftWith({ proposal: base }))).toBeNull();
    });
  });

  // 옛 화면의 "원문만 저장/초안 저장" 버튼은 (바뀐 내용이 있거나 서버에 없는 초안이고) 원문이나 사진이 있을 때만 켜졌다.
  // 새 화면은 결과 항목만 고친 대화도 저장할 수 있게 "찾은 항목이 있을 때"를 더한다. 이 한 가지만 옛 동작과 다르다.
  describe("canSave", () => {
    it.each([
      ["바꾼 내용이 있고 원문이 있다", draftWith({ source: "원문" }), true, true],
      ["바꾼 내용이 있고 사진만 있다", draftWith({ image }), true, true],
      ["공백뿐인 원문은 없는 것으로 본다", draftWith({ source: "  \n " }), true, false],
      ["바꾼 내용이 있어도 원문·사진·항목이 모두 없다", draftWith(), true, false],
      ["서버에 없는 초안은 바꾸지 않았어도 저장할 수 있다", draftWith({ revision: 0, source: "원문" }), false, true],
      ["이미 서버에 저장했고 바꾼 내용이 없다", draftWith({ source: "원문" }), false, false],
      ["원문 없이 찾은 항목만 고쳤다(새로 허용)", draftWith({ proposal: proposalWith({ terms: [term()] }) }), true, true],
    ] as const)("%s", (_name, draft, dirty, expected) => {
      expect(canSave(draft, dirty)).toBe(expected);
    });
  });

  // 옛 화면의 삭제 버튼은 아무것도 없는 새 대화에서만 꺼졌다.
  describe("canDelete", () => {
    it.each([
      ["서버에 저장한 대화", draftWith(), false, true],
      ["저장 전이지만 바꾼 내용이 있다", draftWith({ revision: 0 }), true, true],
      ["저장 전이고 원문만 있다", draftWith({ revision: 0, source: "원문" }), false, true],
      ["저장 전이고 대화 기록만 있다", draftWith({ revision: 0, messages: [{ role: "user", content: "정리하기" }] }), false, true],
      ["아무것도 없는 새 대화", draftWith({ revision: 0 }), false, false],
    ] as const)("%s", (_name, draft, dirty, expected) => {
      expect(canDelete(draft, dirty)).toBe(expected);
    });
  });

  describe("editProblemText", () => {
    const edited = (item: ProblemItem, text: string) => editProblemText(proposalWith({ problems: [item] }), 0, text).problems[0];

    it("빈칸 수가 그대로면 쓴 빈칸 답을 남긴다", () => {
      const item = problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", "나"] });
      expect(edited(item, "()은 정말 ()이다")).toMatchObject({ problem: "()은 정말 ()이다", answer: "", blankAnswers: ["가", "나"] });
    });

    it("빈칸 수가 바뀌면 빈칸 답을 모두 비운다", () => {
      const item = problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", "나"] });
      expect(edited(item, "()은 ()이고 ()이다")).toMatchObject({ answer: "", blankAnswers: ["", "", ""] });
    });

    it("빈칸이 생기면 일반 답을 비운다", () => {
      expect(edited(problem({ answer: "서울" }), "()의 수도는?")).toMatchObject({ answer: "", blankAnswers: [""] });
    });

    it("빈칸이 없는 채로 고치면 일반 답을 남긴다", () => {
      expect(edited(problem({ answer: "서울" }), "한국의 수도는?")).toMatchObject({ answer: "서울", blankAnswers: [] });
    });

    it("빈칸 수는 그대로인데 빈칸 답 목록이 짧은 낡은 초안은 모자란 칸을 빈 값으로 채운다", () => {
      const short = problem({ problem: "()와 ()", answer: "", blankAnswers: ["가"] });
      expect(edited(short, "()와 또 ()")).toMatchObject({ blankAnswers: ["가", ""] });
    });

    it("빈칸이 모두 없어지면 빈칸 답 목록은 빈 목록이 된다", () => {
      const item = problem({ problem: "()이다", answer: "", blankAnswers: ["가"] });
      expect(edited(item, "이다")).toMatchObject({ answer: "", blankAnswers: [] });
    });

    it("빈칸은 100개까지만 칸을 만들고, 100개를 넘으면 그때마다 비운다", () => {
      const many = "()".repeat(101);
      const result = edited(problem(), many);
      expect(result.blankAnswers).toHaveLength(100);
      expect(result.blankAnswers.every((value) => value === "")).toBe(true);
    });

    it("고친 문제 외의 문제와 다른 칸은 그대로 둔다", () => {
      const other = problem({ problem: "다른 문제" });
      const proposal = proposalWith({ lecture: lecture(), problems: [problem(), other] });
      const next = editProblemText(proposal, 0, "고친 문제");
      expect(next.problems[1]).toBe(other);
      expect(next.lecture).toBe(proposal.lecture);
      expect(proposal.problems[0].problem).toBe("수도는?");
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// 여기부터는 이번에 바뀌는 동작이다. 모듈을 구현하기 전에 먼저 쓴 시험이다.
// ---------------------------------------------------------------------------------------------------------------------

const aiMode: Mode = { ai: true, vision: false };
type ViewOptions = { mode?: Mode; aiDown?: boolean; activity?: Activity };
const view = (draft: Draft, over: ViewOptions = {}) => assistantView({ draft, mode: aiMode, aiDown: false, activity: null, ...over });
const failedJob = { ...job("failed"), error: "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요." };
const finished = { lecture: true, problems: 3, exams: false, terms: 8 };
const found = proposalWith({ lecture: lecture(), terms: [term()], problems: [problem()] });
const withReply = (content: string): Draft["messages"] => [{ role: "user", content: "정리하기" }, { role: "assistant", content }];

describe("화면 상태: 하나의 제목과 하나의 주 버튼", () => {
  describe("input", () => {
    it("붙여넣기를 안내하고, 내용이 없으면 비활성 이유를 글로 보여 준다", () => {
      expect(view(draftWith())).toMatchObject({
        state: "input", headline: "정리할 내용을 붙여넣어 주세요",
        supporting: "필기나 문제를 통째로 붙여넣고 정리하기를 누르면, 강의 노트와 용어, 문제로 나눠 드려요.",
        primary: { action: "organize", label: "정리하기", reason: "먼저 정리할 내용을 붙여넣어 주세요." },
        notice: null, note: "", source: "edit",
      });
    });

    it("공백뿐인 원문은 없는 것으로 본다", () => {
      expect(view(draftWith({ source: "  \n " })).primary?.reason).toBe("먼저 정리할 내용을 붙여넣어 주세요.");
    });

    it("원문이 있으면 바로 정리할 수 있다", () => {
      expect(view(draftWith({ source: "세포는 생물의 기본 단위다." })).primary).toEqual({ action: "organize", label: "정리하기", reason: null });
    });

    it("사진만 있어도 글자를 읽는 모델이 있으면 정리할 수 있다", () => {
      expect(view(draftWith({ image }), { mode: { ai: true, vision: true } })).toMatchObject({ state: "input", primary: { reason: null } });
    });

    it("사용자 요청만 있고 도우미 답이 없으면 아직 입력 상태다", () => {
      const messages: Draft["messages"] = [{ role: "user", content: "정리하기" }];
      expect(view(draftWith({ source: "원문", messages })).state).toBe("input");
    });

    it("규칙 모드에서는 AI 꺼짐 표시가 있어도 무시한다", () => {
      expect(view(draftWith(), { mode: { ai: false, vision: false }, aiDown: true }).state).toBe("input");
    });
  });

  describe("photoOnly", () => {
    it("글자를 읽는 모델이 없으면 사진만으로는 정리할 수 없다고 알리고 글자 입력으로 안내한다", () => {
      expect(view(draftWith({ image }))).toMatchObject({
        state: "photoOnly", headline: "사진만으로는 정리할 수 없어요",
        supporting: "사진 속 글자를 읽는 모델이 연결되어 있지 않아요. 사진 속 글자를 직접 입력해 주세요.",
        primary: { action: "focusSource", label: "글자 직접 입력하기", reason: null }, source: "edit",
      });
    });

    it("원문 글자가 있으면 사진이 있어도 입력 상태다", () => {
      expect(view(draftWith({ image, source: "사진 속 글자" })).state).toBe("input");
    });
  });

  describe("empty", () => {
    it("항목 없이 도우미 답만 있으면 못 찾았다고 알리고 다시 정리할 수 있게 한다", () => {
      const draft = draftWith({ source: "원문", messages: withReply("붙여넣은 원문에서 정리할 항목을 찾지 못했어요.") });
      expect(view(draft)).toMatchObject({
        state: "empty", headline: "정리할 내용을 찾지 못했어요",
        supporting: "원문을 고쳐서 다시 정리하거나, 하고 싶은 일을 직접 적어 보세요.",
        primary: { action: "organize", label: "다시 정리하기", reason: null },
        note: "붙여넣은 원문에서 정리할 항목을 찾지 못했어요.", source: "edit",
      });
    });

    it("원문도 사진도 없으면 이유를 글로 보여 준다", () => {
      expect(view(draftWith({ messages: withReply("없어요") })).primary?.reason).toBe("먼저 정리할 내용을 붙여넣어 주세요.");
    });

    it("가장 마지막 도우미 답을 쓴다", () => {
      const messages: Draft["messages"] = [...withReply("첫 답"), { role: "user", content: "용어만 다시" }, { role: "assistant", content: "마지막 답" }];
      expect(view(draftWith({ source: "원문", messages })).note).toBe("마지막 답");
    });
  });

  describe("aiDown", () => {
    it("AI가 응답하지 않으면 다시 확인하게 한다", () => {
      expect(view(draftWith({ source: "원문" }), { aiDown: true })).toMatchObject({
        state: "aiDown", headline: "AI가 응답하지 않아요", supporting: "연결 상태를 확인한 뒤 다시 확인해 주세요.",
        primary: { action: "recheck", label: "다시 확인", reason: null }, source: "edit",
      });
    });
  });

  describe("failed", () => {
    it("작업이 실패했으면 서버가 남긴 이유를 보여 주고 다시 시도하게 한다", () => {
      expect(view(draftWith({ job: failedJob }))).toMatchObject({
        state: "failed", headline: "정리하지 못했어요",
        supporting: "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.",
        primary: { action: "retry", label: "다시 시도", reason: null }, source: "edit",
      });
    });

    it("이유가 없으면 기본 안내를 쓴다", () => {
      const draft = draftWith({ job: job("failed") });
      expect(view(draft).supporting).toBe("연결 상태를 확인한 뒤 다시 시도해 주세요.");
    });

    it("AI가 꺼져 있으면 다시 시도를 막고 이유를 글로 보여 준다", () => {
      expect(view(draftWith({ job: failedJob }), { aiDown: true }).primary).toEqual({
        action: "retry", label: "다시 시도", reason: "AI가 응답하지 않아요. 연결을 확인한 뒤 다시 시도해 주세요.",
      });
    });

    it("규칙 모드에서는 AI 꺼짐과 상관없이 다시 시도할 수 있다", () => {
      const options = { mode: { ai: false, vision: false }, aiDown: true };
      expect(view(draftWith({ job: failedJob }), options).primary?.reason).toBeNull();
    });
  });

  describe("working", () => {
    it("정리하는 동안에는 주 버튼이 없다", () => {
      expect(view(draftWith({ source: "원문" }), { activity: "organize" })).toMatchObject({
        state: "working", headline: "정리하고 있어요", supporting: "잠시만 기다려 주세요.", primary: null, source: "none",
      });
    });

    it("저장하는 동안에는 저장하고 있다고 말한다", () => {
      expect(view(draftWith({ proposal: found }), { activity: "commit" })).toMatchObject({ state: "working", headline: "저장하고 있어요", primary: null });
    });

    it.each(["queued", "running"] as const)("서버 작업이 %s이면 이 화면이 요청을 보내지 않았어도 working이다", (state) => {
      expect(view(draftWith({ job: job(state) }))).toMatchObject({ state: "working", headline: "정리하고 있어요", primary: null });
    });
  });

  describe("result", () => {
    const filled = proposalWith({
      lecture: lecture(),
      terms: [term({ definition: "기본 단위", aiDefinition: true }), term({ word: "핵", definition: "", aiDefinition: true })],
      problems: [
        problem({ answer: "서울", aiAnswer: true }),
        problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", "나"], aiBlankAnswers: [true, true] }),
      ],
    });

    it("찾은 항목 수를 제목에 쓴다. 강의 노트와 시험과 용어와 문제를 모두 센다", () => {
      const proposal = proposalWith({
        lecture: lecture(), exam: { title: "중간고사", date: "2026-12-15" }, terms: [term(), term({ word: "핵" })],
        problems: [problem(), problem(), problem()],
      });
      expect(view(draftWith({ proposal }))).toMatchObject({
        state: "result", headline: "7개를 찾았어요", source: "fold",
        counts: { lecture: 1, exam: 1, terms: 2, problems: 3, found: 7, selected: 6 },
      });
    });

    it("AI가 채운 값이 없으면 고르라고만 안내한다", () => {
      expect(view(draftWith({ proposal: found })).supporting).toBe("저장할 항목을 골라 주세요.");
    });

    it("AI가 채운 값이 있으면 개수를 알리고 저장하기 전에 확인하라고 한다. 값이 비어 있는 표시는 세지 않는다", () => {
      const result = view(draftWith({ proposal: filled }));
      expect(result.supporting).toBe("AI가 채운 값이 4개 있어요. 저장하기 전에 확인해 주세요.");
      expect(result.counts.aiFilled).toBe(4);
    });

    it("주 버튼에 고른 개수를 쓴다. 시험은 세지 않는다", () => {
      const proposal = proposalWith({
        lecture: lecture({ selected: false }), exam: { title: "중간고사", date: "2026-12-15" },
        terms: [term(), term({ word: "핵", selected: false })], problems: [problem(), problem({ selected: false })],
      });
      expect(view(draftWith({ proposal })).primary).toEqual({ action: "commit", label: "선택한 2개 저장하기", reason: null });
    });

    it("실패 알림이 없고 AI도 응답하면 알림은 비어 있고, 도우미 답은 작은 안내로 남는다", () => {
      const draft = draftWith({ proposal: found, messages: withReply("미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요.") });
      expect(view(draft)).toMatchObject({ notice: null, note: "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요." });
    });

    it("작업이 실패했어도 결과가 있으면 결과 화면에 머물고 알림과 다시 시도를 보인다", () => {
      expect(view(draftWith({ proposal: found, job: failedJob }))).toMatchObject({
        state: "result", notice: { text: failedJob.error, action: "retry", label: "다시 시도", reason: null },
      });
    });

    it("실패한 작업을 다시 시도하려는데 AI가 꺼져 있으면 이유를 달아 막는다", () => {
      expect(view(draftWith({ proposal: found, job: failedJob }), { aiDown: true }).notice).toEqual({
        text: failedJob.error, action: "retry", label: "다시 시도", reason: "AI가 응답하지 않아요. 연결을 확인한 뒤 다시 시도해 주세요.",
      });
    });

    it("AI가 응답하지 않으면 결과 화면에서도 알리고 다시 확인하게 한다", () => {
      expect(view(draftWith({ proposal: found }), { aiDown: true })).toMatchObject({
        state: "result",
        notice: { text: "AI가 응답하지 않아요. 연결 상태를 확인한 뒤 다시 확인해 주세요.", action: "recheck", label: "다시 확인", reason: null },
      });
    });
  });

  describe("저장 버튼을 막는 이유는 정해진 순서로 하나만 보인다", () => {
    const selectedTerm = term({ word: "핵", definition: "" });
    const base = proposalWith({ lecture: lecture(), terms: [selectedTerm] });
    const exam = { title: "  ", date: "2026-12-15" };
    const reasonOf = (draft: Draft) => view(draft).primary?.reason;

    it("고른 것이 하나도 없으면 다른 이유보다 먼저 이것을 말한다", () => {
      const none = proposalWith({ lecture: lecture({ selected: false }), terms: [term({ definition: "", selected: false })], exam });
      expect(reasonOf(draftWith({ revision: 0, proposal: none }))).toBe("저장할 항목을 하나 이상 골라 주세요.");
    });

    it("서버에 저장하지 않은 초안이면 먼저 임시 저장하라고 한다", () => {
      expect(reasonOf(draftWith({ revision: 0, proposal: { ...base, exam } }))).toBe("초안을 먼저 임시 저장해 주세요.");
    });

    it("시험 제목이 비면 시험 제목을 적으라고 한다", () => {
      expect(reasonOf(draftWith({ proposal: { ...base, exam } }))).toBe("시험 제목을 적어 주세요.");
    });

    it("고른 용어의 뜻이 비면 뜻을 적거나 선택을 해제하라고 한다", () => {
      expect(reasonOf(draftWith({ proposal: base }))).toBe("뜻이 비어 있는 용어가 있어요. 뜻을 적거나 선택을 해제해 주세요.");
    });

    it("고르지 않은 용어의 빈 뜻은 막지 않는다", () => {
      const proposal = { ...base, terms: [{ ...selectedTerm, selected: false }] };
      expect(reasonOf(draftWith({ proposal }))).toBeNull();
    });

    it("commitReason은 화면과 같은 값을 돌려준다", () => {
      expect(commitReason(draftWith({ proposal: base }))).toBe("뜻이 비어 있는 용어가 있어요. 뜻을 적거나 선택을 해제해 주세요.");
      expect(commitReason(draftWith({ proposal: found }))).toBeNull();
    });
  });

  describe("saved", () => {
    it("저장한 내용을 요약하고 새로 정리하게 한다", () => {
      expect(view(draftWith({ receipt: finished }))).toMatchObject({
        state: "saved", headline: "저장했어요", supporting: "강의 노트 1개, 문제 3개, 용어 8개를 저장했어요.",
        primary: { action: "new", label: "새로 정리하기", reason: null }, source: "none",
      });
    });

    it.each([
      ["강의 노트 1개, 문제 3개, 용어 8개를 저장했어요.", finished],
      ["강의 노트 1개, 문제 3개, 용어 8개를 저장하고 시험에 연결했어요.", { ...finished, exams: true }],
      ["강의 노트 1개, 문제 3개, 용어 8개를 저장했어요. 이미 있는 용어 2개는 건너뛰었어요.", { ...finished, skippedTerms: 2 }],
      ["강의 노트 1개, 문제 2개를 저장했어요.", { lecture: true, problems: 2, exams: false }],
      ["문제 2개를 저장했어요.", { lecture: false, problems: 2, exams: false }],
      ["새로 저장한 항목은 없어요.", { lecture: false, problems: 0, exams: false }],
      ["새로 저장한 항목은 없어요. 이미 있는 용어 3개는 건너뛰었어요.", { lecture: false, problems: 0, exams: false, terms: 0, skippedTerms: 3 }],
    ] as const)("%s", (expected, receipt) => {
      expect(savedSummary(receipt)).toBe(expected);
    });
  });

  describe("우선순위: 위에서부터 처음 맞는 것이 이긴다", () => {
    const messages = withReply("없어요");
    const table: [string, Draft, ViewOptions, ViewState][] = [
      ["저장을 마친 대화는 작업 중 표시와 결과보다 먼저", draftWith({ receipt: finished, proposal: found, job: job("running") }), { activity: "commit" }, "saved"],
      ["작업이 도는 중이면 결과보다 먼저", draftWith({ proposal: found, job: job("running") }), {}, "working"],
      ["화면이 요청을 보내는 중이면 실패보다 먼저", draftWith({ job: failedJob }), { activity: "organize" }, "working"],
      ["결과가 있으면 실패 알림이 있어도 결과", draftWith({ proposal: found, job: failedJob }), {}, "result"],
      ["결과가 있으면 AI가 꺼져 있어도 결과", draftWith({ proposal: found }), { aiDown: true }, "result"],
      ["실패는 AI 꺼짐보다 먼저", draftWith({ job: failedJob }), { aiDown: true }, "failed"],
      ["AI 꺼짐은 사진만 있는 경우보다 먼저", draftWith({ image }), { aiDown: true }, "aiDown"],
      ["AI 꺼짐은 빈 결과보다 먼저", draftWith({ messages }), { aiDown: true }, "aiDown"],
      ["사진만 있는 경우는 빈 결과보다 먼저", draftWith({ image, messages }), {}, "photoOnly"],
      ["빈 결과는 입력보다 먼저", draftWith({ messages }), {}, "empty"],
      ["아무것도 없으면 입력", draftWith(), {}, "input"],
    ];

    it.each(table)("%s", (_name, draft, options, expected) => {
      expect(view(draft, options).state).toBe(expected);
    });

    it("working만 주 버튼이 없고 나머지 일곱 상태는 주 버튼이 하나 있다", () => {
      const states = new Map(table.map(([, draft, options]) => [view(draft, options).state, view(draft, options)]));
      expect([...states.keys()].sort()).toEqual(["aiDown", "empty", "failed", "input", "photoOnly", "result", "saved", "working"]);
      for (const [state, result] of states) {
        expect(result.headline).not.toBe("");
        expect(result.primary === null).toBe(state === "working");
      }
    });
  });
});

describe("countItems", () => {
  it("종류별 개수와 찾은 개수와 고른 개수를 센다", () => {
    const proposal = proposalWith({
      lecture: lecture({ selected: false }), exam: { title: "중간고사", date: "2026-12-15" },
      terms: [term(), term({ word: "핵", selected: false })], problems: [problem(), problem(), problem({ selected: false })],
    });
    expect(countItems(proposal)).toEqual({ lecture: 1, exam: 1, terms: 2, problems: 3, found: 7, selected: 3, aiFilled: 0 });
  });

  it("빈 초안은 모두 0이다", () => {
    expect(countItems(emptyProposal)).toEqual({ lecture: 0, exam: 0, terms: 0, problems: 0, found: 0, selected: 0, aiFilled: 0 });
  });

  it("AI가 채운 값은 고르지 않은 항목까지 센다. 빈 값에 켜진 표시는 세지 않는다", () => {
    const proposal = proposalWith({
      terms: [term({ aiDefinition: true, selected: false }), term({ definition: "", aiDefinition: true })],
      problems: [
        problem({ aiAnswer: true, selected: false }), problem({ answer: "", aiAnswer: true }),
        problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", ""], aiBlankAnswers: [true, true] }),
      ],
    });
    expect(countItems(proposal).aiFilled).toBe(1 + 1 + 1);
  });

  it("표시 칸이 없거나 길이가 어긋난 낡은 초안도 던지지 않는다", () => {
    const legacy = { ...problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", "나"] }), aiBlankAnswers: undefined } as unknown as ProblemItem;
    const long = problem({ problem: "()이다", answer: "", blankAnswers: ["가"], aiBlankAnswers: [true, true, true] });
    expect(countItems(proposalWith({ problems: [legacy, long] })).aiFilled).toBe(1);
  });
});

describe("다시 요청 메뉴", () => {
  const menu = (over: { proposal?: Proposal; mode?: Mode; aiDown?: boolean } = {}) =>
    requestMenu({ proposal: found, mode: aiMode, aiDown: false, ...over });

  it("항목은 정확히 네 개이고 순서가 고정이다", () => {
    expect(menu().items.map(({ kind, label }) => [kind, label])).toEqual([
      ["terms", "용어만 다시"], ["answers", "문제 답 채우기"], ["lecture", "강의 노트만 다시"], ["custom", "직접 입력"],
    ]);
  });

  it("항목마다 무슨 일이 일어나는지 한 줄로 알려 준다", () => {
    expect(menu().items.map((item) => item.description)).toEqual([
      "용어와 뜻만 새로 만들어요", "비어 있는 답만 채워요", "강의 노트만 새로 만들어요", "하고 싶은 일을 직접 적어요",
    ]);
  });

  it("막히는 일이 없으면 메뉴도 항목도 열려 있다", () => {
    const open = proposalWith({ problems: [problem({ answer: "" })] });
    const result = menu({ proposal: open });
    expect(result.blocked).toBeNull();
    expect(result.items.every((item) => item.reason === null)).toBe(true);
  });

  it("규칙 모드에서는 메뉴 전체를 막고 직접 고치라고 안내한다", () => {
    expect(menu({ mode: { ai: false, vision: false } }).blocked)
      .toBe("기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.");
  });

  it("AI가 응답하지 않으면 메뉴 전체를 막는다", () => {
    expect(menu({ aiDown: true }).blocked).toBe("AI가 응답하지 않아요. 연결을 확인한 뒤 다시 시도해 주세요.");
  });

  it("규칙 모드 안내가 AI 꺼짐 안내보다 먼저다", () => {
    expect(menu({ mode: { ai: false, vision: false }, aiDown: true }).blocked)
      .toBe("기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.");
  });

  it("채울 빈 답이 없으면 문제 답 채우기만 이유를 달아 막는다", () => {
    const result = menu({ proposal: proposalWith({ problems: [problem()] }) });
    expect(result.items.map((item) => item.reason)).toEqual([null, "채울 빈 답이 없어요.", null, null]);
  });

  it("고르지 않은 문제의 빈 답도 채울 대상으로 센다", () => {
    const proposal = proposalWith({ problems: [problem(), problem({ answer: "", selected: false })] });
    expect(menu({ proposal }).items[1].reason).toBeNull();
  });

  it("빈칸 문제는 빈칸 답이 하나라도 비면 채울 대상이다", () => {
    const proposal = proposalWith({ problems: [problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", " "] })] });
    expect(menu({ proposal }).items[1].reason).toBeNull();
  });

  it("직접 입력은 요청 내용이 비어 있으면 이유를 보여 준다", () => {
    expect(customRequestReason("")).toBe("요청 내용을 적어 주세요.");
    expect(customRequestReason("  \n ")).toBe("요청 내용을 적어 주세요.");
    expect(customRequestReason(" 용어를 10개만 추려 줘 ")).toBeNull();
  });
});

describe("AI가 채운 값 읽기", () => {
  it("뜻이 있을 때만 채운 뜻으로 읽는다", () => {
    expect(definitionFilled(term({ aiDefinition: true }))).toBe(true);
    expect(definitionFilled(term({ aiDefinition: true, definition: "  " }))).toBe(false);
    expect(definitionFilled(term({ aiDefinition: false }))).toBe(false);
  });

  it("답이 있을 때만 채운 답으로 읽는다", () => {
    expect(answerFilled(problem({ aiAnswer: true }))).toBe(true);
    expect(answerFilled(problem({ aiAnswer: true, answer: "" }))).toBe(false);
    expect(answerFilled(problem({ aiAnswer: false }))).toBe(false);
  });

  it("빈칸 답은 번호마다 읽고, 값이 비면 읽지 않는다", () => {
    const item = problem({ problem: "()와 ()와 ()", answer: "", blankAnswers: ["가", "", "다"], aiBlankAnswers: [true, true, false] });
    expect([0, 1, 2, 3].map((index) => blankFilled(item, index))).toEqual([true, false, false, false]);
  });

  it("표시 칸이 없는 낡은 초안은 모두 꺼진 값으로 읽는다", () => {
    const old = { word: "세포", definition: "뜻", selected: true } as unknown as TermItem;
    const oldProblem = { problem: "()이다", answer: "", blankAnswers: ["가"], selected: true } as unknown as ProblemItem;
    expect([definitionFilled(old), answerFilled(oldProblem), blankFilled(oldProblem, 0)]).toEqual([false, false, false]);
  });
});

describe("값을 고치면 AI가 채움 표시가 꺼진다", () => {
  const marked = proposalWith({
    terms: [term({ definition: "기본 단위", aiDefinition: true }), term({ word: "핵", definition: "유전 물질", aiDefinition: true })],
    problems: [
      problem({ answer: "서울", aiAnswer: true }),
      problem({ problem: "()은 ()이다", answer: "", blankAnswers: ["가", "나"], aiBlankAnswers: [true, true] }),
    ],
  });

  it("용어 뜻을 고치면 그 용어의 표시만 끈다", () => {
    const next = editTermDefinition(marked, 0, "고친 뜻");
    expect(next.terms[0]).toMatchObject({ word: "세포", definition: "고친 뜻", aiDefinition: false });
    expect(next.terms[1]).toBe(marked.terms[1]);
  });

  it("뜻을 모두 지워도 표시는 꺼진다", () => {
    expect(editTermDefinition(marked, 1, "").terms[1]).toMatchObject({ definition: "", aiDefinition: false });
  });

  it("답을 고치면 그 문제의 답 표시만 끈다", () => {
    const next = editProblemAnswer(marked, 0, "부산");
    expect(next.problems[0]).toMatchObject({ answer: "부산", aiAnswer: false });
    expect(next.problems[1]).toBe(marked.problems[1]);
  });

  it("빈칸 답을 고치면 그 빈칸의 표시만 끄고 나머지 빈칸은 그대로 둔다", () => {
    const next = editBlankAnswer(marked, 1, 0, "고친 답");
    expect(next.problems[1]).toMatchObject({ blankAnswers: ["고친 답", "나"], aiBlankAnswers: [false, true] });
    expect(next.problems[0]).toBe(marked.problems[0]);
  });

  it("범위 밖 빈칸 번호는 아무 값도 바꾸지 않는다", () => {
    const next = editBlankAnswer(marked, 1, 5, "없는 빈칸");
    expect(next.problems[1]).toMatchObject({ blankAnswers: ["가", "나"], aiBlankAnswers: [true, true] });
  });

  it("낱말을 고치거나 선택을 바꾸거나 기존 문제를 고르는 것은 표시를 건드리지 않는다", () => {
    expect(patchTerm(marked, 0, { word: "세포막" }).terms[0]).toMatchObject({ word: "세포막", aiDefinition: true });
    expect(patchTerm(marked, 0, { selected: false }).terms[0]).toMatchObject({ selected: false, aiDefinition: true });
    expect(patchProblem(marked, 0, { selected: false }).problems[0]).toMatchObject({ selected: false, aiAnswer: true });
    expect(patchProblem(marked, 1, { existingId: id }).problems[1]).toMatchObject({ existingId: id, aiBlankAnswers: [true, true] });
    expect(patchProblem(patchProblem(marked, 1, { existingId: id }), 1, { existingId: undefined }).problems[1].existingId).toBeUndefined();
  });

  it("문제 본문을 고칠 때 빈칸 수가 그대로면 빈칸 답과 표시를 함께 남긴다", () => {
    const next = editProblemText(marked, 1, "()은 정말 ()이다");
    expect(next.problems[1]).toMatchObject({ blankAnswers: ["가", "나"], aiBlankAnswers: [true, true], aiAnswer: false });
  });

  it("빈칸 수가 바뀌면 지워지는 빈칸 답과 함께 표시도 모두 끈다", () => {
    const next = editProblemText(marked, 1, "()은 ()이고 ()이다");
    expect(next.problems[1]).toMatchObject({ blankAnswers: ["", "", ""], aiBlankAnswers: [false, false, false] });
  });

  it("빈칸이 없어지면 빈칸 표시는 비우고 일반 답과 그 표시는 그대로 둔다", () => {
    const next = editProblemText(marked, 0, "한국의 수도는?");
    expect(next.problems[0]).toMatchObject({ answer: "서울", aiAnswer: true, blankAnswers: [], aiBlankAnswers: [] });
    expect(editProblemText(marked, 1, "이다").problems[1]).toMatchObject({ blankAnswers: [], aiBlankAnswers: [] });
  });

  it("빈칸이 새로 생기면 지워지는 일반 답의 표시도 끈다", () => {
    const next = editProblemText(marked, 0, "()의 수도는?");
    expect(next.problems[0]).toMatchObject({ answer: "", aiAnswer: false, blankAnswers: [""], aiBlankAnswers: [false] });
  });

  it("빈칸 수가 그대로여도 표시 칸이 없거나 짧은 낡은 초안은 빈칸 답 길이에 맞춰 채운다", () => {
    const old = { ...problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", "나"] }), aiBlankAnswers: undefined } as unknown as ProblemItem;
    const short = problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", "나"], aiBlankAnswers: [true] });
    expect(editProblemText(proposalWith({ problems: [old] }), 0, "()와 또 ()").problems[0].aiBlankAnswers).toEqual([false, false]);
    expect(editProblemText(proposalWith({ problems: [short] }), 0, "()와 또 ()").problems[0].aiBlankAnswers).toEqual([true, false]);
  });

  it("낡은 초안의 빈칸 답을 고쳐도 던지지 않고 길이를 맞춘다", () => {
    const old = { ...problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", "나"] }), aiBlankAnswers: undefined } as unknown as ProblemItem;
    expect(editBlankAnswer(proposalWith({ problems: [old] }), 0, 1, "고침").problems[0])
      .toMatchObject({ blankAnswers: ["가", "고침"], aiBlankAnswers: [false, false] });
  });

  it("고치는 쪽은 받은 값을 바꾸지 않고 새 값을 돌려준다", () => {
    const before = structuredClone(marked);
    editTermDefinition(marked, 0, "x"); editProblemAnswer(marked, 0, "x"); editBlankAnswer(marked, 1, 0, "x");
    editProblemText(marked, 1, "()"); patchTerm(marked, 0, { word: "x" }); patchProblem(marked, 0, { selected: false });
    expect(marked).toEqual(before);
  });
});

describe("배지", () => {
  const known = knownWordSet([{ word: "세포" }]);

  it("AI가 채운 뜻에는 AI가 채움을 단다", () => {
    expect(termBadges(term({ word: "핵", aiDefinition: true }), known)).toEqual(["AI가 채움"]);
  });

  it("용어사전에 이미 있는 용어는 고르지 않아도 알린다", () => {
    expect(termBadges(term({ selected: false }), known)).toEqual(["이미 있는 용어"]);
  });

  it("고른 용어의 뜻이 비면 확인 필요를 단다. 고르지 않았으면 달지 않는다", () => {
    expect(termBadges(term({ word: "핵", definition: "" }), known)).toEqual(["확인 필요"]);
    expect(termBadges(term({ word: "핵", definition: "", selected: false }), known)).toEqual([]);
  });

  it("AI가 채웠어도 뜻이 비어 있으면 채움 배지는 달지 않는다", () => {
    expect(termBadges(term({ word: "핵", definition: "", aiDefinition: true }), known)).toEqual(["확인 필요"]);
  });

  it("배지 순서는 AI가 채움, 이미 있는 용어, 확인 필요다", () => {
    expect(termBadges(term({ aiDefinition: true }), known)).toEqual(["AI가 채움", "이미 있는 용어"]);
    expect(termBadges(term({ definition: "" }), known)).toEqual(["이미 있는 용어", "확인 필요"]);
  });

  describe("문제", () => {
    const candidates = matchingNotes([{ problem: "수도는?" }]);

    it("AI가 채운 답에는 AI가 채움을 단다", () => {
      expect(problemBadges(problem({ problem: "중심지는?", aiAnswer: true }), candidates)).toEqual(["AI가 채움"]);
    });

    it("AI가 채운 빈칸 답이 하나라도 있으면 AI가 채움을 한 번만 단다", () => {
      const item = problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", "나"], aiBlankAnswers: [true, true] });
      expect(problemBadges(item, candidates)).toEqual(["AI가 채움"]);
    });

    it("고른 문제의 답이 비면 확인 필요를 단다", () => {
      expect(problemBadges(problem({ problem: "중심지는?", answer: "" }), candidates)).toEqual(["확인 필요"]);
      const blank = problem({ problem: "()와 ()", answer: "", blankAnswers: ["가", ""] });
      expect(problemBadges(blank, candidates)).toEqual(["확인 필요"]);
    });

    it("같은 문제가 이미 있으면 확인 필요를 단다", () => {
      expect(problemBadges(problem(), candidates)).toEqual(["확인 필요"]);
    });

    it("채움과 확인 필요가 함께 올 수 있고 순서는 채움이 먼저다", () => {
      expect(problemBadges(problem({ aiAnswer: true }), candidates)).toEqual(["AI가 채움", "확인 필요"]);
    });

    it("기존 문제에 연결했거나 고르지 않은 문제에는 확인 필요를 달지 않는다", () => {
      expect(problemBadges(problem({ answer: "", existingId: id }), candidates)).toEqual([]);
      expect(problemBadges(problem({ answer: "", selected: false }), candidates)).toEqual([]);
    });

    it("표시 칸이 없는 낡은 초안은 던지지 않는다", () => {
      const old = { problem: "()이다", answer: "", blankAnswers: ["가"], selected: true } as unknown as ProblemItem;
      expect(problemBadges(old, candidates)).toEqual([]);
    });
  });

  describe("시험", () => {
    it("제목이 비어 있는 시험에만 확인 필요를 단다", () => {
      expect(examBadges({ title: " ", date: "2026-12-15" })).toEqual(["확인 필요"]);
      expect(examBadges({ title: "중간고사", date: "2026-12-15" })).toEqual([]);
    });
  });
});

describe("행 요약", () => {
  it("강의 노트는 제목을 보이고, 비면 제목 없음이라고 쓴다", () => {
    expect(lectureSummary(lecture({ title: " 세포 생물학 " }))).toBe("세포 생물학");
    expect(lectureSummary(lecture({ title: "  " }))).toBe("제목 없음");
  });

  it("용어는 낱말과 뜻을 이어 쓰고, 뜻이 없으면 낱말만 쓴다", () => {
    expect(termSummary(term())).toBe("세포 — 생물의 기본 단위");
    expect(termSummary(term({ definition: "" }))).toBe("세포");
    expect(termSummary(term({ word: " ", definition: "" }))).toBe("용어 없음");
  });

  it("문제는 첫 줄만 쓰고 길면 말줄임표로 줄인다", () => {
    expect(problemSummary(problem({ problem: "첫 줄\n둘째 줄" }))).toBe("첫 줄");
    expect(problemSummary(problem({ problem: "a".repeat(60) }))).toBe("a".repeat(60));
    expect(problemSummary(problem({ problem: "a".repeat(61) }))).toBe(`${"a".repeat(60)}…`);
    expect(problemSummary(problem({ problem: "" }))).toBe("내용 없음");
  });

  it("긴 글은 글자 단위로 자르고 이모지를 반으로 쪼개지 않는다", () => {
    expect(problemSummary(problem({ problem: "😀".repeat(61) }))).toBe(`${"😀".repeat(60)}…`);
  });

  it("용어 요약도 길면 줄인다", () => {
    expect(termSummary(term({ word: "단어", definition: "뜻".repeat(100) })).endsWith("…")).toBe(true);
  });

  it("시험은 제목과 날짜를 쓰고 제목이 비면 제목 없음이라고 쓴다", () => {
    expect(examSummary({ title: "중간고사", date: "2026-12-15" })).toBe("중간고사 · 2026-12-15");
    expect(examSummary({ title: " ", date: "2026-12-15" })).toBe("제목 없음 · 2026-12-15");
  });
});

describe("시험 연결 선택", () => {
  const exams = [{ id, title: "기말고사", date: "2026-12-20" }];

  it("선택 값은 기존 시험이면 그 아이디, 새 시험이면 new, 연결 안 함이면 빈 문자열이다", () => {
    expect(examChoice({ title: "기말고사", date: "2026-12-20", existingId: id })).toBe(id);
    expect(examChoice({ title: "", date: "2026-12-20" })).toBe("new");
    expect(examChoice(null)).toBe("");
  });

  it("기존 시험을 고르면 그 시험의 제목과 날짜를 가져온다", () => {
    expect(chooseExam(id, exams, "2026-12-02")).toEqual({ existingId: id, title: "기말고사", date: "2026-12-20" });
  });

  it("새 시험은 제목이 빈 채로 오늘 날짜를 넣는다", () => {
    expect(chooseExam("new", exams, "2026-12-02")).toEqual({ title: "", date: "2026-12-02" });
  });

  it("연결 안 함이나 알 수 없는 값은 시험을 없앤다", () => {
    expect(chooseExam("", exams, "2026-12-02")).toBeNull();
    expect(chooseExam("22222222-2222-4222-8222-222222222222", exams, "2026-12-02")).toBeNull();
  });
});

describe("강의 노트와 시험 고치기", () => {
  it("강의 노트의 한 칸만 바꾸고 나머지는 둔다", () => {
    const proposal = proposalWith({ lecture: lecture() });
    expect(patchLecture(proposal, { title: "새 제목" }).lecture).toEqual({ ...lecture(), title: "새 제목" });
    expect(proposal.lecture?.title).toBe("세포");
  });

  it("시험의 한 칸만 바꾸고 나머지는 둔다", () => {
    const proposal = proposalWith({ exam: { title: "", date: "2026-12-02" } });
    expect(patchExam(proposal, { title: "중간고사" }).exam).toEqual({ title: "중간고사", date: "2026-12-02" });
  });

  it("고칠 대상이 없으면 그대로 돌려준다", () => {
    expect(patchLecture(emptyProposal, { title: "x" })).toBe(emptyProposal);
    expect(patchExam(emptyProposal, { title: "x" })).toBe(emptyProposal);
  });
});

describe("modeLabel", () => {
  it.each([
    [{ ai: true, vision: false }, false, "로컬 LLM"],
    [{ ai: true, vision: true }, true, "AI 꺼짐"],
    [{ ai: false, vision: false }, false, "기본 정리 모드"],
    [{ ai: false, vision: false }, true, "기본 정리 모드"],
  ] as const)("%j, aiDown=%s 이면 %s", (mode, aiDown, expected) => {
    expect(modeLabel(mode, aiDown)).toBe(expected);
  });
});

describe("요청 본문", () => {
  const sending = draftWith({ revision: 3, source: "원문", image: null, proposal: proposalWith({ lecture: lecture() }) });
  const base = { id, revision: 3, source: "원문", image: null, proposal: sending.proposal };

  it("저장과 일괄 저장은 대화 상태를 그대로 담는다", () => {
    expect(draftBody(sending, "save")).toEqual({ action: "save", ...base });
    expect(draftBody(sending, "commit")).toEqual({ action: "commit", ...base });
  });

  it.each(["organize", "terms", "answers", "lecture"] as const)("%s 요청은 kind를 명시하고 command를 보내지 않는다", (kind) => {
    const body = sendBody(sending, kind, "무시될 문구");
    expect(body).toEqual({ action: "send", ...base, kind });
    expect("command" in body).toBe(false);
  });

  it("직접 입력은 kind를 custom으로 명시하고 앞뒤 공백을 자른 command를 보낸다", () => {
    expect(sendBody(sending, "custom", "  용어를 10개만 추려 줘 \n")).toEqual({ action: "send", ...base, kind: "custom", command: "용어를 10개만 추려 줘" });
  });
});
