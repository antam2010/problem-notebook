import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./assistant";

// 모델 확인은 실제 호출이라, 여러 화면이 물어도 30초에 한 번만 나가야 한다.
vi.mock("./auth", () => ({ getNotebookUser: async () => ({ userId: "u" }) }));

const status = async () => (await GET(new Request("http://localhost/api/assistant?status"))).json();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete process.env.LITELLM_BASE_URL;
  delete process.env.LITELLM_MODEL;
});

describe("Node AI 상태", () => {
  it("30초 동안은 모델을 한 번만 부르고, 지나면 다시 확인한다", async () => {
    process.env.LITELLM_BASE_URL = "http://model.test";
    process.env.LITELLM_MODEL = "study-model";
    vi.useFakeTimers({ toFake: ["Date"] });
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", send);

    expect(await status()).toEqual({ ai: true, up: true });
    expect(await status()).toEqual({ ai: true, up: true });
    expect(send).toHaveBeenCalledTimes(1);

    send.mockImplementation(async () => new Response("", { status: 503 }));
    vi.setSystemTime(Date.now() + 31_000);

    expect(await status()).toEqual({ ai: true, up: false });
    expect(send).toHaveBeenCalledTimes(2);
  });
});
