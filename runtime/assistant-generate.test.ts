import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, previewProposal, type Draft, type Proposal, type RequestKind } from "../app/assistant-model";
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
    const draft = draftWith("용어 정리해 줘", { lecture, terms: [{ word: "광합성", definition: "", aiDefinition: false, selected: false }] });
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
    // 중복은 처음 것만 남기고, 이미 있던 용어는 선택 상태를 유지한다. 원문과 요청에 없는 뜻은 AI가 채운 값으로 표시하고, 빈 뜻은 표시하지 않는다.
    expect(result.proposal.terms).toEqual([
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: false },
      { word: "엽록체", definition: "", aiDefinition: false, selected: true },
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

    expect(result.proposal.terms).toEqual([{ word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: true }]);
  });

  it("문제 칸: 띄어쓰기만 다른 같은 문제면 기존 연결과 선택 상태를 되살리고, 강의 선택 상태도 유지한다", async () => {
    const draft = draftWith("강의 필기와 문제 정리", {
      lecture: { title: "옛 강의", description: "", body: "옛 본문", selected: false },
      problems: [{ problem: "()는 둥글다", answer: "", blankAnswers: [""], aiAnswer: false, aiBlankAnswers: [false], selected: false, existingId: noteId }],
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
    // 비어 있던 빈칸에 새로 들어온 "지구"와 새 문제의 "답"은 원문에 없으므로 AI가 채운 값으로 표시한다.
    expect(proposal.problems).toEqual([
      { problem: "()는  둥글다", answer: "", blankAnswers: ["지구"], aiAnswer: false, aiBlankAnswers: [true], selected: false, existingId: noteId },
      { problem: "새 문제", answer: "답", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [], selected: true },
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
      problems: [{ problem: "1) 첫 문제", answer: "답", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true, existingId: noteId }],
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

// 칸을 고르는 규칙과 결과 모양의 지금 동작. 요청 종류를 넣기 전에 먼저 고정해 두는 특성 시험이다.
type Shape = Record<string, { type?: string; anyOf?: unknown[] }>;
const proposalShape = (call: { body: RequestBody }) => call.body.response_format.json_schema.schema.properties.proposal.properties as Shape;

describe("generateDraft: 칸 고르기 (지금 동작)", () => {
  it("강의 요청에 강의가 없으면 결과를 null로 넘기지 못하게 하고, 비운 제목·소개를 원문으로 채운다", async () => {
    const source = "광합성\n식물이 빛으로 양분을 만든다.";
    const { send, calls } = fakeModel({ reply: "ok", proposal: { lecture: { title: "", description: "", body: "" } } });

    const { proposal } = await generateDraft(draftWith("강의 메모 정리", {}, { source }), config, send);

    expect(calls).toHaveLength(1);
    expect(Object.keys(proposalShape(calls[0]))).toEqual(["lecture"]);
    expect(proposalShape(calls[0]).lecture).toMatchObject({ type: "object" });
    expect(proposalShape(calls[0]).lecture).not.toHaveProperty("anyOf");
    expect(proposal.lecture).toEqual({ title: "광합성", description: "식물이 빛으로 양분을 만든다.", body: source, selected: true });
  });

  it("이미 강의가 있으면 강의를 콕 집어도 null을 허용하고, 모델이 바꾼 그대로 둔다", async () => {
    const lecture = { title: "옛 강의", description: "옛 소개", body: "옛 본문", selected: false };
    const { send, calls } = fakeModel({ reply: "ok", proposal: { lecture: { title: "새 강의", description: "", body: "새 본문" } } });

    const { proposal } = await generateDraft(draftWith("강의 메모 정리", { lecture }), config, send);

    expect(proposalShape(calls[0]).lecture).toHaveProperty("anyOf");
    expect(proposal.lecture).toEqual({ title: "새 강의", description: "", body: "새 본문", selected: false });
  });

  it("요청에서 기능을 가릴 수 없고 초안이 비어 있으면 네 칸을 한 번에 모두 보낸다(강의는 null 허용)", async () => {
    const { send, calls } = fakeModel({ reply: "ok", proposal: { lecture: null, problems: [], exam: null, terms: [] } });

    const { proposal } = await generateDraft(draftWith("정리해 줘"), config, send);

    expect(calls).toHaveLength(1);
    expect(Object.keys(proposalShape(calls[0]))).toEqual(["lecture", "problems", "exam", "terms"]);
    expect(proposalShape(calls[0]).lecture).toHaveProperty("anyOf");
    expect(proposal).toEqual({ lecture: null, problems: [], exam: null, terms: [] });
  });

  it("시험 칸의 답이 잘못되면(날짜 형식) 작업 전체가 실패한다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [], exam: { title: "중간고사", date: "다음 주 월요일" } } });

    await expect(generateDraft(draftWith("시험 일정 정리"), config, send)).rejects.toMatchObject({ name: "ZodError" });
  });
});

// SPEC-ASSIST-002: 요청 종류(정리하기·다시 요청)와 AI가 채운 값 표시. 대화 기록의 마지막 말은 누른 버튼 이름(직접 입력이면 적은 문구)이다.
const labels = { organize: "정리하기", terms: "용어만 다시", answers: "문제 답 채우기", lecture: "강의 노트만 다시" } as const;

function jobDraft(kind: RequestKind, proposal: Partial<Proposal> = {}, changes: Partial<Draft> = {}, typed = "정리해 줘"): Draft {
  const content = kind === "custom" ? typed : labels[kind];
  return draftWith(content, proposal, { job: { token: "t", state: "running", lease: 1, kind }, ...changes });
}

type Items = { items: { required?: string[]; properties?: Record<string, unknown> } };
const itemsOf = (call: { body: RequestBody }, key: string) => (proposalShape(call)[key] as unknown as Items).items;
const inputOf = (call: { body: RequestBody }) => JSON.parse(String(call.body.messages.at(-1)?.content)) as Record<string, unknown>;

const noteSource = "세포 이야기\n세포는 생명의 단위다.";
const organized = { reply: "정리했어요", proposal: {
  lecture: { title: "", description: "", body: "" },
  problems: [{ problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [] }],
  exam: null,
  terms: [{ word: "세포", definition: "생명의 단위", aiDefinition: false }],
} };
const validAnswers = {
  organize: organized,
  terms: { reply: "ok", proposal: { terms: [] } },
  answers: { reply: "ok", proposal: { problems: [] } },
  lecture: { reply: "ok", proposal: { lecture: { title: "", description: "", body: "" } } },
};

describe("generateDraft: 요청 종류 (정리하기와 다시 요청)", () => {
  it("정리하기: 네 칸을 모델 요청 한 번에 모두 보내고, 강의는 반드시 채우게 하며 시험은 비워 둘 수 있게 한다", async () => {
    const { send, calls } = fakeModel(organized);

    const { proposal } = await generateDraft(jobDraft("organize", {}, { source: noteSource }), config, send);

    expect(calls).toHaveLength(1);
    const shape = proposalShape(calls[0]);
    expect(Object.keys(shape)).toEqual(["lecture", "problems", "exam", "terms"]);
    expect(shape.lecture).not.toHaveProperty("anyOf");
    expect(shape.exam).toHaveProperty("anyOf");
    expect(proposal.lecture).toEqual({ title: "세포 이야기", description: "세포는 생명의 단위다.", body: noteSource, selected: true });
    expect(proposal.exam).toBeNull();
    expect(proposal.problems.map((item) => item.problem)).toEqual(["수도는?"]);
    expect(proposal.terms.map((item) => item.word)).toEqual(["세포"]);
  });

  it("정리하기: 원문이 `문제:`·`답:` 형식이면 강의를 억지로 만들게 하지 않는다(null 허용)", async () => {
    const { send, calls } = fakeModel({ ...organized, proposal: { ...organized.proposal, lecture: null } });

    const { proposal } = await generateDraft(jobDraft("organize", {}, { source: "문제: 수도는?\n답: 서울" }), config, send);

    expect(proposalShape(calls[0]).lecture).toHaveProperty("anyOf");
    expect(proposal.lecture).toBeNull();
  });

  it("정리하기: 이미 강의가 있으면 강의 칸은 null을 허용하고 모델이 바꾼 그대로 둔다", async () => {
    const lecture = { title: "옛 강의", description: "옛 소개", body: "옛 본문", selected: false };
    const { send, calls } = fakeModel({ ...organized, proposal: { ...organized.proposal, lecture: { title: "새 강의", description: "", body: "새 본문" } } });

    const { proposal } = await generateDraft(jobDraft("organize", { lecture }, { source: noteSource }), config, send);

    expect(proposalShape(calls[0]).lecture).toHaveProperty("anyOf");
    expect(proposal.lecture).toEqual({ title: "새 강의", description: "", body: "새 본문", selected: false });
  });

  it("정리하기: 시험 칸이 들어가므로 서울 기준 달력과 원문의 상대 날짜를 함께 보낸다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T20:00:00Z")); // 서울은 2026-12-02(수)
    const { send, calls } = fakeModel(organized);

    await generateDraft(jobDraft("organize", {}, { source: `이번 주 금요일 쪽지시험이 있어요.\n${noteSource}` }), config, send);

    const input = inputOf(calls[0]) as { calendar: string[]; dates: object };
    expect(input.calendar).toHaveLength(15);
    expect(input.dates).toEqual({ "이번 주 금요일": "2026-12-04" });
  });

  it.each([
    ["organize", /^Organize the whole source/],
    ["terms", /^Redo only the glossary terms/],
    ["answers", /^Fill only the empty answers/],
    ["lecture", /^Redo only the lecture note/],
  ] as const)("%s: 모델에는 고정된 영어 요청문만 보내고, 대화 기록의 버튼 이름은 보내지 않는다", async (kind, pattern) => {
    const problems = [{ problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }];
    const { send, calls } = fakeModel(validAnswers[kind]);

    await generateDraft(jobDraft(kind, { problems }, { source: noteSource }), config, send);

    expect(calls).toHaveLength(1);
    expect(inputOf(calls[0]).command).toMatch(pattern);
    expect(String(calls[0].body.messages.at(-1)?.content)).not.toContain(labels[kind]);
  });

  it("직접 입력: 사용자가 적은 문구를 그대로 모델에 보낸다", async () => {
    const { send, calls } = fakeModel(termAnswer);

    await generateDraft(jobDraft("custom", {}, { source: noteSource }, "용어 정리해 줘"), config, send);

    expect(inputOf(calls[0]).command).toBe("용어 정리해 줘");
  });

  it("칸은 대화 기록의 말이 아니라 작업에 적힌 요청 종류로 고른다", async () => {
    const draft = draftWith("정리하기", {}, { source: noteSource, job: { token: "t", state: "running", lease: 1, kind: "terms" } });
    const { send, calls } = fakeModel(validAnswers.terms);

    await generateDraft(draft, config, send);

    expect(Object.keys(proposalShape(calls[0]))).toEqual(["terms"]);
  });

  it("용어만 다시: 용어 칸만 보내고, 강의·문제·시험은 작업 전과 똑같이 남기며 같은 용어의 선택 상태를 지킨다", async () => {
    const lecture = { title: "강의", description: "", body: "본문", selected: true };
    const problems = [{ problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }];
    const exam = { title: "중간고사", date: "2026-12-15", existingId: examId };
    const terms = [{ word: "세포", definition: "옛 뜻", aiDefinition: false, selected: false }];
    const { send, calls } = fakeModel({ reply: "ok", proposal: { terms: [
      { word: "세포", definition: "기본 단위", aiDefinition: false }, { word: "광합성", definition: "양분 만들기", aiDefinition: false },
    ] } });

    const { proposal } = await generateDraft(jobDraft("terms", { lecture, problems, exam, terms }, { source: noteSource }), config, send);

    expect(calls).toHaveLength(1);
    const input = inputOf(calls[0]);
    expect(Object.keys(proposalShape(calls[0]))).toEqual(["terms"]);
    expect(Object.keys(input.proposal as object)).toEqual(["terms"]);
    expect(input).not.toHaveProperty("calendar");
    expect(proposal.lecture).toBe(lecture);
    expect(proposal.problems).toBe(problems);
    expect(proposal.exam).toBe(exam);
    expect(proposal.terms).toEqual([
      { word: "세포", definition: "기본 단위", aiDefinition: true, selected: false },
      { word: "광합성", definition: "양분 만들기", aiDefinition: true, selected: true },
    ]);
  });

  it("강의 노트만 다시: 이미 강의가 있어도 강의 칸만, 반드시 채우게 하는 틀로 보내고 비운 칸은 원문으로 채우며 꺼 둔 선택을 지킨다", async () => {
    const lecture = { title: "옛 강의", description: "옛 소개", body: "옛 본문", selected: false };
    const problems = [{ problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }];
    const terms = [{ word: "세포", definition: "기본 단위", aiDefinition: false, selected: true }];
    const { send, calls } = fakeModel({ reply: "ok", proposal: { lecture: { title: "새 강의", description: "새 소개", body: "" } } });

    const { proposal } = await generateDraft(jobDraft("lecture", { lecture, problems, terms }, { source: noteSource }), config, send);

    expect(calls).toHaveLength(1);
    expect(Object.keys(proposalShape(calls[0]))).toEqual(["lecture"]);
    expect(proposalShape(calls[0]).lecture).not.toHaveProperty("anyOf");
    expect(proposal.lecture).toEqual({ title: "새 강의", description: "새 소개", body: noteSource, selected: false });
    expect(proposal.problems).toBe(problems);
    expect(proposal.terms).toBe(terms);
  });

  it("직접 입력: 요청 문구로 칸을 고르는 지금 방식 그대로다", async () => {
    const { send, calls } = fakeModel(validAnswers.terms);

    await generateDraft(jobDraft("custom", {}, {}, "용어 정리해 줘"), config, send);
    await generateDraft(draftWith("용어 정리해 줘"), config, fakeModel(validAnswers.terms).send);

    expect(Object.keys(proposalShape(calls[0]))).toEqual(["terms"]);
  });

  it("요청 종류가 없는 작업(이전 작업)은 직접 입력과 같다", async () => {
    const withoutKind = fakeModel(validAnswers.terms);
    const custom = fakeModel(validAnswers.terms);

    const first = await generateDraft(draftWith("용어 정리해 줘", {}, { source: noteSource }), config, withoutKind.send);
    const second = await generateDraft(jobDraft("custom", {}, { source: noteSource }, "용어 정리해 줘"), config, custom.send);

    expect(withoutKind.calls[0].body).toEqual(custom.calls[0].body);
    expect(first).toEqual(second);
  });

  it("정리하기: 모델 지시문은 계정에서 바꾼 것을 그대로 쓰고, 용어·문제 지시문은 원문에 없는 값을 채우고 표시하라고 요청한다", async () => {
    const { send, calls } = fakeModel(organized);

    await generateDraft(jobDraft("organize", {}, { source: noteSource }), config, send);

    const system = String(calls[0].body.messages[0].content);
    for (const part of Object.values(modules)) expect(system).toContain(part.prompt);
    expect(system).toContain("aiDefinition");
    expect(system).toContain("aiAnswer");
    expect(system).toContain("aiBlankAnswers");
    expect(system).not.toContain("leave it empty");
    expect(system).toContain("do not guess test names or dates");
  });

  it("다시 요청에서도 계정에서 바꾼 지시문을 쓴다", async () => {
    const { send, calls } = fakeModel(validAnswers.terms);
    const draft = draftWith("정리하기", {}, { source: noteSource, job: { token: "t", state: "running", lease: 1, kind: "terms" } });

    await generateDraft(draft, { ...config, prompts: { term: "내 용어 지시" } }, send);

    expect(String(calls[0].body.messages[0].content).endsWith(" terms: 내 용어 지시")).toBe(true);
  });
});

describe("generateDraft: 정리하기에서 시험 부분만 틀렸을 때", () => {
  const exam = { title: "중간고사", date: "2026-12-15", existingId: examId };
  const withExam = (part: unknown) => ({ reply: "정리했어요", proposal: { ...organized.proposal, exam: part } });

  it.each([
    ["날짜 형식이 틀리면", { title: "중간고사", date: "다음 주 월요일" }],
    ["시험 부분이 응답에서 빠지면", undefined],
    ["시험 부분이 객체가 아니면", "내일"],
  ])("%s 시험은 작업 전 값으로 남기고, 같은 응답의 강의·문제·용어는 반영한다", async (_, part) => {
    const { send } = fakeModel(withExam(part));

    const { proposal } = await generateDraft(jobDraft("organize", { exam }, { source: noteSource }), config, send);

    expect(proposal.exam).toBe(exam);
    expect(proposal.lecture).toMatchObject({ title: "세포 이야기", selected: true });
    expect(proposal.problems.map((item) => item.problem)).toEqual(["수도는?"]);
    expect(proposal.terms.map((item) => item.word)).toEqual(["세포"]);
  });

  it("작업 전에 시험이 없었으면 시험 없이 나머지만 반영한다", async () => {
    const { send } = fakeModel(withExam({ title: "중간고사", date: "다음 주 월요일" }));

    const { proposal } = await generateDraft(jobDraft("organize", {}, { source: noteSource }), config, send);

    expect(proposal.exam).toBeNull();
    expect(proposal.terms.map((item) => item.word)).toEqual(["세포"]);
  });

  it("시험 부분이 맞으면 그대로 반영한다(같은 이름과 날짜면 기존 시험 연결도 유지한다)", async () => {
    const { send } = fakeModel(withExam({ title: "중간고사", date: "2026-12-15" }));

    const { proposal } = await generateDraft(jobDraft("organize", { exam }, { source: noteSource }), config, send);

    expect(proposal.exam).toEqual({ title: "중간고사", date: "2026-12-15", existingId: examId });
  });

  it("시험이 아닌 부분이 틀리면 정리하기도 작업 전체가 실패한다", async () => {
    const wrongProblem = { reply: "ok", proposal: { ...organized.proposal, problems: [{ problem: "()는 둥글다", answer: "", blankAnswers: [] }] } };
    const noTerms = { reply: "ok", proposal: { lecture: organized.proposal.lecture, problems: [], exam: null } };

    await expect(generateDraft(jobDraft("organize", {}, { source: noteSource }), config, fakeModel(wrongProblem).send))
      .rejects.toThrow("빈칸 수와 답 개수를 맞춰 주세요.");
    await expect(generateDraft(jobDraft("organize", {}, { source: noteSource }), config, fakeModel(noTerms).send))
      .rejects.toMatchObject({ name: "ZodError" });
  });

  it("직접 입력에서 시험 부분이 틀리면 작업 전체가 실패한다(예외는 정리하기뿐이다)", async () => {
    const answer = { reply: "ok", proposal: { problems: [], exam: { title: "중간고사", date: "다음 주 월요일" } } };

    await expect(generateDraft(jobDraft("custom", {}, {}, "시험 일정 정리"), config, fakeModel(answer).send))
      .rejects.toMatchObject({ name: "ZodError" });
  });
});

describe("generateDraft: 문제 답 채우기", () => {
  const filled = { problem: "물의 화학식은?", answer: "H2O", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true };
  const problems = [
    { problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: false, existingId: noteId },
    { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", ""], aiAnswer: false, aiBlankAnswers: [false, false], selected: true },
    filled,
  ];
  const lecture = { title: "강의", description: "", body: "본문", selected: true };
  const terms = [{ word: "세포", definition: "기본 단위", aiDefinition: false, selected: true }];
  const exam = { title: "중간고사", date: "2026-12-15", existingId: examId };

  it("문제 칸만, 한 번에 보내고 비어 있던 답과 빈칸 답만 응답으로 채운다", async () => {
    const { send, calls } = fakeModel({ reply: "채웠어요", proposal: { problems: [
      { problem: "물의 화학식은?", answer: "수소", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [] },
      { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [] },
      { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, true] },
      { problem: "새 문제", answer: "새 답", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [] },
    ] } });

    const result = await generateDraft(jobDraft("answers", { lecture, problems, terms, exam }, { source: noteSource }), config, send);

    expect(calls).toHaveLength(1);
    expect(Object.keys(proposalShape(calls[0]))).toEqual(["problems"]);
    expect(result.reply).toBe("채웠어요");
    // 문제 목록·순서·선택·기존 연결은 그대로이고, 이미 채워진 답("H2O")과 응답에 새로 생긴 문제는 건드리지 않는다.
    expect(result.proposal.problems).toEqual([
      { ...problems[0], answer: "서울", aiAnswer: true },
      { ...problems[1], blankAnswers: ["지구", "화성"], aiBlankAnswers: [false, true] },
      filled,
    ]);
    expect(result.proposal.lecture).toBe(lecture);
    expect(result.proposal.terms).toBe(terms);
    expect(result.proposal.exam).toBe(exam);
  });

  it("응답이 문제를 빠뜨리거나 빈칸 수가 맞지 않는 답이면 그 문제는 비워 둔 채로 두고 작업은 실패하지 않는다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [
      { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["하나뿐"], aiAnswer: false, aiBlankAnswers: [false] },
    ] } });

    const { proposal } = await generateDraft(jobDraft("answers", { problems }, { source: noteSource }), config, send);

    expect(proposal.problems).toEqual(problems);
  });

  it("응답의 문제 칸이 목록이 아니면 작업이 실패한다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: "없음" } });

    await expect(generateDraft(jobDraft("answers", { problems }, { source: noteSource }), config, send)).rejects.toBeDefined();
  });

  it("모델에는 지금 문제 목록을 보내 답을 채우게 한다", async () => {
    const { send, calls } = fakeModel({ reply: "ok", proposal: { problems: [] } });

    await generateDraft(jobDraft("answers", { problems }, { source: noteSource }), config, send);

    expect((inputOf(calls[0]).proposal as { problems: { problem: string }[] }).problems.map((item) => item.problem))
      .toEqual(["수도는?", "()와 ()는 행성이다.", "물의 화학식은?"]);
  });
});

