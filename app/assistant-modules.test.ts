import { describe, expect, it } from "vitest";
import { emptyProposal, type Proposal } from "./assistant-model";
import {
  fillAnswers, hasEmptyAnswers, isProblemPaste, modules, parseTerms, planModules, promptLimit, requestLabels, selectModules, termLimit,
  type Parts,
} from "./assistant-modules";

// 도우미가 모델에 보낼 칸을 고르는 규칙, 모델 없이 쓰는 용어 파서, AI가 채운 값의 표시를 정하는 규칙을 고정한다.
const problem = { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true };
const exam = { title: "중간고사", date: "2026-12-15" };
const term = { word: "세포", definition: "", aiDefinition: false, selected: true };
const lecture = { title: "세포", description: "", body: "본문", selected: true };
const everything = ["lecture", "problem", "exam", "term"];
const noteId = "22222222-2222-4222-8222-222222222222";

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

describe("isProblemPaste", () => {
  it.each(["문제: 수도는?\n답: 서울", "  문제 ： 수도는?\n  정답: 서울", "앞 글\n문제: 가\n정답: 나"])(
    "문제 줄과 답 줄이 둘 다 있으면 참이다: %s",
    (source) => {
      expect(isProblemPaste(source)).toBe(true);
    },
  );

  it.each(["세포 이야기", "문제: 답 줄이 없는 원문", "답: 문제 줄이 없는 원문", ""])("그렇지 않으면 거짓이다: %s", (source) => {
    expect(isProblemPaste(source)).toBe(false);
  });
});

// 요청 종류별로 어떤 모듈을 쓰고 어떤 모듈의 결과를 반드시 채우게 할지(asked) 정한다.
describe("planModules", () => {
  it("정리하기: 네 모듈을 모두 고르고, 강의가 없고 문제 붙여넣기 원문이 아니면 강의 노트를 반드시 채우게 한다", () => {
    expect(planModules("organize", "", "세포 이야기", emptyProposal)).toEqual({ picked: everything, asked: new Set(["lecture"]) });
  });

  it("정리하기: 원문이 문제·답 표기면 강의는 비워 둘 수 있다", () => {
    expect(planModules("organize", "", "문제: 수도는?\n답: 서울", emptyProposal)).toEqual({ picked: everything, asked: new Set() });
  });

  it("정리하기: 초안에 강의가 이미 있으면 강의 노트를 반드시 채우게 하지 않는다", () => {
    expect(planModules("organize", "", "세포 이야기", draftWith({ lecture }))).toEqual({ picked: everything, asked: new Set() });
  });

  it("용어만 다시: 용어 모듈만 고른다", () => {
    expect(planModules("terms", "용어만 다시", "원문", draftWith({ lecture, problems: [problem] }))).toEqual({ picked: ["term"], asked: new Set() });
  });

  it("문제 답 채우기: 문제 모듈만 고른다", () => {
    expect(planModules("answers", "문제 답 채우기", "원문", draftWith({ lecture, terms: [term] }))).toEqual({ picked: ["problem"], asked: new Set() });
  });

  it.each([emptyProposal, draftWith({ lecture })])("강의 노트만 다시: 강의 모듈만 고르고, 강의가 있어도 반드시 채우게 한다", (parts) => {
    expect(planModules("lecture", "강의 노트만 다시", "원문", parts)).toEqual({ picked: ["lecture"], asked: new Set(["lecture"]) });
  });

  it("직접 입력: selectModules와 같은 칸을 고르고, 요청에서 말한 강의가 아직 없을 때만 강의 노트를 반드시 채우게 한다", () => {
    expect(planModules("custom", "강의 메모 정리", "원문", emptyProposal)).toEqual({ picked: ["lecture"], asked: new Set(["lecture"]) });
    expect(planModules("custom", "강의 메모 정리", "원문", draftWith({ lecture }))).toEqual({ picked: ["lecture"], asked: new Set() });
    expect(planModules("custom", "정리해 줘", "세포 이야기", emptyProposal)).toEqual({ picked: everything, asked: new Set() });
    expect(planModules("custom", "용어 정리", "원문", draftWith({ lecture, problems: [problem] }))).toEqual({ picked: ["term"], asked: new Set() });
  });
});

