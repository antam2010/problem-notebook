import { describe, expect, it, vi } from "vitest";
import { assistantHandlers } from "./assistant-service";

// AI 상태 확인 경로는 로그인이 필요하고 저장소를 건드리지 않는다.
function handlers(user: { userId: string } | null, ai: boolean, up: boolean) {
  const available = vi.fn(async () => up);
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
    const { status } = handlers({ userId: "u" }, true, up);

    expect(await (await status()).json()).toEqual({ ai: true, up });
  });

  it("AI 설정이 없으면 모델을 확인하지 않는다", async () => {
    const { available, status } = handlers({ userId: "u" }, false, true);

    expect(await (await status()).json()).toEqual({ ai: false, up: false });
    expect(available).not.toHaveBeenCalled();
  });
});
