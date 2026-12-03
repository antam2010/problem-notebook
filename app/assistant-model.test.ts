import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  draftAction, emptyDraft, emptyProposal, hasEmptyAnswers, normalizeDraft, previewProposal, proposalSchema, requestKinds, requestLabels,
  type Proposal,
} from "./assistant-model";
import * as modulesApi from "./assistant-modules";

// 지금 동작을 고정하는 테스트다. 기대값은 코드가 실제로 돌려주는 값이며, 바람직한 동작을 뜻하지 않는다.
const emptySourceReply = "원문 입력칸에 메모나 문제를 붙여넣어 주세요.";
const editInCardReply = "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요.";
const draftedReply = "붙여넣은 원문에서 초안을 만들었어요. 초안에서 내용과 시험 연결을 확인해 주세요.";

const exam = { title: "중간고사", date: "2026-12-15" };
const draftId = "11111111-1111-4111-8111-111111111111";
const noteId = "22222222-2222-4222-8222-222222222222";

function proposalWith(changes: Partial<Proposal> = {}): Proposal {
  return { lecture: null, problems: [], exam, terms: [], ...changes };
}

describe("previewProposal", () => {
  it("응답 문구 1: 원문이 공백뿐이면 안내 문구와 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith();
    const result = previewProposal(" \n\t", "문제 만들어줘", proposal);

    expect(result.reply).toBe(emptySourceReply);
    expect(result.proposal).toBe(proposal);
  });

  it("응답 문구 2: 이미 문제가 있으면 카드 수정 안내와 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith({ problems: [{ problem: "지구는 둥글다", answer: "참", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }] });
    const result = previewProposal("1. 새 원문 / 답", "문제 만들어줘", proposal);

    expect(result.reply).toBe(editInCardReply);
    expect(result.proposal).toBe(proposal);
  });

  it("응답 문구 2: 문제가 없어도 강의가 있으면 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith({ lecture: { title: "세포", description: "", body: "세포 본문", selected: true } });
    const result = previewProposal("1. 새 원문 / 답", "문제 만들어줘", proposal);

    expect(result.reply).toBe(editInCardReply);
    expect(result.proposal).toBe(proposal);
  });

  // 규칙 모드가 만든 문제는 AI가 채운 값이 없으므로 채움 표시가 모두 꺼져 있고, 빈칸 표시는 빈칸 수와 같은 길이다.
  it("응답 문구 3: 번호 붙은 줄을 문제로 나누고, `/`·`/ 답:`으로 답을 가르며 exam은 그대로 통과시킨다", () => {
    const proposal = proposalWith();
    const result = previewProposal("1. 지구는 ()이다 / 답: 둥글다\n2. 물의 끓는점 / 100도", "문제 정리", proposal);

    expect(result.reply).toBe(draftedReply);
    expect(result.proposal).toEqual({
      lecture: null,
      problems: [
        { problem: "지구는 ()이다", answer: "", blankAnswers: ["둥글다"], aiAnswer: false, aiBlankAnswers: [false], selected: true },
        { problem: "물의 끓는점", answer: "100도", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      ],
      exam,
      terms: [],
    });
    expect(result.proposal.exam).toBe(exam);
  });

  it.each([
    ["3.1 운동은 몇 년에 일어났나 / 1919", "3.1 운동은 몇 년에 일어났나"],
    ["1. 6.25 전쟁이 시작된 해 / 1950", "6.25 전쟁이 시작된 해"],
    ["1.세포는 생명의 단위다 / 참", "세포는 생명의 단위다"],
  ])("목록 번호만 떼고 숫자로 시작하는 문제는 그대로 둔다: %s", (source, problem) => {
    const result = previewProposal(source, "문제 정리", proposalWith());

    expect(result.proposal.problems.map((entry) => entry.problem)).toEqual([problem]);
  });

  it("`문제:`·`답:` 형식 원문은 parseProblemPaste 결과를 그대로 쓴다", () => {
    const result = previewProposal("문제: 수도는 ()\n답: 1. 서울", "문제 정리", proposalWith());

    expect(result.proposal.problems).toEqual([
      { problem: "수도는 ()", answer: "", blankAnswers: ["서울"], aiAnswer: false, aiBlankAnswers: [false], selected: true },
    ]);
  });

  it("쉼표로 나눈 답 수가 빈칸 수와 같으면 차례로 채우고, 다르면 빈칸 답을 모두 빈 문자열로 둔다", () => {
    const result = previewProposal("1. ()와 ()는 행성 / 지구, 화성\n2. ()와 ()는 위성 / 달", "문제 정리", proposalWith());

    expect(result.proposal.problems).toEqual([
      { problem: "()와 ()는 행성", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, false], selected: true },
      { problem: "()와 ()는 위성", answer: "", blankAnswers: ["", ""], aiAnswer: false, aiBlankAnswers: [false, false], selected: true },
    ]);
  });

  it("`/`가 여러 번이면 첫 조각이 문제이고 나머지는 ` / `로 이어 답이 되며, `\\n정답:` 줄도 답 구분으로 쓴다", () => {
    const result = previewProposal("1. 삼원색 / 빨강 / 초록 / 파랑\n2. 광합성 장소\n정답: 엽록체", "문제 정리", proposalWith());

    expect(result.proposal.problems).toEqual([
      { problem: "삼원색", answer: "빨강 / 초록 / 파랑", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      { problem: "광합성 장소", answer: "엽록체", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
    ]);
  });

  it("빈칸이 100개를 넘는 줄은 스키마 검사에서 떨어져 버려진다", () => {
    const result = previewProposal(`1. ${"()".repeat(101)}\n2. 남는 문제 / 답`, "문제 정리", proposalWith());

    expect(result.reply).toBe(draftedReply);
    expect(result.proposal.problems).toEqual([{ problem: "남는 문제", answer: "답", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }]);
  });

  it("번호 붙은 줄은 30개까지만 문제로 만든다", () => {
    const source = Array.from({ length: 31 }, (_, index) => `${index + 1}. 문제 ${index + 1} / 답 ${index + 1}`).join("\n");
    const problems = previewProposal(source, "문제 정리", proposalWith()).proposal.problems;

    expect(problems).toHaveLength(30);
    expect(problems.at(-1)).toEqual({ problem: "문제 30", answer: "답 30", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true });
  });

  it.each(["강의로 정리해줘", "필기 정리", "메모로 남겨줘"])("명령 `%s`: 문제 없이 원문 전체를 강의로 만들고 제목은 첫 줄 60자, 소개는 다음 줄", (command) => {
    const source = `  ${"가".repeat(130)}\n1. 세포는 생명의 단위다 / 답\n  `;
    const result = previewProposal(source, command, proposalWith());

    expect(result.reply).toBe(draftedReply);
    expect(result.proposal).toEqual({
      lecture: { title: "가".repeat(60), description: "세포는 생명의 단위다 / 답", body: `${"가".repeat(130)}\n1. 세포는 생명의 단위다 / 답`, selected: true },
      problems: [],
      exam,
      terms: [],
    });
  });

  it("명령에 강의와 문제·시험이 함께 있으면 강의를 만들지 않고 문제로 나눈다", () => {
    const result = previewProposal("1. 세포는 생명의 단위다 / 참", "강의 내용으로 시험 문제 만들어줘", proposalWith());

    expect(result.proposal.lecture).toBeNull();
    expect(result.proposal.problems).toEqual([{ problem: "세포는 생명의 단위다", answer: "참", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }]);
  });
});