describe("hasEmptyAnswers", () => {
  const blanks = { ...problem, problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"] };

  it.each([
    ["문제가 없으면", [], false],
    ["모든 답이 채워져 있으면", [problem, blanks], false],
    ["빈칸 없는 문제의 답이 비어 있으면", [{ ...problem, answer: "" }], true],
    ["공백뿐인 답도 비어 있는 것으로 본다", [{ ...problem, answer: "  " }], true],
    ["빈칸 답이 하나라도 비어 있으면", [{ ...blanks, blankAnswers: ["지구", ""] }], true],
    ["빈칸 답이 빈칸 수보다 모자라면", [{ ...blanks, blankAnswers: ["지구"] }], true],
    ["고르지 않은 문제도 센다", [{ ...problem, answer: "", selected: false }], true],
    ["다른 문제는 채워져 있어도 하나가 비면", [problem, { ...problem, problem: "둘째?", answer: "" }], true],
  ])("%s", (_, problems, expected) => {
    expect(hasEmptyAnswers({ problems })).toBe(expected);
  });
});

describe("요청 종류 이름표", () => {
  it("누른 버튼 이름을 대화 기록에 남기며, 직접 입력에는 이름표가 없다", () => {
    expect(requestLabels).toEqual({ organize: "정리하기", terms: "용어만 다시", answers: "문제 답 채우기", lecture: "강의 노트만 다시" });
    expect(requestLabels).not.toHaveProperty("custom");
  });
});

describe("모듈 지시문 (D9)", () => {
  it("용어 지시문은 원문에 없는 뜻을 채우고 채움 표시를 켜라고 한다(뜻을 비워 두라는 옛 규칙은 없다)", () => {
    expect(modules.term.prompt).toContain("aiDefinition");
    expect(modules.term.prompt).not.toContain("leave it empty");
    // 원문이 밝힌 뜻은 적힌 그대로 옮기게 한다.
    expect(modules.term.prompt).toContain("copy it as written");
  });

  it("문제 지시문은 원문에 없는 답을 채우고 채움 표시를 켜라고 한다(답을 비워 두라는 옛 규칙은 없다)", () => {
    expect(modules.problem.prompt).toContain("aiAnswer");
    expect(modules.problem.prompt).toContain("aiBlankAnswers");
    expect(modules.problem.prompt).not.toContain("Unknown answers stay empty");
    expect(modules.problem.prompt).not.toContain("only when the source gives none");
    // 원문이 밝힌 답과 빈칸 답은 적힌 그대로 옮기게 한다.
    expect(modules.problem.prompt).toContain("Copy every answer the source gives into answer or blankAnswers exactly as written");
  });

  it("시험 지시문은 이름과 날짜를 짐작하지 말라는 규칙을 그대로 둔다", () => {
    expect(modules.exam.prompt).toContain("do not guess test names or dates");
  });

  it.each(Object.entries(modules))("%s 지시문은 계정 지시문 글자 한도 안이다", (_, module) => {
    expect(module.prompt.length).toBeLessThanOrEqual(promptLimit);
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

    // 규칙 모드가 만든 용어는 채움 표시가 모두 꺼져 있다.
    expect(parseTerms(source)).toEqual([
      { word: "광합성", definition: "빛으로 양분을 만드는 과정", aiDefinition: false, selected: true },
      { word: "세포", definition: "생물의 기본 단위", aiDefinition: false, selected: true },
      { word: "효소", definition: "반응을 빠르게 하는 단백질", aiDefinition: false, selected: true },
      { word: "미토콘드리아", definition: "", aiDefinition: false, selected: true },
      { word: "황금비", definition: "약 1:1.618", aiDefinition: false, selected: true },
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
    expect(parseTerms("ATP: 에너지 화폐\natp: 중복")).toEqual([{ word: "ATP", definition: "에너지 화폐", aiDefinition: false, selected: true }]);
  });

  it(`80자를 넘는 낱말 줄은 버리고, 용어는 ${termLimit}개까지만 만든다`, () => {
    const source = [`${"가".repeat(81)}: 너무 긴 낱말`, ...Array.from({ length: termLimit + 1 }, (_, i) => `용어${i}: 뜻`)].join("\n");
    const terms = parseTerms(source);

    expect(terms).toHaveLength(termLimit);
    expect(terms[0].word).toBe("용어0");
    expect(terms.at(-1)?.word).toBe(`용어${termLimit - 1}`);
  });
});

// 채움 표시(REQ-ASSIST-020): 모델이 보낸 표시를 그대로 믿지 않고 코드가 다시 정한다.
// 문맥의 source는 원문, userText는 사용자 글(원문 + 직접 입력한 요청 문구)이다.
const previousWith = (changes: Partial<Parts> = {}): Parts => ({ ...emptyProposal, ...changes });
const context = (source: string, changes: { userText?: string; asked?: boolean } = {}) => ({ source, userText: source, asked: false, ...changes });
const termsOf = (raw: unknown, previous: Parts, ctx: ReturnType<typeof context>) => modules.term.apply(raw, previous, ctx).terms ?? [];
const problemsOf = (raw: unknown, previous: Parts, ctx: ReturnType<typeof context>) => modules.problem.apply(raw, previous, ctx).problems ?? [];

describe("용어 뜻의 채움 표시", () => {
  const meaning = "빛으로 양분을 만드는 과정";
  const written = `광합성: ${meaning}\n세포: 생물의 기본 단위`;
  const entry = (definition: string, aiDefinition: boolean) => [{ word: "광합성", definition, aiDefinition }];

  it("원문에 적힌 뜻을 옮겼으면 표시하지 않는다", () => {
    expect(termsOf(entry(meaning, false), previousWith(), context(written))).toEqual([
      { word: "광합성", definition: meaning, aiDefinition: false, selected: true },
    ]);
  });

  it("모델이 표시를 켰으면 원문에 있어도 켠 채로 둔다", () => {
    expect(termsOf(entry(meaning, true), previousWith(), context(written))[0].aiDefinition).toBe(true);
  });

  it("모델이 표시를 껐어도 원문에 없는 뜻이면 코드가 표시를 켠다", () => {
    expect(termsOf(entry("양분을 만드는 일", false), previousWith(), context(written))[0].aiDefinition).toBe(true);
  });

  it("표시 칸을 빠뜨린 옛 모양의 답도 받아, 원문에 없으면 표시를 켠다", () => {
    expect(termsOf([{ word: "광합성", definition: "양분을 만드는 일" }], previousWith(), context(written))[0].aiDefinition).toBe(true);
  });

  it("빈 뜻은 모델이 표시를 켜도 표시하지 않는다", () => {
    expect(termsOf(entry("  ", true), previousWith(), context(written))[0]).toMatchObject({ definition: "", aiDefinition: false });
  });

  it("공백·문장부호·대소문자·전각 표기만 다르면 원문에 있는 것으로 본다", () => {
    const source = "ＡＴＰ:  에너지를,  옮기는   분자.\n";

    expect(termsOf([{ word: "ATP", definition: "에너지를 옮기는 분자", aiDefinition: false }], previousWith(), context(source))[0].aiDefinition).toBe(false);
    expect(termsOf([{ word: "ATP", definition: "Energy Currency", aiDefinition: false }], previousWith(), context("energy, currency"))[0].aiDefinition).toBe(false);
  });

  it("사용자 글(직접 입력한 요청 문구 포함)에 있는 뜻은 AI가 채운 것이 아니다", () => {
    const withCommand = context("원문", { userText: "원문\n광합성은 양분 만드는 일이야" });

    expect(termsOf(entry("양분 만드는 일", false), previousWith(), withCommand)[0].aiDefinition).toBe(false);
    expect(termsOf(entry("양분 만드는 일", false), previousWith(), context("원문"))[0].aiDefinition).toBe(true);
  });

  it("작업 전 초안에 같은 용어·같은 뜻이 있으면 그 이전 표시를 따른다", () => {
    const previous = previousWith({ terms: [
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
      { word: "세포", definition: "기본 단위", aiDefinition: false, selected: true },
    ] });
    const raw = [
      { word: "광합성", definition: "양분 만들기", aiDefinition: false },
      { word: "세포", definition: "기본 단위", aiDefinition: true },
    ];

    expect(termsOf(raw, previous, context("원문"))).toEqual([
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
      { word: "세포", definition: "기본 단위", aiDefinition: false, selected: true },
    ]);
  });

  it("작업 전 값과 뜻이 다르면 새 값으로 보고 처음부터 다시 정한다", () => {
    const previous = previousWith({ terms: [{ word: "광합성", definition: "옛 뜻", aiDefinition: false, selected: true }] });

    expect(termsOf(entry("새 뜻", false), previous, context("원문"))[0].aiDefinition).toBe(true);
  });

  it("표시가 없던 옛 초안의 같은 뜻은 AI가 채운 것으로 보지 않는다", () => {
    const legacy = { word: "광합성", definition: "양분 만들기", selected: true } as Parts["terms"][number];

    expect(termsOf(entry("양분 만들기", true), previousWith({ terms: [legacy] }), context("원문"))[0].aiDefinition).toBe(false);
  });

  it("원문 글자 없이 사진만 보낸 작업은 모델이 보낸 표시를 따른다", () => {
    expect(termsOf(entry("양분 만들기", true), previousWith(), context(""))[0].aiDefinition).toBe(true);
    expect(termsOf(entry("양분 만들기", false), previousWith(), context(""))[0].aiDefinition).toBe(false);
  });

  it("중복 용어를 걸러 내고 같은 용어의 선택 상태를 지키는 규칙은 그대로다", () => {
    const previous = previousWith({ terms: [{ word: "광합성", definition: "", aiDefinition: false, selected: false }] });
    const raw = [...entry("양분 만들기", true), ...entry("중복", true), { word: "엽록체", definition: "", aiDefinition: true }];

    expect(termsOf(raw, previous, context("원문"))).toEqual([
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
      { word: "엽록체", definition: "", aiDefinition: false, selected: true },
    ]);
  });
});

describe("문제 답의 채움 표시", () => {
  const item = (changes: object) => ({ problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], ...changes });
  const planets = { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, false] };

  it("원문에 적힌 답을 옮겼으면 표시하지 않는다", () => {
    expect(problemsOf([item({})], previousWith(), context("문제: 수도는?\n답: 서울"))).toEqual([problem]);
  });

  it("원문에 없는 답은 모델이 표시를 껐어도 켠다", () => {
    expect(problemsOf([item({})], previousWith(), context("수도는?"))[0]).toMatchObject({ answer: "서울", aiAnswer: true, aiBlankAnswers: [] });
  });

  it("모델이 표시를 켠 답은 원문에 있어도 켠 채로 둔다", () => {
    expect(problemsOf([item({ aiAnswer: true })], previousWith(), context("문제: 수도는?\n답: 서울"))[0].aiAnswer).toBe(true);
  });

  it("빈칸 답은 빈칸마다 따로 정한다", () => {
    const [result] = problemsOf([planets], previousWith(), context("()와 ()는 행성이다.\n지구"));

    expect(result).toMatchObject({ answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, true] });
  });

  it("모델이 표시를 켠 빈칸은 원문에 있어도 켠 채로 둔다", () => {
    const [result] = problemsOf([{ ...planets, aiBlankAnswers: [true, false] }], previousWith(), context("()와 ()는 행성이다.\n지구 화성"));

    expect(result.aiBlankAnswers).toEqual([true, false]);
  });

  it("빈 빈칸 답은 표시하지 않고, 빈칸 표시 목록은 빈칸 수에 맞춘다", () => {
    const [result] = problemsOf([{ ...planets, blankAnswers: ["지구", ""], aiBlankAnswers: [false, true, true] }], previousWith(), context("()와 ()는 행성이다.\n지구"));

    expect(result.aiBlankAnswers).toEqual([false, false]);
  });

  it("표시 칸을 빠뜨린 옛 모양의 답도 받아, 빈칸마다 원문에 있는지로 정한다", () => {
    const raw = [{ problem: planets.problem, answer: "", blankAnswers: planets.blankAnswers }];

    expect(problemsOf(raw, previousWith(), context("()와 ()는 행성이다.\n지구"))[0]).toMatchObject({ aiAnswer: false, aiBlankAnswers: [false, true] });
  });

  it("빈칸이 없는 문제의 빈칸 표시 목록은 비운다", () => {
    expect(problemsOf([item({ aiBlankAnswers: [true] })], previousWith(), context("수도는? 서울"))[0].aiBlankAnswers).toEqual([]);
  });

  // 모델이 정답 칸을 헷갈려 settleAnswers가 값을 옮기면, 옮긴 값의 표시도 따라가야 한다.
  it("빈칸 답을 answer에만 적은 경우: 옮겨진 빈칸 답은 answer의 표시를 따른다", () => {
    const raw = [{ problem: "물의 화학식은 ()이다.", answer: "H2O", blankAnswers: [""], aiAnswer: true, aiBlankAnswers: [false] }];
    const [result] = problemsOf(raw, previousWith(), context("물의 화학식은 ()이다. H2O"));

    expect(result).toMatchObject({ answer: "", blankAnswers: ["H2O"], aiAnswer: false, aiBlankAnswers: [true] });
  });

  it("빈칸 없는 문제의 답을 blankAnswers에 적은 경우: 옮겨진 answer는 빈칸 표시 중 하나라도 켜져 있으면 켠다", () => {
    const raw = [{ problem: "대한민국의 수도는?", answer: "", blankAnswers: ["서울"], aiAnswer: false, aiBlankAnswers: [true] }];
    const [result] = problemsOf(raw, previousWith(), context("대한민국의 수도는? 서울"));

    expect(result).toMatchObject({ answer: "서울", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [] });
  });

  it("같은 답을 answer와 빈칸 답에 모두 적은 경우: 빈칸 답의 표시를 따른다", () => {
    const raw = [{ problem: "물의 화학식은 ()이다.", answer: "H2O", blankAnswers: ["H2O"], aiAnswer: false, aiBlankAnswers: [true] }];

    expect(problemsOf(raw, previousWith(), context("물의 화학식은 ()이다. H2O"))[0]).toMatchObject({ answer: "", aiAnswer: false, aiBlankAnswers: [true] });
  });

  it("빈칸 답을 쉼표로 이어 answer에 적은 경우: 나눠진 빈칸 답마다 answer의 표시를 따른다", () => {
    const raw = [{ problem: "()와 ()는 지구형 행성이다.", answer: "수성, 금성", blankAnswers: ["", ""], aiAnswer: true, aiBlankAnswers: [false, false] }];

    expect(problemsOf(raw, previousWith(), context("()와 ()는 지구형 행성이다. 수성 금성"))[0]).toMatchObject({
      blankAnswers: ["수성", "금성"], aiBlankAnswers: [true, true],
    });
  });

  it("작업 전 초안에 같은 문제·같은 답이 있으면 그 이전 표시를 따른다", () => {
    const previous = previousWith({ problems: [
      { ...problem, aiAnswer: true },
      { ...planets, selected: true, problem: "()와 ()는 위성이다.", blankAnswers: ["달", "포보스"], aiBlankAnswers: [true, false] },
    ] });
    const raw = [item({ aiAnswer: false }), { ...planets, problem: "()와 ()는 위성이다.", blankAnswers: ["달", "포보스"], aiBlankAnswers: [false, true] }];

    const results = problemsOf(raw, previous, context("원문"));

    expect(results[0]).toMatchObject({ answer: "서울", aiAnswer: true });
    expect(results[1].aiBlankAnswers).toEqual([true, false]);
  });

  it("빈칸 답이 작업 전과 다르면 그 칸만 새로 정하고, 같은 칸은 이전 표시를 따른다", () => {
    const previous = previousWith({ problems: [{ ...problem, problem: planets.problem, answer: "", blankAnswers: ["지구", "화성"], aiBlankAnswers: [true, false] }] });
    const raw = [{ ...planets, blankAnswers: ["지구", "금성"], aiBlankAnswers: [false, false] }];

    expect(problemsOf(raw, previous, context("원문"))[0].aiBlankAnswers).toEqual([true, true]);
  });

  it("표시가 없던 옛 초안의 같은 답은 AI가 채운 것으로 보지 않는다", () => {
    // 채움 표시 칸이 생기기 전에 저장한 초안은 타입에 없는 모양이라 unknown을 거쳐 옛 모양을 만든다.
    const legacy = { problem: "수도는?", answer: "서울", blankAnswers: [], selected: true } as unknown as Parts["problems"][number];

    expect(problemsOf([item({ aiAnswer: true })], previousWith({ problems: [legacy] }), context("원문"))[0].aiAnswer).toBe(false);
  });

  it("원문 글자 없이 사진만 보낸 작업은 모델이 보낸 표시를 따른다", () => {
    expect(problemsOf([item({ aiAnswer: true })], previousWith(), context(""))[0].aiAnswer).toBe(true);
    expect(problemsOf([item({ aiAnswer: false })], previousWith(), context(""))[0].aiAnswer).toBe(false);
    expect(problemsOf([{ ...planets, aiBlankAnswers: [true, false] }], previousWith(), context(""))[0].aiBlankAnswers).toEqual([true, false]);
  });

  it("기존 문제 연결과 선택 상태를 지키는 규칙은 그대로다", () => {
    const previous = previousWith({ problems: [{ ...problem, selected: false, existingId: noteId }] });

    expect(problemsOf([item({})], previous, context("원문"))[0]).toMatchObject({ selected: false, existingId: noteId });
  });
});

