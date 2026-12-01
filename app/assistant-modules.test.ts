import { describe, expect, it } from "vitest";
import { emptyProposal, type Proposal } from "./assistant-model";
import { parseTerms, selectModules, termLimit } from "./assistant-modules";

// 도우미가 모델에 보낼 칸을 고르는 규칙과, 모델 없이 쓰는 용어 파서를 고정한다.
const problem = { problem: "수도는?", answer: "서울", blankAnswers: [], selected: true };
const exam = { title: "중간고사", date: "2026-12-15" };
const term = { word: "세포", definition: "", selected: true };
const lecture = { title: "세포", description: "", body: "본문", selected: true };
const everything = ["lecture", "problem", "exam", "term"];

const draftWith = (changes: Partial<Proposal>): Proposal => ({ ...emptyProposal, ...changes });

describe("selectModules", () => {
  it.each([
    ["문제와 답 나누기", ["problem"]],
    ["강의 메모 정리", ["lecture"]],
    ["용어 정리", ["term"]],
    ["단어 뜻 알려 줘", ["term"]],
    ["강의 필기와 문제 정리", ["lecture", "problem"]],
    ["시험 일정 알려 줘", ["problem", "exam"]],
    ["시험에 문제 연결", ["problem", "exam"]],
  ])("요청 낱말로 고르고, 시험을 고르면 문제도 고른다: %s", (command, expected) => {
    expect(selectModules(command, "", emptyProposal)).toEqual(expected);
  });

  it("요청 낱말이 있으면 초안에 다른 칸이 있어도 말한 칸만 고른다", () => {
    expect(selectModules("용어 정리", "", draftWith({ lecture, problems: [problem] }))).toEqual(["term"]);
  });

  it.each([
    ["문제", draftWith({ problems: [problem] }), ["problem"]],
    ["용어", draftWith({ terms: [term] }), ["term"]],
    ["시험", draftWith({ exam }), ["problem", "exam"]],
    ["강의와 용어", draftWith({ lecture, terms: [term] }), ["lecture", "term"]],
  ])("요청 낱말이 없으면 지금 초안에 있는 칸을 고른다: %s", (_, parts, expected) => {
    expect(selectModules("3번 지워 줘", "", parts)).toEqual(expected);
  });

  it.each(["문제: 수도는?\n답: 서울", "  문제 ： 수도는?\n  정답: 서울"])(
    "초안이 비어 있고 원문에 문제·답 표기가 둘 다 있으면 문제만 고른다: %s",
    (source) => {
      expect(selectModules("정리해 줘", source, emptyProposal)).toEqual(["problem"]);
    },
  );

  it.each(["세포 이야기", "문제: 답 줄이 없는 원문", ""])("가려낼 수 없으면 전부 고른다: %s", (source) => {
    expect(selectModules("정리해 줘", source, emptyProposal)).toEqual(everything);
  });
});

describe("parseTerms", () => {
  it("`용어: 뜻` 줄만 읽는다: 목록 기호·번호를 떼고, 뜻이 없으면 비우고, 콜론 없는 줄은 건너뛴다", () => {
    const source = [
      "광합성: 빛으로 양분을 만드는 과정",
      "- 세포: 생물의 기본 단위",
      "2) 효소： 반응을 빠르게 하는 단백질",
      "미토콘드리아:",
      "그냥 문장",
      "황금비: 약 1:1.618",
    ].join("\n");

    expect(parseTerms(source)).toEqual([
      { word: "광합성", definition: "빛으로 양분을 만드는 과정", selected: true },
      { word: "세포", definition: "생물의 기본 단위", selected: true },
      { word: "효소", definition: "반응을 빠르게 하는 단백질", selected: true },
      { word: "미토콘드리아", definition: "", selected: true },
      { word: "황금비", definition: "약 1:1.618", selected: true },
    ]);
  });

  it("숫자로 시작하는 낱말은 목록 번호로 보지 않고, 번호 뒤에 띄어쓰기가 없어도 번호는 뗀다", () => {
    const source = "3.1 운동: 만세 운동\n6.25 전쟁: 1950년\n1) 5.18 민주화운동: 1980년\n2.광합성: 양분 만들기";

    expect(parseTerms(source).map((entry) => entry.word)).toEqual(["3.1 운동", "6.25 전쟁", "5.18 민주화운동", "광합성"]);
  });

  it("문제 붙여넣기 표기(문제·답·정답) 줄은 용어로 읽지 않는다", () => {
    expect(parseTerms("문제: 수도는?\n답: 서울\n정답: 부산")).toEqual([]);
  });

  it("같은 용어(대소문자 무시)는 처음 것만 남긴다", () => {
    expect(parseTerms("ATP: 에너지 화폐\natp: 중복")).toEqual([{ word: "ATP", definition: "에너지 화폐", selected: true }]);
  });

  it(`80자를 넘는 낱말 줄은 버리고, 용어는 ${termLimit}개까지만 만든다`, () => {
    const source = [`${"가".repeat(81)}: 너무 긴 낱말`, ...Array.from({ length: termLimit + 1 }, (_, i) => `용어${i}: 뜻`)].join("\n");
    const terms = parseTerms(source);

    expect(terms).toHaveLength(termLimit);
    expect(terms[0].word).toBe("용어0");
    expect(terms.at(-1)?.word).toBe(`용어${termLimit - 1}`);
  });
});