describe("previewProposal 용어", () => {
  const termsReply = "붙여넣은 원문에서 용어 초안을 만들었어요. 초안에서 용어와 뜻을 확인해 주세요.";
  const noTermsReply = "'용어: 뜻' 형식의 줄을 찾지 못했어요. 한 줄에 하나씩 '용어: 뜻'으로 적어 주세요.";

  it("명령에 용어 낱말이 있으면 `용어: 뜻` 줄을 terms에 담고 다른 칸은 그대로 둔다", () => {
    const proposal = proposalWith();
    const result = previewProposal("광합성: 양분 만들기\n세포: 기본 단위", "용어 정리", proposal);

    expect(result.reply).toBe(termsReply);
    expect(result.proposal).toEqual({
      ...proposal,
      terms: [
        { word: "광합성", definition: "양분 만들기", aiDefinition: false, selected: true },
        { word: "세포", definition: "기본 단위", aiDefinition: false, selected: true },
      ],
    });
    expect(result.proposal.exam).toBe(exam);
  });

  it("용어 줄이 하나도 없으면 형식 안내와 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith();
    const result = previewProposal("콜론 없는 글", "단어 뜻 정리", proposal);

    expect(result.reply).toBe(noTermsReply);
    expect(result.proposal).toBe(proposal);
  });

  it("이미 용어가 있으면 카드 수정 안내와 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith({ terms: [{ word: "세포", definition: "", aiDefinition: false, selected: true }] });
    const result = previewProposal("광합성: 양분", "용어 정리", proposal);

    expect(result.reply).toBe(editInCardReply);
    expect(result.proposal).toBe(proposal);
  });
});