// 문제 답 채우기(REQ-ASSIST-026): 작업 전에 비어 있던 답만 채우고 나머지는 그대로 둔다.
describe("fillAnswers", () => {
  const asked = { problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: false, existingId: noteId };
  const planets = { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", ""], aiAnswer: false, aiBlankAnswers: [false, false], selected: true };
  const filled = { problem: "이미 답이 있는 문제", answer: "원래 답", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [], selected: true };
  const response = (changes: object) => ({ problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], ...changes });
  const fill = (raw: unknown, problems: Parts["problems"], ctx = context("원문")) => fillAnswers(raw, previousWith({ problems }), ctx).problems;

  it("비어 있던 답만 채우고, 이미 있는 답·본문·순서·선택·기존 연결은 그대로 둔다", () => {
    const raw = [
      response({ problem: "이미 답이 있는 문제", answer: "바뀐 답", aiAnswer: false }),
      response({ answer: "서울", aiAnswer: true }),
      response({ problem: "새로 생긴 문제", answer: "새 답" }),
      response({ problem: planets.problem, blankAnswers: ["수성", "화성"], aiBlankAnswers: [false, true] }),
    ];

    expect(fill(raw, [filled, asked, planets])).toEqual([
      filled,
      { ...asked, answer: "서울", aiAnswer: true },
      { ...planets, blankAnswers: ["지구", "화성"], aiBlankAnswers: [false, true] },
    ]);
  });

  it("응답에 빠진 문제는 그대로 남기고, 어느 문제와도 맞지 않는 응답 항목은 버린다", () => {
    expect(fill([response({ problem: "전혀 다른 문제", answer: "답" })], [asked])).toEqual([asked]);
  });

  it("문제 글이 띄어쓰기·대소문자만 달라도 같은 문제로 보되, 문제 글은 작업 전 그대로다", () => {
    const original = { ...asked, problem: "Which  City is it?" };

    expect(fill([response({ problem: "which city is it?", answer: "서울", aiAnswer: true })], [original])).toEqual([
      { ...original, answer: "서울", aiAnswer: true },
    ]);
  });

  it("공백뿐인 답도 비어 있는 답으로 보고 채운다", () => {
    expect(fill([response({ answer: "서울", aiAnswer: true })], [{ ...asked, answer: "  " }])[0].answer).toBe("서울");
  });

  it("표시는 채운 값만 다시 정한다: 모델이 껐어도 원문에 없으면 켜고, 원문에 있으면 끈다", () => {
    const withModelOff = response({ answer: "서울", aiAnswer: false });

    expect(fill([withModelOff], [asked], context("원문"))[0].aiAnswer).toBe(true);
    expect(fill([withModelOff], [asked], context("수도는? 서울"))[0].aiAnswer).toBe(false);
    expect(fill([response({ answer: "서울", aiAnswer: true })], [asked], context("수도는? 서울"))[0].aiAnswer).toBe(true);
  });

  it("빈칸 수와 답 개수가 맞지 않는 후보는 그 문제를 그대로 두고 작업은 실패하지 않는다", () => {
    const raw = [response({ problem: planets.problem, blankAnswers: ["수성"] }), response({ answer: "서울", blankAnswers: ["부산"] })];

    expect(fill(raw, [planets, asked])).toEqual([planets, asked]);
  });

  it("빈칸 답을 answer에 적어 보낸 후보도 바로잡아, 비어 있던 빈칸만 채운다", () => {
    const [result] = fill([response({ problem: planets.problem, answer: "수성, 화성", aiAnswer: true })], [planets]);

    expect(result).toEqual({ ...planets, blankAnswers: ["지구", "화성"], aiBlankAnswers: [false, true] });
  });

  it("빈칸 없는 문제의 답을 blankAnswers에 적어 보낸 후보도 바로잡아 채운다", () => {
    const [result] = fill([response({ blankAnswers: ["서울"], aiBlankAnswers: [true] })], [asked]);

    expect(result).toEqual({ ...asked, answer: "서울", aiAnswer: true });
  });

  it.each([
    ["이미 모두 채워진 문제는 응답이 다른 값을 보내도", { ...planets, blankAnswers: ["지구", "화성"], aiBlankAnswers: [false, true] }, ["수성", "금성"]],
    ["응답의 빈칸 답도 비어 있으면", planets, ["", ""]],
  ])("채울 빈칸이 없는 후보는 그 문제를 바꾸지 않고 그대로 둔다: %s", (_, entry, given) => {
    const [result] = fill([response({ problem: planets.problem, blankAnswers: given, aiBlankAnswers: [true, true] })], [entry]);

    // toEqual이 아니라 같은 객체인지 본다. 값이 같아도 새로 만든 객체를 돌려주면 안 된다.
    expect(result).toBe(entry);
  });

  it("읽을 수 없는 항목은 건너뛰고 읽을 수 있는 항목으로 채운다", () => {
    const raw = [{ nonsense: true }, null, "문자열", response({ answer: "서울", aiAnswer: true })];

    expect(fill(raw, [asked])[0].answer).toBe("서울");
  });

  it("응답이 목록이 아니면 거절한다", () => {
    // 목록이면 채워지는 같은 입력으로 먼저 확인해 두어, 함수가 없어서 던지는 오류와 구분한다.
    expect(fill([response({ answer: "서울", aiAnswer: true })], [asked])[0].answer).toBe("서울");
    expect(() => fill({ problems: [] }, [asked])).toThrow();
    expect(() => fill(null, [asked])).toThrow();
  });
});

// 강의 노트만 다시(asked): 모델이 비운 칸은 원문으로 채우고, 채울 글이 원문에도 없으면 작업 전 강의를 그대로 둔다.
describe("강의 노트 다시 만들기 (asked)", () => {
  const blank = { title: "", description: "", body: "" };
  const previous = previousWith({ lecture: { ...lecture, selected: false } });

  it("모델이 강의 칸을 비워도 원문이 있으면 원문으로 채우고, 꺼 둔 선택을 지킨다", () => {
    const result = modules.lecture.apply(blank, previous, context("새 원문 첫 줄\n둘째 줄", { asked: true }));

    expect(result).toEqual({ lecture: { title: "새 원문 첫 줄", description: "둘째 줄", body: "새 원문 첫 줄\n둘째 줄", selected: false } });
  });

  it("채울 글이 원문에도 없으면(사진만 보낸 작업) 작업 전 강의를 그대로 둔다", () => {
    expect(modules.lecture.apply(blank, previous, context("", { asked: true }))).toEqual({ lecture: { ...lecture, selected: false } });
  });
});
