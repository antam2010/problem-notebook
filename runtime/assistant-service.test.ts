import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, emptyProposal, type Draft, type Proposal } from "../app/assistant-model";
import { assistantHandlers } from "./assistant-service";
import type { Store } from "./assistant-store";

// AI 상태 확인 경로는 로그인이 필요하고 저장소를 건드리지 않는다.
function handlers(user: { userId: string } | null, ai: boolean, up: boolean) {
  const available = vi.fn(async (_owner: string) => up);
  const { GET } = assistantHandlers({
    user: async () => user,
    store: () => { throw new Error("상태 확인은 저장소를 쓰지 않는다"); },
    generate: async () => { throw new Error("unused"); },
    schedule: () => {},
    mode: () => ({ ai, vision: false }),
    available,
  });
  return { available, status: () => GET(new Request("http://localhost/api/assistant?status")) };
}

describe("AI 상태 확인", () => {
  it("로그인하지 않으면 401이고 모델을 확인하지 않는다", async () => {
    const { available, status } = handlers(null, true, true);

    expect((await status()).status).toBe(401);
    expect(available).not.toHaveBeenCalled();
  });

  it.each([true, false])("AI 설정이 있으면 모델 확인 결과(%s)를 알려 준다", async (up) => {
    const { available, status } = handlers({ userId: "u" }, true, up);

    expect(await (await status()).json()).toEqual({ ai: true, up });
    // 계정마다 쓸 모델이 달라 로그인한 계정을 넘긴다.
    expect(available).toHaveBeenCalledWith("u");
  });

  it("AI 설정이 없으면 모델을 확인하지 않는다", async () => {
    const { available, status } = handlers({ userId: "u" }, false, true);

    expect(await (await status()).json()).toEqual({ ai: false, up: false });
    expect(available).not.toHaveBeenCalled();
  });
});

// 대화 작업(send·resume)은 메모리 저장소와 가짜 generate로 확인한다. save는 DB처럼 revision이 이어질 때만 받아들인다.
const draftId = "11111111-1111-4111-8111-111111111111";
const failureMessage = "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.";

type Generate = (draft: Draft, owner: string) => Promise<{ reply: string; proposal: Proposal }>;

function memoryStore() {
  const rows = new Map<string, string>();
  const read = (id: string) => {
    const text = rows.get(id);
    return text ? JSON.parse(text) as Draft : null;
  };
  const store: Store = {
    get: async (_owner, id) => read(id),
    list: async () => [],
    save: async (_owner, draft) => {
      const stored = read(draft.id);
      const accepted = draft.revision === 1 ? !stored : stored?.revision === draft.revision - 1;
      if (accepted) rows.set(draft.id, JSON.stringify(draft));
      return accepted;
    },
    commit: async (_owner, draft) => draft,
    remove: async (_owner, id) => rows.delete(id),
  };
  return { rows, read, store };
}

// run: false이면 작업을 예약만 하고 돌리지 않아 대기 중인 모양을 그대로 볼 수 있다.
function queue(options: { generate?: Generate; run?: boolean; vision?: boolean } = {}) {
  const { rows, read, store } = memoryStore();
  const generate = vi.fn<Generate>(options.generate ?? (async (draft) => ({ reply: "정리했어요", proposal: draft.proposal })));
  const { POST } = assistantHandlers({
    user: async () => ({ userId: "u" }), store: () => store, generate,
    schedule: options.run === false ? () => {} : (task) => task(),
    mode: () => ({ ai: true, vision: options.vision ?? false }), available: async () => true,
  });
  const post = (body: object) => POST(new Request("http://localhost/api/assistant", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }));
  const saved = () => {
    const draft = read(draftId);
    if (!draft) throw new Error("저장된 초안이 없다");
    return draft;
  };
  const seed = (changes: Partial<Draft>) => rows.set(draftId, JSON.stringify({ ...emptyDraft(draftId), revision: 1, source: "원문", ...changes }));
  return { rows, generate, post, saved, seed };
}

