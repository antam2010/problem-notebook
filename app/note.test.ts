import { describe, expect, it } from "vitest";
import { parseProblemPaste, validAnswers } from "./note";

// 지금 동작을 고정하는 테스트다. 기대값은 코드가 실제로 돌려주는 값이며, 바람직한 동작을 뜻하지 않는다.
describe("parseProblemPaste", () => {
  it("빈칸 없음: 문제와 답을 나누고 blankAnswers는 빈 배열이며 여러 줄 답은 줄바꿈을 유지한다", () => {
    expect(parseProblemPaste("문제: 광합성의 결과물을 쓰시오\n답: 포도당\n산소")).toEqual({
      problem: "광합성의 결과물을 쓰시오",
      answer: "포도당\n산소",
      blankAnswers: [],
    });
  });

  it("빈칸 수와 번호가 맞음: 번호 순서대로 빈칸 답을 채우고 answer는 비운다", () => {
    expect(parseProblemPaste("문제: 물은 ()도에서 끓고 ()도에서 언다\n답:\n1. 100\n2) 0")).toEqual({
      problem: "물은 ()도에서 끓고 ()도에서 언다",
      answer: "",
      blankAnswers: ["100", "0"],
    });
  });

  it("번호 표기 `번`·`:`도 받고, 답 사이의 빈 줄은 무시한다", () => {
    expect(parseProblemPaste("문제: () () ()\n답:\n1번 가\n\n2: 나\n3. 다")).toEqual({
      problem: "() () ()",
      answer: "",
      blankAnswers: ["가", "나", "다"],
    });
  });

  it("CRLF 줄바꿈도 같은 결과를 낸다", () => {
    expect(parseProblemPaste("문제: () ()\r\n답:\r\n1. 가\r\n2. 나")).toEqual({
      problem: "() ()",
      answer: "",
      blankAnswers: ["가", "나"],
    });
  });

  it("전각 콜론(：)도 구분 표기로 받는다", () => {
    expect(parseProblemPaste("문제： 지구는 둥글다\n답： 참")).toEqual({
      problem: "지구는 둥글다",
      answer: "참",
      blankAnswers: [],
    });
  });

  it("`정답:` 표기도 답 구분으로 받는다", () => {
    expect(parseProblemPaste("문제: 지구는 둥글다\n정답: 참")).toEqual({
      problem: "지구는 둥글다",
      answer: "참",
      blankAnswers: [],
    });
  });

  it("구분 표기 없음: `문제:`나 `답:` 줄이 없으면 null", () => {
    expect(parseProblemPaste("지구는 둥글다 / 참")).toBeNull();
    expect(parseProblemPaste("문제: 지구는 둥글다")).toBeNull();
  });

  it("문제나 답이 공백뿐이면 null", () => {
    expect(parseProblemPaste("문제: \n답: 참")).toBeNull();
    expect(parseProblemPaste("문제: 지구는 둥글다\n답: ")).toBeNull();
  });

  it("줄 수가 다름: 답 줄 수가 빈칸 수와 다르면 null", () => {
    expect(parseProblemPaste("문제: () ()\n답: 1. 가")).toBeNull();
  });

  it("번호가 어긋남: 번호가 1부터 차례가 아니면 null", () => {
    expect(parseProblemPaste("문제: () ()\n답:\n2. 가\n1. 나")).toBeNull();
  });

  it("번호 표기 없음: 답 줄에 번호가 없으면 null", () => {
    expect(parseProblemPaste("문제: () ()\n답:\n가\n나")).toBeNull();
  });

  it("스키마 실패: 빈칸 답이 1000자를 넘으면 null", () => {
    expect(parseProblemPaste(`문제: ()는 긴 답이다\n답: 1. ${"가".repeat(1001)}`)).toBeNull();
  });
});

describe("validAnswers", () => {
  it("빈칸 없음: blankAnswers가 비어 있으면 답이 비어 있어도 true", () => {
    expect(validAnswers({ problem: "지구는 둥글다", answer: "", blankAnswers: [] })).toBe(true);
    expect(validAnswers({ problem: "지구는 둥글다", answer: "참", blankAnswers: [] })).toBe(true);
  });

  it("빈칸 없음: blankAnswers가 있으면 false", () => {
    expect(validAnswers({ problem: "지구는 둥글다", answer: "참", blankAnswers: ["참"] })).toBe(false);
  });

  it("빈칸 있음: answer를 쓰면 빈칸 답 수가 맞아도 false", () => {
    expect(validAnswers({ problem: "()는 둥글다", answer: "지구", blankAnswers: ["지구"] })).toBe(false);
  });

  it("빈칸 있음: answer가 비고 빈칸 답 수가 같으면 true(빈 문자열 답도 개수로 센다)", () => {
    expect(validAnswers({ problem: "()는 ()다", answer: "", blankAnswers: ["지구", "행성"] })).toBe(true);
    expect(validAnswers({ problem: "()는 ()다", answer: "", blankAnswers: ["", ""] })).toBe(true);
  });

  it("빈칸 있음: 빈칸 답 수가 다르면 false", () => {
    expect(validAnswers({ problem: "()는 ()다", answer: "", blankAnswers: ["지구"] })).toBe(false);
  });
});