describe("generateDraft: AI가 채운 값 표시", () => {
  const source = "광합성: 빛으로 양분을 만든다\n1. 수도는? / 답: 서울";

  it("용어: 원문에 적힌 뜻은 표시하지 않고 원문에 없는 뜻만 표시한다(모델이 거짓으로 보내도). 빈 뜻은 표시하지 않는다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { terms: [
      { word: "광합성", definition: "빛으로 양분을 만든다", aiDefinition: false },
      { word: "엽록체", definition: "광합성이 일어나는 곳", aiDefinition: false },
      { word: "세포", definition: "", aiDefinition: true },
    ] } });

    const { proposal } = await generateDraft(jobDraft("custom", {}, { source }, "용어 정리"), config, send);

    expect(proposal.terms.map((item) => [item.word, item.aiDefinition])).toEqual([["광합성", false], ["엽록체", true], ["세포", false]]);
  });

  it("문제: 모델이 표시를 빠뜨려도 원문에 없는 답은 표시하고, 원문에 있는 답은 표시하지 않는다. 모델이 켠 표시는 유지한다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { problems: [
      { problem: "수도는?", answer: "서울", blankAnswers: [] },
      { problem: "()는 행성이다.", answer: "", blankAnswers: ["지구"] },
      { problem: "서울은 ()이다.", answer: "", blankAnswers: ["서울"], aiAnswer: false, aiBlankAnswers: [true] },
    ] } });

    const { proposal } = await generateDraft(jobDraft("custom", {}, { source }, "문제 정리"), config, send);

    expect(proposal.problems.map((item) => [item.problem, item.aiAnswer, item.aiBlankAnswers])).toEqual([
      ["수도는?", false, []], ["()는 행성이다.", false, [true]], ["서울은 ()이다.", false, [true]],
    ]);
  });

  it("직접 입력: 요청 문구에 적은 내용도 사용자 글이므로 AI가 채운 값으로 표시하지 않는다", async () => {
    const { send } = fakeModel({ reply: "ok", proposal: { terms: [{ word: "세포", definition: "기본 단위", aiDefinition: false }] } });

    const { proposal } = await generateDraft(jobDraft("custom", {}, { source }, "용어 정리, 세포는 기본 단위라고 적어 줘"), config, send);

    expect(proposal.terms[0]).toMatchObject({ word: "세포", aiDefinition: false });
  });

  it("작업 전 초안에 같은 값이 있으면 그 값의 이전 표시를 따른다(켜진 표시도, 꺼진 표시도)", async () => {
    const terms = [
      { word: "세포", definition: "기본 단위", aiDefinition: true, selected: true },
      { word: "광합성", definition: "양분 만들기", aiDefinition: false, selected: true },
    ];
    const { send } = fakeModel({ reply: "ok", proposal: { terms: [
      { word: "세포", definition: "기본 단위", aiDefinition: false }, { word: "광합성", definition: "양분 만들기", aiDefinition: true },
    ] } });

    const { proposal } = await generateDraft(jobDraft("terms", { terms }, { source: noteSource }), config, send);

    expect(proposal.terms.map((item) => item.aiDefinition)).toEqual([true, false]);
  });

  it("원문 글자 없이 사진만 보낸 작업은 모델이 보낸 표시를 따른다", async () => {
    const draft = jobDraft("terms", {}, { source: "", image: "data:image/png;base64,AAAA" });
    const { send } = fakeModel({ reply: "ok", proposal: { terms: [
      { word: "가", definition: "첫째 뜻", aiDefinition: false }, { word: "나", definition: "둘째 뜻", aiDefinition: true }, { word: "다", definition: "", aiDefinition: true },
    ] } });

    const { proposal } = await generateDraft(draft, { ...config, vision: "vision-model" }, send);

    expect(proposal.terms.map((item) => item.aiDefinition)).toEqual([false, true, false]);
  });

  it("모델 결과 틀: 표시 칸은 모두 필수이고 기본값이 없다(용어 뜻 하나, 문제 답 하나와 빈칸마다 하나씩)", async () => {
    const { send, calls } = fakeModel({ reply: "ok", proposal: { problems: [], terms: [] } });

    await generateDraft(jobDraft("custom", {}, {}, "문제와 용어 정리"), config, send);

    const schema = calls[0].body.response_format.json_schema.schema;
    expect(itemsOf(calls[0], "terms").required).toEqual(["word", "definition", "aiDefinition"]);
    expect(itemsOf(calls[0], "problems").required).toEqual(["problem", "answer", "blankAnswers", "aiAnswer", "aiBlankAnswers"]);
    expect(itemsOf(calls[0], "problems").properties).toMatchObject({ aiAnswer: { type: "boolean" }, aiBlankAnswers: { type: "array", items: { type: "boolean" } } });
    expect(JSON.stringify(schema)).not.toContain('"default"');
  });
});