const sendBody = (changes: object = {}) => ({
  action: "send", id: draftId, revision: 0, source: "원문", image: null, proposal: emptyProposal, command: "용어 정리", ...changes,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("send·resume 작업 (지금 동작)", () => {
  it("send: 요청 문구를 사용자 메시지로 남기고 작업을 대기(queued, lease 0)로 저장한다", async () => {
    const { post, saved } = queue({ run: false });

    const response = await post(sendBody());

    expect(response.status).toBe(200);
    expect(saved()).toMatchObject({ revision: 1, source: "원문", messages: [{ role: "user", content: "용어 정리" }] });
    // 요청 종류 없이 온 요청은 직접 입력(custom)으로 저장한다.
    expect(saved().job).toEqual({ token: expect.any(String), state: "queued", lease: 0, kind: "custom" });
  });

  it("send: 작업이 끝나면 대화에 답을 남기고 job을 비운다", async () => {
    const { post, generate, saved } = queue();

    const response = await post(sendBody());

    expect(await response.json()).toMatchObject({ draft: { revision: 3, job: null } });
    expect(saved().messages).toEqual([{ role: "user", content: "용어 정리" }, { role: "assistant", content: "정리했어요" }]);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0].job).toMatchObject({ state: "running" });
    expect(generate.mock.calls[0][0].messages.at(-1)).toEqual({ role: "user", content: "용어 정리" });
  });

  it("resume: 실패한 작업은 같은 작업 값(token)으로 다시 대기시켜 이어서 만든다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { post, generate, saved } = queue();
    generate.mockRejectedValueOnce(new Error("boom"));
    await post(sendBody());
    const failed = saved().job;
    expect(failed).toEqual({ token: expect.any(String), state: "failed", lease: 0, error: failureMessage, kind: "custom" });

    const response = await post({ action: "resume", id: draftId });

    expect(response.status).toBe(200);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0].job).toMatchObject({ token: failed?.token, state: "running" });
    expect(saved().job).toBeNull();
    expect(saved().messages).toEqual([{ role: "user", content: "용어 정리" }, { role: "assistant", content: "정리했어요" }]);
  });
});

