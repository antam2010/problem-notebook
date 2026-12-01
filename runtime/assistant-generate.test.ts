import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, previewProposal, type Draft, type Proposal } from "../app/assistant-model";
import { modules } from "../app/assistant-modules";
import { checkModel, generateDraft } from "./assistant-generate";

// 가짜 모델(send)을 넣어 도우미 초안 만들기를 확인한다. 실제 네트워크 호출은 없다.
const id = "11111111-1111-4111-8111-111111111111";
const noteId = "22222222-2222-4222-8222-222222222222";
const examId = "33333333-3333-4333-8333-333333333333";
const config = { url: "http://model.test", model: "study-model" };

type RequestBody = {
  model: string;
  messages: { role: string; content: unknown }[];
  response_format: {
    type: string;
    json_schema: { name: string; strict: boolean; schema: { $schema?: string; properties: { proposal: { properties: object } } } };
  };
};

function draftWith(command: string, proposal: Partial<Proposal> = {}, changes: Partial<Draft> = {}): Draft {
  const empty = emptyDraft(id);
  return {
    ...empty, source: "원문", messages: [{ role: "user", content: command }],
    proposal: { ...empty.proposal, ...proposal }, ...changes,
  };
}

// 정해 둔 답을 돌려주는 가짜 모델이다. 받은 주소·헤더·본문을 calls에 남긴다.
function fakeModel(answer: object | string, status = 200) {
  const calls: { url: string; headers: Record<string, string>; body: RequestBody }[] = [];
  const send: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) });
    const content = typeof answer === "string" ? answer : JSON.stringify(answer);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
  };
  return { send, calls };
}

const termAnswer = { reply: "정리했어요", proposal: { terms: [{ word: "광합성", definition: "양분 만들기" }] } };

afterEach(() => {
  vi.useRealTimers();
});

describe("checkModel", () => {
  it("답 1토큰만 요청해 모델까지 확인하고, 성공 상태면 켜짐이다", async () => {
    const { send, calls } = fakeModel(termAnswer);

    expect(await checkModel({ ...config, key: "test-key" }, send)).toBe(true);
    expect(calls[0].url).toBe("http://model.test/v1/chat/completions");
    expect(calls[0].headers.Authorization).toBe("Bearer test-key");
    expect(calls[0].body).toMatchObject({ model: "study-model", max_tokens: 1 });
  });

  it("실패 상태나 연결 오류는 꺼짐이다", async () => {
    expect(await checkModel(config, fakeModel(termAnswer, 503).send)).toBe(false);
    expect(await checkModel(config, async () => { throw new TypeError("fetch failed"); })).toBe(false);
  });
});