// 정리하기 버튼(REQ-ASSIST-031): 요청 문구 없이 원문의 강의 노트·용어·문제를 기본 규칙으로 한 번에 만든다.
describe("previewProposal 정리하기 (규칙 모드)", () => {
  const organizedReply = "붙여넣은 원문을 기본 규칙으로 정리했어요. 항목을 펼쳐 확인하고 고쳐 주세요.";
  const note = [
    "세포 이야기",
    "세포는 생명의 기본 단위다.",
    "광합성: 빛으로 양분을 만드는 과정",
    "1. 지구는 ()이다 / 둥글다",
    "2. 물의 끓는점 / 100도",
  ].join("\n");

  it("빈 초안: 원문 전체를 강의로, `용어: 뜻` 줄을 용어로, 번호 붙은 줄을 문제로 채움 표시 없이 만든다", () => {
    const result = previewProposal(note, "", emptyProposal, "organize");

    expect(result.reply).toBe(organizedReply);
    expect(result.proposal).toEqual({
      lecture: { title: "세포 이야기", description: "세포는 생명의 기본 단위다.", body: note, selected: true },
      problems: [
        { problem: "지구는 ()이다", answer: "", blankAnswers: ["둥글다"], aiAnswer: false, aiBlankAnswers: [false], selected: true },
        { problem: "물의 끓는점", answer: "100도", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      ],
      exam: null,
      terms: [{ word: "광합성", definition: "빛으로 양분을 만드는 과정", aiDefinition: false, selected: true }],
    });
  });

  it("요청 문구는 쓰지 않는다: 문구가 있어도 같은 결과다", () => {
    expect(previewProposal(note, "용어 정리", emptyProposal, "organize")).toEqual(previewProposal(note, "", emptyProposal, "organize"));
  });

  it("번호 붙은 줄이 없는 필기는 문제 없이 강의와 용어만 만든다(필기 전체를 문제 하나로 만들지 않는다)", () => {
    const result = previewProposal("세포 이야기\n광합성: 양분 만들기", "", emptyProposal, "organize");

    expect(result.proposal.problems).toEqual([]);
    expect(result.proposal.lecture).toEqual({ title: "세포 이야기", description: "광합성: 양분 만들기", body: "세포 이야기\n광합성: 양분 만들기", selected: true });
    expect(result.proposal.terms).toEqual([{ word: "광합성", definition: "양분 만들기", aiDefinition: false, selected: true }]);
  });

  it("`문제:`·`답:` 형식 원문은 그 문제를 만든다", () => {
    const result = previewProposal("문제: 수도는 ()\n답: 1. 서울", "", emptyProposal, "organize");

    expect(result.proposal.problems).toEqual([
      { problem: "수도는 ()", answer: "", blankAnswers: ["서울"], aiAnswer: false, aiBlankAnswers: [false], selected: true },
    ]);
    expect(result.proposal.terms).toEqual([]);
  });

  it("시험은 만들지 않고 받은 값을 그대로 둔다", () => {
    expect(previewProposal(note, "", emptyProposal, "organize").proposal.exam).toBeNull();
    expect(previewProposal(note, "", proposalWith(), "organize").proposal.exam).toBe(exam);
  });

  it("원문이 공백뿐이면 안내 문구와 받은 proposal을 그대로 돌려준다", () => {
    const proposal = proposalWith();
    const result = previewProposal(" \n", "", proposal, "organize");

    expect(result.reply).toBe(emptySourceReply);
    expect(result.proposal).toBe(proposal);
  });

  it.each([
    ["문제", proposalWith({ problems: [{ problem: "문제", answer: "답", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }] })],
    ["강의", proposalWith({ lecture: { title: "세포", description: "", body: "본문", selected: true } })],
    ["용어", proposalWith({ terms: [{ word: "세포", definition: "", aiDefinition: false, selected: true }] })],
  ])("이미 %s 결과가 있으면 카드 수정 안내와 받은 proposal을 그대로 돌려준다", (_, proposal) => {
    const result = previewProposal(note, "", proposal, "organize");

    expect(result.reply).toBe(editInCardReply);
    expect(result.proposal).toBe(proposal);
  });
});

describe("previewProposal 다시 요청 종류 (규칙 모드)", () => {
  const unavailableReply = "기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.";
  const filled = proposalWith({
    lecture: { title: "세포", description: "", body: "본문", selected: true },
    problems: [{ problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }],
    terms: [{ word: "세포", definition: "", aiDefinition: false, selected: true }],
  });

  it.each(["terms", "answers", "lecture"] as const)("%s: 초안을 바꾸지 않고 다시 요청을 쓸 수 없다고 알린다", (kind) => {
    for (const proposal of [filled, emptyProposal]) {
      const result = previewProposal("광합성: 양분 만들기\n1. 문제 / 답", "다시", proposal, kind);

      expect(result.reply).toBe(unavailableReply);
      expect(result.proposal).toBe(proposal);
    }
  });

  it.each(["terms", "answers", "lecture"] as const)("%s: 원문이 공백뿐이면 원문 안내가 먼저다", (kind) => {
    expect(previewProposal("  ", "다시", filled, kind).reply).toBe(emptySourceReply);
  });

  it.each([undefined, "custom"] as const)("종류가 %s이면 요청 문구로 만드는 지금 방식 그대로다", (kind) => {
    for (const [source, command, proposal] of [
      ["1. 지구는 ()이다 / 답: 둥글다\n2. 물의 끓는점 / 100도", "문제 정리", proposalWith()],
      ["광합성: 양분 만들기\n세포: 기본 단위", "용어 정리", proposalWith()],
      ["세포 이야기\n본문", "강의로 정리해줘", proposalWith()],
      ["1. 새 원문 / 답", "문제 만들어줘", filled],
      ["", "문제 만들어줘", proposalWith()],
    ] as const) {
      expect(previewProposal(source, command, proposal, kind)).toEqual(previewProposal(source, command, proposal));
    }
  });
});

describe("요청 종류와 채울 답 확인", () => {
  it("요청 종류 목록은 정리하기·용어만 다시·문제 답 채우기·강의 노트만 다시·직접 입력이다", () => {
    expect(requestKinds).toEqual(["organize", "terms", "answers", "lecture", "custom"]);
  });

  it("assistant-model이 assistant-modules의 요청 종류 도구를 그대로 다시 내보낸다(화면과 서버가 같은 것을 쓴다)", () => {
    expect(requestLabels).toBeDefined();
    expect(requestLabels).toBe(modulesApi.requestLabels);
    expect(hasEmptyAnswers).toBeTypeOf("function");
    expect(hasEmptyAnswers).toBe(modulesApi.hasEmptyAnswers);
    expect(requestKinds).toBeDefined();
    expect(requestKinds).toBe(modulesApi.requestKinds);
  });

  it("hasEmptyAnswers는 초안 proposal을 그대로 받는다", () => {
    expect(hasEmptyAnswers(emptyProposal)).toBe(false);
    expect(hasEmptyAnswers(proposalWith({ problems: [{ problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: false }] }))).toBe(true);
  });
});

// 채움 표시가 생기기 전에 저장한 초안(DB의 JSON)을 읽을 때 쓴다. 타입이 거짓말을 할 수 있는 입력이라 오류 없이 채운다.
describe("normalizeDraft (이전 초안 읽기)", () => {
  const legacy = {
    id: draftId, revision: 3, updatedAt: 1, source: "원문", image: null, receipt: null,
    messages: [{ role: "user" as const, content: "문제 정리" }],
    job: { token: "t", state: "failed" as const, lease: 0, error: "실패" },
    proposal: {
      lecture: null,
      problems: [
        { problem: "수도는?", answer: "서울", blankAnswers: [], selected: true },
        { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], selected: false, existingId: noteId },
      ],
      exam: null,
    },
  };

  it("용어 칸과 채움 표시가 모두 없는 이전 초안도 읽는다: 모든 값을 AI가 채우지 않은 것으로 본다", () => {
    const result = normalizeDraft(legacy);

    expect(result.proposal.terms).toEqual([]);
    expect(result.proposal.problems).toEqual([
      { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true },
      { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, false], selected: false, existingId: noteId },
    ]);
  });

  it("용어 뜻의 표시가 없으면 거짓으로, 있으면 그대로 둔다", () => {
    const result = normalizeDraft({
      ...legacy,
      proposal: { ...legacy.proposal, terms: [
        { word: "세포", definition: "기본 단위", selected: true },
        { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
      ] },
    });

    expect(result.proposal.terms).toEqual([
      { word: "세포", definition: "기본 단위", aiDefinition: false, selected: true },
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
    ]);
  });

  it("빈칸 표시 목록은 빈칸 답 수에 맞춘다: 모자라면 꺼진 값으로 채우고, 넘치면 자르고, 빈칸이 없으면 비운다", () => {
    const blanks = { problem: "()와 ()와 ()는 행성이다.", answer: "", blankAnswers: ["가", "나", "다"], selected: true };
    const result = normalizeDraft({
      ...legacy,
      proposal: { ...legacy.proposal, problems: [
        { ...blanks, aiBlankAnswers: [true] },
        { ...blanks, aiBlankAnswers: [false, true, true, true, true] },
        { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [true], selected: true },
      ] },
    });

    expect(result.proposal.problems.map((entry) => entry.aiBlankAnswers)).toEqual([[true, false, false], [false, true, true], []]);
    expect(result.proposal.problems[2].aiAnswer).toBe(true);
  });

  it("표시 값이 참·거짓이 아니면 거짓으로 읽고, 표시 목록이 목록이 아니어도 오류 없이 읽는다", () => {
    const odd = { problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"], selected: true, aiAnswer: "yes", aiBlankAnswers: "no" };
    const result = normalizeDraft({ ...legacy, proposal: { ...legacy.proposal, problems: [odd as never] } });

    expect(result.proposal.problems[0]).toMatchObject({ aiAnswer: false, aiBlankAnswers: [false] });
  });

  it("작업의 요청 종류는 있으면 그대로 두고, 없던 작업에 새로 붙이지 않는다", () => {
    const withKind = normalizeDraft({ ...legacy, job: { ...legacy.job, kind: "terms" as const } });
    const without = normalizeDraft(legacy);

    expect(withKind.job).toEqual({ ...legacy.job, kind: "terms" });
    expect(without.job).toEqual(legacy.job);
    expect(without.job).not.toHaveProperty("kind");
    expect(normalizeDraft({ ...legacy, job: null }).job).toBeNull();
  });

  it("다른 칸(대화, 원문, 사진, 영수증, 강의, 시험)은 그대로 두고 받은 값을 바꾸지 않는다", () => {
    const before = JSON.stringify(legacy);
    const result = normalizeDraft(legacy);

    expect(JSON.stringify(legacy)).toBe(before);
    expect(result).toMatchObject({ id: draftId, revision: 3, updatedAt: 1, source: "원문", image: null, receipt: null, messages: legacy.messages });
    expect(result.proposal).toMatchObject({ lecture: null, exam: null });
  });

  it("표시를 갖춘 초안은 그대로 읽힌다", () => {
    const draft = {
      ...emptyDraft(draftId),
      proposal: proposalWith({
        problems: [{ problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"], aiAnswer: false, aiBlankAnswers: [true], selected: true }],
        terms: [{ word: "세포", definition: "기본 단위", aiDefinition: true, selected: true }],
      }),
    };

    expect(normalizeDraft(draft)).toEqual(draft);
  });
});

describe("draftAction 보내기", () => {
  const base = { id: draftId, revision: 0, source: "원문", image: null, proposal: emptyProposal };
  const send = (changes: object) => draftAction.safeParse({ action: "send", ...base, ...changes });

  it("지금 화면처럼 요청 종류 없이 요청 문구만 보내도 통과한다", () => {
    const result = send({ command: "용어 정리" });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ action: "send", command: "용어 정리" });
    expect(result.data).not.toHaveProperty("kind");
  });

  it.each(["organize", "terms", "answers", "lecture", "custom"] as const)("요청 종류 %s는 요청 문구 없이도 통과한다", (kind) => {
    const result = send({ kind });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ kind });
  });

  it("요청 종류가 목록에 없으면 거절한다", () => {
    expect(send({ kind: "everything", command: "용어 정리" }).success).toBe(false);
  });

  it("요청 문구는 앞뒤 공백을 떼고, 4000자까지만 받는다", () => {
    expect(send({ command: "  용어 정리  " }).data).toMatchObject({ command: "용어 정리" });
    expect(send({ command: "가".repeat(4000) }).success).toBe(true);
    expect(send({ command: "가".repeat(4001) }).success).toBe(false);
  });

  it("공백뿐인 요청 문구도 이 단계에서는 통과한다(빈 직접 입력은 서버가 거절한다)", () => {
    expect(send({ command: "   " }).data).toMatchObject({ command: "" });
  });

  it("채움 표시가 없는 이전 화면의 초안도 통과하고, 빠진 표시는 꺼진 값으로 채운다", () => {
    const legacyProposal = {
      lecture: null,
      problems: [{ problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"], selected: true }],
      exam: null,
    };
    const result = draftAction.parse({ action: "save", ...base, proposal: legacyProposal });

    expect(result).toMatchObject({ proposal: { terms: [], problems: [{ aiAnswer: false, aiBlankAnswers: [] }] } });
  });

  it("채움 표시가 있는 초안은 표시를 그대로 지킨다", () => {
    const proposal = {
      lecture: null, exam: null,
      problems: [{ problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"], aiAnswer: false, aiBlankAnswers: [true], selected: true }],
      terms: [{ word: "세포", definition: "기본 단위", aiDefinition: true, selected: true }],
    };
    const result = draftAction.parse({ action: "save", ...base, proposal });

    expect(result).toMatchObject({ proposal });
  });

  it("빈칸 표시 목록은 빈칸 한도(100개)를 넘으면 거절한다", () => {
    const problems = (count: number) => [{ problem: "문제", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: Array(count).fill(false), selected: true }];

    expect(draftAction.safeParse({ action: "save", ...base, proposal: { ...emptyProposal, problems: problems(100) } }).success).toBe(true);
    expect(draftAction.safeParse({ action: "save", ...base, proposal: { ...emptyProposal, problems: problems(101) } }).success).toBe(false);
  });
});

// REQ-ASSIST-021: 모델에 보여 주는 결과 틀, 서버 검증, 초안 형식이 같은 칸 이름과 형식을 쓰는지 확인한다.
describe("채움 표시 계약 (모델 결과 틀 · 서버 검증 · 초안 형식)", () => {
  type Node = { type?: string; const?: unknown; properties?: Record<string, Node>; items?: Node; required?: string[]; oneOf?: Node[]; anyOf?: Node[] };
  const kindOf = (node: Node): string => node.type === "array" ? `array<${kindOf(node.items ?? {})}>` : node.type ?? "unknown";
  const shapeOf = (item: Node) => Object.fromEntries(Object.entries(item.properties ?? {}).map(([name, node]) => [name, kindOf(node)]));
  const itemOf = (parent: Node | undefined, name: string) => parent?.properties?.[name]?.items ?? {};

  const modelProblems = z.toJSONSchema(modulesApi.modules.problem.output) as Node;
  const modelTerms = z.toJSONSchema(modulesApi.modules.term.output) as Node;
  const server = z.toJSONSchema(proposalSchema, { io: "input" }) as Node;
  const actions = z.toJSONSchema(draftAction, { io: "input" }) as Node;
  const sendDraft = (actions.oneOf ?? actions.anyOf ?? []).find((option) => option.properties?.action?.const === "send");
  const draftProposal = sendDraft?.properties?.proposal;

  it.each([
    ["문제 답", modelProblems.items ?? {}, itemOf(server, "problems"), itemOf(draftProposal, "problems"), ["aiAnswer", "aiBlankAnswers"]],
    ["용어 뜻", modelTerms.items ?? {}, itemOf(server, "terms"), itemOf(draftProposal, "terms"), ["aiDefinition"]],
  ])("%s 표시는 세 곳이 같은 칸 이름과 형식을 쓴다", (_, model, serverItem, draftItem, marks) => {
    const modelShape = shapeOf(model);

    expect(Object.keys(modelShape)).toEqual(expect.arrayContaining(marks));
    // 모델이 보내는 칸은 모두 서버 검증과 초안 형식에도 같은 이름·같은 형식으로 있다.
    for (const [name, kind] of Object.entries(modelShape)) {
      expect(shapeOf(serverItem)[name], `서버 검증의 ${name}`).toBe(kind);
      expect(shapeOf(draftItem)[name], `초안 형식의 ${name}`).toBe(kind);
    }
  });

  it("표시는 값마다 하나씩이다: 용어 뜻은 참·거짓 하나, 문제 답은 참·거짓 하나와 빈칸마다 하나씩의 목록이다", () => {
    expect(shapeOf(modelTerms.items ?? {})).toMatchObject({ aiDefinition: "boolean" });
    expect(shapeOf(modelProblems.items ?? {})).toMatchObject({ aiAnswer: "boolean", aiBlankAnswers: "array<boolean>" });
  });

  it("모델 결과 틀의 칸은 모두 필수이고 기본값이 없다(엄격한 json_schema 조건)", () => {
    for (const schema of [modelProblems, modelTerms]) {
      const item = schema.items ?? {};

      expect(item.required).toEqual(Object.keys(item.properties ?? {}));
      expect(JSON.stringify(schema)).not.toContain('"default"');
    }
  });
});