describe("send 보내기 전 확인 (지금 동작)", () => {
  it("사진만 있고 사진 모델이 없으면 400이고 아무것도 저장하지 않는다", async () => {
    const { post, rows } = queue();

    const response = await post(sendBody({ source: "", image: "data:image/png;base64,AAAA" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "이 환경에서는 사진의 글자를 직접 옮겨 원문에 넣어 주세요." });
    expect(rows.size).toBe(0);
  });

  it("원문도 사진도 지난 대화도 없으면 400이다", async () => {
    const { post, rows } = queue();

    const response = await post(sendBody({ source: "  " }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "원문이나 사진을 먼저 추가해 주세요." });
    expect(rows.size).toBe(0);
  });

  it("대화가 60개에 이르면 400이다", async () => {
    const { post, seed, generate } = queue();
    seed({ messages: Array.from({ length: 60 }, (_, index) => ({ role: index % 2 ? "assistant" : "user", content: `말 ${index}` })) });

    const response = await post(sendBody({ revision: 1 }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "대화가 길어졌어요. 초안을 저장하거나 새 대화를 시작해 주세요." });
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    ["다른 화면에서 고쳐 revision이 다르면", {}, 0],
    ["진행 중인 작업이 있으면", { job: { token: "t", state: "queued", lease: 0 } }, 1],
  ] as const)("%s 409이다", async (_, changes, revision) => {
    const { post, seed, generate } = queue();
    seed(changes);

    const response = await post(sendBody({ revision }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "다른 화면에서 기록이 변경됐어요. 최신 내용을 확인해 주세요." });
    expect(generate).not.toHaveBeenCalled();
  });

  it("이미 저장한 대화에는 보낼 수 없다", async () => {
    const { post, seed } = queue();
    seed({ receipt: { lecture: false, problems: 1, exams: false } });

    const response = await post(sendBody({ revision: 1 }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "저장한 대화예요. 새 대화를 시작해 주세요." });
  });

  it("요청 문구가 공백뿐인 직접 입력은 400이고 아무것도 저장하지 않는다", async () => {
    const { post, rows } = queue();

    const response = await post(sendBody({ command: "   " }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "요청 내용을 적어 주세요." });
    expect(rows.size).toBe(0);
  });
});

// SPEC-ASSIST-002: 정리하기와 다시 요청은 요청 종류로 보낸다. 서버는 종류를 작업과 함께 저장하고 대화에는 버튼 이름을 남긴다.
const withEmptyAnswer = {
  ...emptyProposal,
  problems: [{ problem: "수도는?", answer: "", blankAnswers: [], aiAnswer: false, aiBlankAnswers: [], selected: true }],
};
const filledProposal = {
  ...emptyProposal,
  problems: [
    { problem: "수도는?", answer: "서울", blankAnswers: [], aiAnswer: true, aiBlankAnswers: [], selected: true },
    { problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", "화성"], aiAnswer: false, aiBlankAnswers: [false, true], selected: false },
  ],
};

describe("send 요청 종류 (정리하기·다시 요청)", () => {
  it.each([
    ["organize", "정리하기"],
    ["terms", "용어만 다시"],
    ["answers", "문제 답 채우기"],
    ["lecture", "강의 노트만 다시"],
  ] as const)("%s: 요청 문구 없이 보내도 종류를 작업에 저장하고, 대화 기록에는 누른 버튼 이름을 남긴다", async (kind, label) => {
    const { post, saved } = queue({ run: false });

    const response = await post(sendBody({ kind, command: undefined, proposal: withEmptyAnswer }));

    expect(response.status).toBe(200);
    expect(saved().messages).toEqual([{ role: "user", content: label }]);
    expect(saved().job).toEqual({ token: expect.any(String), state: "queued", lease: 0, kind });
  });

  it("정리하기와 다시 요청 항목은 함께 온 요청 문구를 쓰지 않는다", async () => {
    const { post, saved } = queue({ run: false });

    await post(sendBody({ kind: "terms", command: "무시해야 하는 문구" }));

    expect(saved().messages).toEqual([{ role: "user", content: "용어만 다시" }]);
  });

  it("직접 입력: 사용자가 적은 문구를 사용자 메시지로 남기고 종류는 custom이다", async () => {
    const { post, saved } = queue({ run: false });

    await post(sendBody({ kind: "custom", command: "문제 정리" }));

    expect(saved().messages).toEqual([{ role: "user", content: "문제 정리" }]);
    expect(saved().job).toEqual({ token: expect.any(String), state: "queued", lease: 0, kind: "custom" });
  });

  it("요청 종류 없이 요청 문구만 온 요청은 직접 입력과 똑같이 처리한다", async () => {
    const plain = queue({ run: false });
    const explicit = queue({ run: false });

    await plain.post(sendBody({ command: "문제 정리" }));
    await explicit.post(sendBody({ kind: "custom", command: "문제 정리" }));

    // 작업 토큰과 저장 시각은 요청마다 달라서 같은 값으로 맞춘 뒤 비교한다.
    const alike = (draft: Draft) => ({ ...draft, updatedAt: 0, job: { ...draft.job, token: "t" } });
    expect(alike(plain.saved())).toEqual(alike(explicit.saved()));
  });

  it.each([
    ["공백뿐인 문구", { command: "   " }],
    ["문구 없음", { command: undefined }],
    ["종류가 custom이고 빈 문구", { kind: "custom", command: "" }],
    ["종류가 custom이고 문구 없음", { kind: "custom", command: undefined }],
  ])("문구가 빈 직접 입력은 작업을 만들지 않고 거절한다: %s", async (_, changes) => {
    const { post, rows, generate } = queue();

    const response = await post(sendBody(changes));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "요청 내용을 적어 주세요." });
    expect(rows.size).toBe(0);
    expect(generate).not.toHaveBeenCalled();
  });

  it("정리하기 같은 항목은 요청 문구가 비어 있어도 거절하지 않는다", async () => {
    const { post } = queue({ run: false });

    expect((await post(sendBody({ kind: "organize", command: "   " }))).status).toBe(200);
  });

  it("요청 종류가 목록에 없으면 입력 검사에서 400이다", async () => {
    const { post, rows } = queue();

    const response = await post(sendBody({ kind: "everything" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "입력 내용과 글자 수를 확인해 주세요." });
    expect(rows.size).toBe(0);
  });

  it.each([
    ["문제가 하나도 없으면", emptyProposal],
    ["모든 답과 빈칸 답이 채워져 있으면", filledProposal],
  ])("문제 답 채우기: %s 400이고 아무것도 저장하지 않는다", async (_, proposal) => {
    const { post, rows, generate } = queue();

    const response = await post(sendBody({ kind: "answers", proposal }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "채울 빈 답이 없어요." });
    expect(rows.size).toBe(0);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    ["고르지 않은 문제의 빈 답", { ...emptyProposal, problems: [{ ...withEmptyAnswer.problems[0], selected: false }] }],
    ["빈칸 문제의 비어 있는 빈칸 답", { ...emptyProposal, problems: [{ problem: "()와 ()는 행성이다.", answer: "", blankAnswers: ["지구", ""], aiAnswer: false, aiBlankAnswers: [false, false], selected: true }] }],
  ])("문제 답 채우기: %s이 있으면 받아들인다", async (_, proposal) => {
    const { post, saved } = queue({ run: false });

    const response = await post(sendBody({ kind: "answers", proposal }));

    expect(response.status).toBe(200);
    expect(saved().job).toMatchObject({ state: "queued", kind: "answers" });
  });

  it("채울 빈 답 확인은 보낸 초안의 지금 값으로 한다(카드에서 방금 고친 값 포함)", async () => {
    const { post, seed, rows } = queue({ run: false });
    seed({ proposal: withEmptyAnswer });

    const response = await post(sendBody({ kind: "answers", revision: 1, proposal: filledProposal }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "채울 빈 답이 없어요." });
    expect(JSON.parse(String(rows.get(draftId))).job).toBeNull();
  });

  it.each([
    ["원문도 사진도 지난 대화도 없으면", { source: "  " }, "원문이나 사진을 먼저 추가해 주세요."],
    ["사진만 있고 사진 모델이 없으면", { source: "", image: "data:image/png;base64,AAAA" }, "이 환경에서는 사진의 글자를 직접 옮겨 원문에 넣어 주세요."],
  ])("정리하기에도 보내기 전 확인은 그대로다: %s", async (_, changes, error) => {
    const { post, rows } = queue();

    const response = await post(sendBody({ kind: "organize", command: undefined, ...changes }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error });
    expect(rows.size).toBe(0);
  });

  it("이미 저장한 대화나 진행 중인 작업이 있으면 종류와 상관없이 거절한다", async () => {
    const saved = queue();
    saved.seed({ receipt: { lecture: false, problems: 1, exams: false } });
    const busy = queue();
    busy.seed({ job: { token: "t", state: "queued", lease: 0 } });

    const afterSave = await saved.post(sendBody({ kind: "organize", revision: 1 }));
    const whileBusy = await busy.post(sendBody({ kind: "terms", revision: 1 }));

    expect(afterSave.status).toBe(400);
    expect(await afterSave.json()).toEqual({ error: "저장한 대화예요. 새 대화를 시작해 주세요." });
    expect(whileBusy.status).toBe(409);
  });

  it("작업을 돌리는 쪽(generate)에는 요청 종류가 적힌 작업이 넘어간다", async () => {
    const { post, generate } = queue();

    await post(sendBody({ kind: "terms", command: undefined }));

    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0].job).toMatchObject({ state: "running", kind: "terms" });
    expect(generate.mock.calls[0][0].messages.at(-1)).toEqual({ role: "user", content: "용어만 다시" });
  });

  it("실패한 작업을 다시 시도하면 저장된 요청 종류를 그대로 쓴다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { post, generate, saved } = queue();
    generate.mockRejectedValueOnce(new Error("boom"));
    await post(sendBody({ kind: "terms", command: undefined }));
    const failed = saved().job;
    expect(failed).toEqual({ token: expect.any(String), state: "failed", lease: 0, error: failureMessage, kind: "terms" });

    const response = await post({ action: "resume", id: draftId });

    expect(response.status).toBe(200);
    expect(generate.mock.calls[1][0].job).toMatchObject({ token: failed?.token, state: "running", kind: "terms" });
    expect(saved().job).toBeNull();
    expect(saved().messages).toEqual([{ role: "user", content: "용어만 다시" }, { role: "assistant", content: "정리했어요" }]);
  });

  it("요청 종류가 없던 이전 작업도 다시 시도할 수 있다", async () => {
    const { post, seed, generate, saved } = queue();
    seed({ messages: [{ role: "user", content: "용어 정리" }], job: { token: "t", state: "failed", lease: 0, error: failureMessage } });

    const response = await post({ action: "resume", id: draftId });

    expect(response.status).toBe(200);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(saved().job).toBeNull();
  });
});
