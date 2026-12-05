import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 모델 확인은 실제 호출이라, 여러 화면과 계정이 물어도 모델 이름마다 30초에 한 번만 나가야 한다.
// 계정의 모델 설정 읽기(runtime/node/prompts.ts)는 대역이다. settings에 없는 계정은 설정이 없는 계정이다.
const state = vi.hoisted(() => ({ userId: "u", settings: new Map<string, { allowed: string[]; selected: string | null }>() }));
vi.mock("./auth", () => ({ getNotebookUser: async () => ({ userId: state.userId }) }));
vi.mock("./prompts", () => ({ modelSetting: async (owner: string) => state.settings.get(owner) }));

let GET: typeof import("./assistant").GET;

beforeEach(async () => {
  // 확인 결과 캐시는 모듈에 남으므로 시험마다 새로 불러온다.
  vi.resetModules();
  ({ GET } = await import("./assistant"));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  state.userId = "u";
  state.settings.clear();
  delete process.env.LITELLM_BASE_URL;
  delete process.env.LITELLM_MODEL;
});

const status = async () => (await GET(new Request("http://localhost/api/assistant?status"))).json();

function aiMode(model: string) {
  process.env.LITELLM_BASE_URL = "http://model.test";
  process.env.LITELLM_MODEL = model;
}

// 받은 확인 요청을 남기는 가짜 LiteLLM이다.
function fakeLiteLLM() {
  const send = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", send);
  return { send, models: () => send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).model as string) };
}

describe("Node AI 상태", () => {
  it("30초 동안은 모델을 한 번만 부르고, 지나면 다시 확인한다", async () => {
    aiMode("study-model");
    vi.useFakeTimers({ toFake: ["Date"] });
    const { send, models } = fakeLiteLLM();

    expect(await status()).toEqual({ ai: true, up: true });
    expect(await status()).toEqual({ ai: true, up: true });
    expect(send).toHaveBeenCalledTimes(1);

    send.mockImplementation(async () => new Response("", { status: 503 }));
    vi.setSystemTime(Date.now() + 31_000);

    expect(await status()).toEqual({ ai: true, up: false });
    expect(send).toHaveBeenCalledTimes(2);
    // 설정이 없는 계정은 기본 모델로 확인한다.
    expect(models()).toEqual(["study-model", "study-model"]);
  });

  it("고른 모델이 있는 계정은 그 모델로 확인한다", async () => {
    aiMode("auto");
    state.userId = "picked";
    state.settings.set("picked", { allowed: ["auto", "strong"], selected: "strong" });
    const { models } = fakeLiteLLM();

    expect(await status()).toEqual({ ai: true, up: true });
    expect(models()).toEqual(["strong"]);
  });

  it("지금 쓰일 모델이 같은 계정들은 30초 안에 한 번만 확인하고, 다른 모델은 따로 확인한다", async () => {
    aiMode("auto");
    state.settings.set("first", { allowed: ["strong"], selected: null });
    state.settings.set("second", { allowed: ["auto", "strong"], selected: "strong" });
    state.settings.set("third", { allowed: ["auto", "strong"], selected: null });
    const { models } = fakeLiteLLM();

    state.userId = "first";
    expect(await Promise.all([status(), status()])).toEqual([{ ai: true, up: true }, { ai: true, up: true }]);
    state.userId = "second";
    expect(await status()).toEqual({ ai: true, up: true });
    expect(models()).toEqual(["strong"]);

    state.userId = "third";
    expect(await status()).toEqual({ ai: true, up: true });
    expect(models()).toEqual(["strong", "auto"]);
  });

  it("허용 목록이 비어 모델을 정할 수 없는 계정은 확인하지 않고 꺼짐이다", async () => {
    aiMode("auto");
    state.userId = "empty";
    state.settings.set("empty", { allowed: [], selected: null });
    const { send } = fakeLiteLLM();

    expect(await status()).toEqual({ ai: true, up: false });
    expect(send).not.toHaveBeenCalled();
  });
});