describe("generateDraft: 규칙 모드와 요청 종류", () => {
  it.each(["organize", "terms", "answers", "lecture", "custom"] as const)("모델 설정이 없으면 %s 요청도 모델을 부르지 않고 규칙 모드로 만든다", async (kind) => {
    const { send, calls } = fakeModel(termAnswer);
    const draft = jobDraft(kind, {}, { source: "세포 이야기\n광합성: 양분 만들기\n1. 수도는? / 서울" }, "용어 정리");

    const result = await generateDraft(draft, {}, send);

    expect(calls).toHaveLength(0);
    expect(result).toEqual(previewProposal(draft.source, draft.messages.at(-1)?.content ?? "", draft.proposal, kind));
  });

  it("정리하기는 빈 초안을 기본 규칙으로 정리하고, 용어만 다시는 규칙 모드에서 쓸 수 없다고 알린다", async () => {
    const source = "세포 이야기\n광합성: 양분 만들기\n1. 수도는? / 서울";

    const organize = await generateDraft(jobDraft("organize", {}, { source }), {}, fakeModel(termAnswer).send);
    const terms = await generateDraft(jobDraft("terms", {}, { source }), {}, fakeModel(termAnswer).send);

    expect(organize.reply).toBe("붙여넣은 원문을 기본 규칙으로 정리했어요. 항목을 펼쳐 확인하고 고쳐 주세요.");
    expect(organize.proposal.terms.map((item) => item.word)).toEqual(["광합성"]);
    expect(terms.reply).toBe("기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.");
    expect(terms.proposal.terms).toEqual([]);
  });
});
