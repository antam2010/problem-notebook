import { describe, expect, it } from "vitest";
import { previewProposal, type Proposal } from "./assistant-model";

// 지금 동작을 고정하는 테스트다. 기대값은 코드가 실제로 돌려주는 값이며, 바람직한 동작을 뜻하지 않는다.
const emptySourceReply = "원문 입력칸에 메모나 문제를 붙여넣어 주세요.";
const editInCardReply = "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요.";
const draftedReply = "붙여넣은 원문에서 초안을 만들었어요. 초안에서 내용과 시험 연결을 확인해 주세요.";

const exam = { title: "중간고사", date: "2026-12-15" };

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
    const proposal = proposalWith({ problems: [{ problem: "지구는 둥글다", answer: "참", blankAnswers: [], selected: true }] });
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

  it("응답 문구 3: 번호 붙은 줄을 문제로 나누고, `/`·`/ 답:`으로 답을 가르며 exam은 그대로 통과시킨다", () => {
    const proposal = proposalWith();
    const result = previewProposal("1. 지구는 ()이다 / 답: 둥글다\n2. 물의 끓는점 / 100도", "문제 정리", proposal);

    expect(result.reply).toBe(draftedReply);
    expect(result.proposal).toEqual({
      lecture: null,
      problems: [
        { problem: "지구는 ()이다", answer: "", blankAnswers: ["둥글다"], selected: true },
        { problem: "물의 끓는점", answer: "100도", blankAnswers: [], selected: true },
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

    expect(result.proposal.problems).toEqual([{ problem: "수도는 ()", answer: "", blankAnswers: ["서울"], selected: true }]);
  });

  it("쉼표로 나눈 답 수가 빈칸 수와 같으면 차례로 채우고, 다르면 빈칸 답을 모두 빈 문자열로 둔다", () => {
    const result = previewProposal("1. ()와 ()는 행성 / 지구, 화성\n2. ()와 ()는 위성 / 달", "문제 정리", proposalWith());

    expect(result.proposal.problems).toEqual([
      { problem: "()와 ()는 행성", answer: "", blankAnswers: ["지구", "화성"], selected: true },
      { problem: "()와 ()는 위성", answer: "", blankAnswers: ["", ""], selected: true },
    ]);
  });

  it("`/`가 여러 번이면 첫 조각이 문제이고 나머지는 ` / `로 이어 답이 되며, `\\n정답:` 줄도 답 구분으로 쓴다", () => {
    const result = previewProposal("1. 삼원색 / 빨강 / 초록 / 파랑\n2. 광합성 장소\n정답: 엽록체", "문제 정리", proposalWith());

    expect(result.proposal.problems).toEqual([
      { problem: "삼원색", answer: "빨강 / 초록 / 파랑", blankAnswers: [], selected: true },
      { problem: "광합성 장소", answer: "엽록체", blankAnswers: [], selected: true },
    ]);
  });

  it("빈칸이 100개를 넘는 줄은 스키마 검사에서 떨어져 버려진다", () => {
    const result = previewProposal(`1. ${"()".repeat(101)}\n2. 남는 문제 / 답`, "문제 정리", proposalWith());

    expect(result.reply).toBe(draftedReply);
    expect(result.proposal.problems).toEqual([{ problem: "남는 문제", answer: "답", blankAnswers: [], selected: true }]);
  });

  it("번호 붙은 줄은 30개까지만 문제로 만든다", () => {
    const source = Array.from({ length: 31 }, (_, index) => `${index + 1}. 문제 ${index + 1} / 답 ${index + 1}`).join("\n");
    const problems = previewProposal(source, "문제 정리", proposalWith()).proposal.problems;

    expect(problems).toHaveLength(30);
    expect(problems.at(-1)).toEqual({ problem: "문제 30", answer: "답 30", blankAnswers: [], selected: true });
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
    expect(result.proposal.problems).toEqual([{ problem: "세포는 생명의 단위다", answer: "참", blankAnswers: [], selected: true }]);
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
        { word: "광합성", definition: "양분 만들기", selected: true },
        { word: "세포", definition: "기본 단위", selected: true },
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
    const proposal = proposalWith({ terms: [{ word: "세포", definition: "", selected: true }] });
    const result = previewProposal("광합성: 양분", "용어 정리", proposal);

    expect(result.reply).toBe(editInCardReply);
    expect(result.proposal).toBe(proposal);
  });
});