describe("generateDraft", () => {
  it.each([{}, { url: "http://model.test" }, { model: "study-model" }])(
    "주소나 모델 이름이 없으면 모델을 부르지 않고 규칙 모드로 만든다: %o",
    async (partial) => {
      const draft = draftWith("용어 정리", {}, { source: "광합성: 양분 만들기" });
      const { send, calls } = fakeModel(termAnswer);

      const result = await generateDraft(draft, partial, send);

      expect(result).toEqual(previewProposal(draft.source, "용어 정리", draft.proposal));
      expect(calls).toHaveLength(0);
    },
  );

  it("고른 칸(용어)의 지시문·결과 모양·지금 값만 보내고, 고르지 않은 칸은 손대지 않는다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T20:00:00Z")); // 서울은 다음 날 05:00
    const lecture = { title: "강의", description: "", body: "본문", selected: false };
    const draft = draftWith("용어 정리해 줘", { lecture, terms: [{ word: "광합성", definition: "", selected: false }] });
    const { send, calls } = fakeModel({ reply: "정리했어요", proposal: { terms: [
      { word: "광합성", definition: "양분 만들기" }, { word: "광합성", definition: "중복" }, { word: "엽록체", definition: "" },
    ] } });

    const result = await generateDraft(draft, config, send);

    const [{ body }] = calls;
    expect(body.model).toBe("study-model");
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { name: "study_draft", strict: true } });
    const { schema } = body.response_format.json_schema;
    expect(schema.$schema).toBeUndefined();
    expect(Object.keys(schema.properties.proposal.properties)).toEqual(["terms"]);
    const system = String(body.messages[0].content);
    expect(system).toContain(modules.term.prompt);
    for (const other of [modules.lecture, modules.problem, modules.exam]) expect(system).not.toContain(other.prompt);
    expect(JSON.parse(String(body.messages.at(-1)?.content))).toEqual({
      today: "2026-12-02", source: "원문", command: "용어 정리해 줘",
      proposal: { terms: [{ word: "광합성", definition: "" }] },
    });

    expect(result.reply).toBe("정리했어요");
    expect(result.proposal.lecture).toBe(lecture);
    // 중복은 처음 것만 남기고, 이미 있던 용어는 선택 상태를 유지한다.
    expect(result.proposal.terms).toEqual([
      { word: "광합성", definition: "양분 만들기", selected: false },
      { word: "엽록체", definition: "", selected: true },
    ]);
  });

  it("계정에서 바꾼 지시문은 기본값 자리에 이름표를 붙여 넣고, 바꾸지 않은 칸은 기본값을 쓴다", async () => {
    const { send, calls } = fakeModel({ reply: "정리했어요", proposal: { problems: [], terms: [] } });
    const prompts = { term: "내 용어 지시", exam: "고르지 않은 칸 지시" };

    await generateDraft(draftWith("문제와 용어 정리"), { ...config, prompts }, send);

    const system = String(calls[0].body.messages[0].content);
    expect(system.endsWith(` problems: ${modules.problem.prompt} terms: 내 용어 지시`)).toBe(true);
    expect(system).not.toContain(modules.term.prompt);
    expect(system).not.toContain("고르지 않은 칸 지시");
  });

  it("시험 칸을 고르면 서울 기준 오늘부터 15일의 주 표시 달력을 함께 보낸다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T20:00:00Z")); // 서울은 2026-12-02(수)
    const { send, calls } = fakeModel({ reply: "ok", proposal: { problems: [], exam: null } });

    await generateDraft(draftWith("시험 일정 정리"), config, send);

    const { calendar } = JSON.parse(String(calls[0].body.messages.at(-1)?.content)) as { calendar: string[] };
    expect(calendar).toHaveLength(15);
    expect(calendar.slice(0, 6)).toEqual([
      "2026-12-02 이번 주 수요일", "2026-12-03 이번 주 목요일", "2026-12-04 이번 주 금요일",
      "2026-12-05 이번 주 토요일", "2026-12-06 이번 주 일요일", "2026-12-07 다음 주 월요일",
    ]);
    expect(calendar.at(-1)).toBe("2026-12-16 다다음 주 수요일");
  });

  it("원문과 요청의 상대 날짜 표현은 서울 기준으로 계산해 함께 보낸다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T20:00:00Z")); // 서울은 2026-12-02(수)
    const source = "이번 주 월요일에 낸 과제, 이번주 금요일 쪽지시험, 다다음 주 화요일 발표. 국내일정은 제외";
    const { send, calls } = fakeModel({ reply: "ok", proposal: { problems: [], exam: null } });

    await generateDraft(draftWith("모레 시험 문제 정리", {}, { source }), config, send);

    expect(JSON.parse(String(calls[0].body.messages.at(-1)?.content)).dates).toEqual({
      "이번 주 월요일": "2026-11-30", "이번주 금요일": "2026-12-04", "다다음 주 화요일": "2026-12-15", 모레: "2026-12-04",
    });
  });

  it("문제 칸: 내용이 하나도 없는 항목은 버린다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [
      { problem: "수도는?", answer: "서울", blankAnswers: [] },
      { problem: "", answer: " ", blankAnswers: [""] },
    ] } });

    const { proposal } = await generateDraft(draftWith("문제 정리"), config, send);

    expect(proposal.problems.map((item) => item.problem)).toEqual(["수도는?"]);
  });

  it.each(["http://model.test", "http://model.test/v1"])("주소 %s는 /v1/chat/completions로 보낸다", async (url) => {
    const { send, calls } = fakeModel(termAnswer);

    await generateDraft(draftWith("용어 정리"), { ...config, url }, send);

    expect(calls[0].url).toBe("http://model.test/v1/chat/completions");
  });

  it("키가 있으면 Authorization을 붙이고, 없으면 붙이지 않는다", async () => {
    const withKey = fakeModel(termAnswer);
    const withoutKey = fakeModel(termAnswer);

    await generateDraft(draftWith("용어 정리"), { ...config, key: "test-key" }, withKey.send);
    await generateDraft(draftWith("용어 정리"), config, withoutKey.send);

    expect(withKey.calls[0].headers.Authorization).toBe("Bearer test-key");
    expect(withoutKey.calls[0].headers).not.toHaveProperty("Authorization");
  });

  it("사진이 있고 사진 모델이 설정돼 있으면 사진 모델에 사진을 함께 보낸다", async () => {
    const image = "data:image/png;base64,AAAA";
    const { send, calls } = fakeModel(termAnswer);

    await generateDraft(draftWith("용어 정리", {}, { image }), { ...config, vision: "vision-model" }, send);

    expect(calls[0].body.model).toBe("vision-model");
    expect(calls[0].body.messages.at(-1)?.content).toEqual([
      { type: "text", text: expect.stringContaining("\"command\":\"용어 정리\"") },
      { type: "image_url", image_url: { url: image } },
    ]);
  });

  it("이전 대화는 최근 10개만 보내고, 마지막 명령은 JSON 입력으로 바꿔 보낸다", async () => {
    const messages: Draft["messages"] = Array.from({ length: 13 }, (_, i) => ({ role: "user", content: `말 ${i}` }));
    messages[12] = { role: "user", content: "용어 정리" };
    const { send, calls } = fakeModel(termAnswer);

    await generateDraft(draftWith("용어 정리", {}, { messages }), config, send);

    const sent = calls[0].body.messages;
    expect(sent).toHaveLength(12);
    expect(sent.slice(1, -1).map((message) => message.content)).toEqual(Array.from({ length: 10 }, (_, i) => `말 ${i + 2}`));
  });

  it("답이 ```json 울타리에 싸여 와도 읽는다", async () => {
    const { send } = fakeModel("```json\n" + JSON.stringify(termAnswer) + "\n```");

    const result = await generateDraft(draftWith("용어 정리"), config, send);

    expect(result.proposal.terms).toEqual([{ word: "광합성", definition: "양분 만들기", selected: true }]);
  });

  it("문제 칸: 띄어쓰기만 다른 같은 문제면 기존 연결과 선택 상태를 되살리고, 강의 선택 상태도 유지한다", async () => {
    const draft = draftWith("강의 필기와 문제 정리", {
      lecture: { title: "옛 강의", description: "", body: "옛 본문", selected: false },
      problems: [{ problem: "()는 둥글다", answer: "", blankAnswers: [""], selected: false, existingId: noteId }],
    });
    const { send } = fakeModel({ reply: "ok", proposal: {
      lecture: { title: "새 강의", description: "", body: "새 본문" },
      problems: [
        { problem: "()는  둥글다", answer: "", blankAnswers: ["지구"] },
        { problem: "새 문제", answer: "답", blankAnswers: [] },
      ],
    } });

    const { proposal } = await generateDraft(draft, config, send);

    expect(proposal.lecture).toEqual({ title: "새 강의", description: "", body: "새 본문", selected: false });
    expect(proposal.problems).toEqual([
      { problem: "()는  둥글다", answer: "", blankAnswers: ["지구"], selected: false, existingId: noteId },
      { problem: "새 문제", answer: "답", blankAnswers: [], selected: true },
    ]);
  });

  it.each([
    ["2026-12-15", examId],
    ["2026-12-16", undefined],
  ])("시험 칸: 이름과 날짜(%s)가 그대로일 때만 기존 시험 연결을 유지한다", async (date, expected) => {
    const draft = draftWith("시험 날짜 확인", { exam: { title: "중간고사", date: "2026-12-15", existingId: examId } });
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [], exam: { title: "중간고사", date } } });

    const { proposal } = await generateDraft(draft, config, send);

    expect(proposal.exam?.date).toBe(date);
    expect(proposal.exam?.existingId).toBe(expected);
  });

  it("문제 칸: 모델이 정답 자리를 헷갈리면 내용을 잃지 않는 범위에서 바로잡는다", async () => {
    // 실제 모델이 보낸 모양들이다.
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [
      { problem: "물의 화학식은 ()이다.", answer: "H2O", blankAnswers: ["H2O"] },
      { problem: "물의 화학식은 무엇입니까?", answer: "H2O", blankAnswers: ["()"] },
      { problem: "3.1 운동이 일어난 해는?", answer: "", blankAnswers: ["1919년"] },
      { problem: "대한민국의 수도는?", answer: "서울", blankAnswers: ["서울"] },
      { problem: "()는 몸속에서 산소를 나른다.", answer: "적혈구", blankAnswers: [""] },
      { problem: "우리나라의 수도는 ( ) 이다.", answer: "", blankAnswers: ["서울"] },
      { problem: "()와 ()는 지구형 행성이다.", answer: "수성, 금성", blankAnswers: ["", ""] },
      { problem: "1. 지구에서 가장 큰 바다는?", answer: "태평양", blankAnswers: [] },
      { problem: "광합성은 ( ) 에서 일어난다.", answer: ",", blankAnswers: ["엽록체"] },
    ] } });

    const { proposal } = await generateDraft(draftWith("문제 정리"), config, send);

    expect(proposal.problems.map(({ problem, answer, blankAnswers }) => [problem, answer, blankAnswers])).toEqual([
      ["물의 화학식은 ()이다.", "", ["H2O"]],
      ["물의 화학식은 무엇입니까?", "H2O", []],
      ["3.1 운동이 일어난 해는?", "1919년", []],
      ["대한민국의 수도는?", "서울", []],
      ["()는 몸속에서 산소를 나른다.", "", ["적혈구"]],
      ["우리나라의 수도는 () 이다.", "", ["서울"]],
      ["()와 ()는 지구형 행성이다.", "", ["수성", "금성"]],
      ["지구에서 가장 큰 바다는?", "태평양", []],
      ["광합성은 () 에서 일어난다.", "", ["엽록체"]],
    ]);
  });

  it("문제 칸: 지금 초안에 이미 있는 문장은 번호가 있어도 그대로 두고 기존 연결을 유지한다", async () => {
    const draft = draftWith("문제 정리", {
      problems: [{ problem: "1) 첫 문제", answer: "답", blankAnswers: [], selected: true, existingId: noteId }],
    });
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [{ problem: "1) 첫 문제", answer: "답", blankAnswers: [] }] } });

    const { proposal } = await generateDraft(draft, config, send);

    expect(proposal.problems[0]).toMatchObject({ problem: "1) 첫 문제", existingId: noteId });
  });

  it.each([
    { problem: "물의 화학식은 ()이다.", answer: "물", blankAnswers: ["H2O"] },
    { problem: "대한민국의 수도는?", answer: "서울", blankAnswers: ["부산"] },
    { problem: "()와 ()는 행성이다.", answer: "수성", blankAnswers: ["", ""] },
  ])("문제 칸: 어느 칸에 넣을지 알 수 없거나 두 정답이 다르면 거절한다: $problem", async (item) => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [item] } });

    await expect(generateDraft(draftWith("문제 정리"), config, send)).rejects.toThrow("빈칸 수와 답 개수를 맞춰 주세요.");
  });

  it("빈칸 수와 답 개수가 맞지 않는 답은 거절한다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [{ problem: "()는 둥글다", answer: "", blankAnswers: [] }] } });

    await expect(generateDraft(draftWith("문제 정리"), config, send)).rejects.toThrow("빈칸 수와 답 개수를 맞춰 주세요.");
  });

  it("고른 칸이 빠진 답은 거절한다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: {} });

    await expect(generateDraft(draftWith("용어 정리"), config, send)).rejects.toMatchObject({ name: "ZodError" });
  });

  it("JSON이 아닌 답은 거절한다", async () => {
    const { send } = fakeModel("죄송해요, 정리할 수 없어요.");

    await expect(generateDraft(draftWith("용어 정리"), config, send)).rejects.toThrow(SyntaxError);
  });

  it("모델 서버가 실패 상태를 돌려주면 LiteLLMRequestError로 알린다", async () => {
    const { send } = fakeModel(termAnswer, 400);

    await expect(generateDraft(draftWith("용어 정리"), config, send)).rejects.toMatchObject({ name: "LiteLLMRequestError" });
  });
});
