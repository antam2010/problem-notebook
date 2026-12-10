import { afterEach, describe, expect, it, vi } from "vitest";
import { checkModel } from "./assistant-generate";
import { isModelName, modelNames, modelsEndpoint, modelWarnings, parseModelList, resolveModel } from "./assistant-models";

// 계정별 AI 모델 규칙(SPEC-ASSIST-003). DB와 네트워크 없이 확인하며, LiteLLM 대조에는 가짜 fetch(send)를 넣는다.
const names = (count: number) => Array.from({ length: count }, (_, index) => "model-" + index);

describe("모델 이름 규칙", () => {
  it("영문·숫자로 시작하고 . _ - : / @를 쓸 수 있으며 128자까지다", () => {
    for (const name of ["auto", "Strong", "9b", "openai/gpt-4o", "llama3:8b", "team@gpt_4.1-mini", "a".repeat(128)]) {
      expect(isModelName(name), name).toBe(true);
    }
  });

  it("빈 글, 공백, 기호로 시작, 다른 글자, 129자, 글이 아닌 값은 쓸 수 없다", () => {
    const values = ["", " ", "bad name", " auto", "auto\n", "-x", ".x", "_x", "/x", ":x", "@x", "a,b", "a;b", "모델",
      "a".repeat(129), null, undefined, 1, ["auto"]];
    for (const value of values) expect(isModelName(value), JSON.stringify(value)).toBe(false);
  });
});

describe("관리자가 준 목록 정리", () => {
  it("앞뒤 공백을 지우고 빈 항목을 버리며 같은 이름은 처음 것만 순서대로 남긴다", () => {
    expect(parseModelList(" auto , other , auto ,")).toEqual({ models: ["auto", "other"] });
  });

  it("대소문자가 다르면 다른 이름이다", () => {
    expect(parseModelList("Strong,strong")).toEqual({ models: ["Strong", "strong"] });
  });

  it("128자 이름과 20개까지 받고, 개수는 같은 이름을 하나로 친 뒤에 센다", () => {
    const longest = "a".repeat(128);
    const twenty = names(20);

    expect(parseModelList(longest)).toEqual({ models: [longest] });
    expect(parseModelList([...twenty, twenty[0]].join(","))).toEqual({ models: twenty });
  });

  it.each([
    { input: "", expected: ["모델 이름이 없어요"] },
    { input: ",", expected: ["모델 이름이 없어요"] },
    { input: " , , ", expected: ["모델 이름이 없어요"] },
    { input: "bad name", expected: ["쓸 수 없는 모델 이름", "bad name"] },
    { input: "-x", expected: ["쓸 수 없는 모델 이름", "-x"] },
    { input: "auto,bad name", expected: ["쓸 수 없는 모델 이름", "bad name"] },
    { input: names(21).join(","), expected: ["20개"] },
    { input: "a".repeat(129), expected: ["128자"] },
  ])("목록 전체를 거절하고 이유를 알려 준다: $input", ({ input, expected }) => {
    const result = parseModelList(input);

    expect(result).not.toHaveProperty("models");
    for (const text of expected) expect(result).toHaveProperty("error", expect.stringContaining(text));
  });
});

describe("지금 쓰일 모델", () => {
  it("관리자 설정이 없으면 기본 모델 하나를 고를 수 있고 그 모델을 쓴다", () => {
    expect(resolveModel(undefined, "auto")).toEqual({ choices: ["auto"], model: "auto" });
  });

  it("관리자 설정도 기본 모델도 없으면 정할 수 없다", () => {
    expect(resolveModel(undefined, undefined)).toEqual({ choices: [], model: null });
    expect(resolveModel(undefined, "")).toEqual({ choices: [], model: null });
  });

  it("고른 모델이 목록에 있으면 그 모델을 쓴다", () => {
    expect(resolveModel({ allowed: ["auto", "strong"], selected: "strong" }, "auto"))
      .toEqual({ choices: ["auto", "strong"], model: "strong" });
  });

  it.each([null, "gone", "aut", "Auto"])("고른 모델이 %j이면 목록의 첫 항목을 쓴다", (selected) => {
    expect(resolveModel({ allowed: ["auto", "other"], selected }, "auto"))
      .toEqual({ choices: ["auto", "other"], model: "auto" });
  });

  it("관리자 설정이 있으면 그 목록이 전부라 기본 모델을 더하지 않는다", () => {
    expect(resolveModel({ allowed: ["strong"], selected: null }, "auto")).toEqual({ choices: ["strong"], model: "strong" });
  });

  it("저장된 목록에서 규칙에 맞지 않는 항목만 버린 나머지에서 정한다", () => {
    expect(resolveModel({ allowed: ["auto", "bad name"], selected: null }, "base")).toEqual({ choices: ["auto"], model: "auto" });
    expect(resolveModel({ allowed: [null, "bad name", "strong"], selected: "bad name" }, "base"))
      .toEqual({ choices: ["strong"], model: "strong" });
  });

  // 글 모양의 목록에 includes를 쓰면 "aut" 같은 부분 문자열이 통과한다.
  it.each([
    { allowed: [], selected: null },
    { allowed: ["bad name"], selected: "bad name" },
    { allowed: '["auto","strong"]', selected: "aut" },
    { allowed: "{auto,strong}", selected: "auto" },
    { allowed: null, selected: "auto" },
  ])("남는 이름이 없으면 기본 모델이 있어도 정할 수 없다: $allowed", (row) => {
    expect(resolveModel(row, "auto")).toEqual({ choices: [], model: null });
  });
});

describe("LiteLLM 모델 목록 주소", () => {
  it.each(["http://h", "http://h/", "http://h/v1", "http://h/v1/", " http://h/v1 "])("%j → http://h/v1/models", (url) => {
    expect(modelsEndpoint(url)).toBe("http://h/v1/models");
  });

  it("모델을 부르는 주소와 같은 /v1 규칙을 쓴다", async () => {
    for (const url of ["http://h", "http://h/v1", "http://h/llm", "http://h/llm/v1"]) {
      let chat = "";
      await checkModel({ url, model: "m" }, async (input) => {
        chat = String(input);
        return new Response("{}");
      });

      expect(modelsEndpoint(url)).toBe(chat.replace(/\/chat\/completions$/, "/models"));
    }
  });
});

// 정해 둔 응답을 돌려주는 가짜 LiteLLM이다. 받은 주소와 요청 설정을 calls에 남긴다.
function fakeLiteLLM(body: unknown, status = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const send: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { send, calls };
}

const modelList = (...ids: string[]) => ({ object: "list", data: ids.map((id) => ({ id, object: "model" })) });

describe("LiteLLM 대조", () => {
  const server = { url: "http://h", key: "test-key" };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("a: 이름이 모두 목록에 있으면 경고가 없다", async () => {
    const { send, calls } = fakeLiteLLM(modelList("auto", "strong", "other"));

    expect(await modelWarnings(["auto", "strong"], server, send)).toEqual([]);
    expect(calls).toHaveLength(1);
  });

  it("b: 목록에 없는 이름마다 경고가 하나씩 나온다(대소문자 구분)", async () => {
    const { send } = fakeLiteLLM(modelList("auto"));

    expect(await modelWarnings(["auto", "strong"], server, send)).toEqual([expect.stringContaining("strong")]);
    expect(await modelWarnings(["strong", "auto", "Auto"], server, send))
      .toEqual([expect.stringContaining("strong"), expect.stringContaining("Auto")]);
  });

  it.each([
    ["연결 실패", async () => { throw new TypeError("fetch failed"); }],
    ["시간 초과", async () => { throw new DOMException("The operation was aborted due to timeout", "TimeoutError"); }],
    ["실패 상태", fakeLiteLLM(modelList("auto", "strong"), 401).send],
    ["JSON이 아닌 응답", fakeLiteLLM("<html></html>").send],
    ["null 응답", fakeLiteLLM("null").send],
    ["data가 없는 응답", fakeLiteLLM({ models: ["auto"] }).send],
    ["data가 배열이 아닌 응답", fakeLiteLLM({ data: "auto" }).send],
    ["id가 없는 항목이 든 응답", fakeLiteLLM({ data: [{ id: "auto" }, { name: "strong" }] }).send],
  ] satisfies [string, typeof fetch][])("c: %s이면 확인하지 못했다고 한 번 경고하고 키를 담지 않는다", async (_label, send) => {
    const warnings = await modelWarnings(["auto", "strong"], server, send);

    expect(warnings).toEqual([expect.stringContaining("확인하지 못했어요")]);
    expect(warnings.join()).not.toContain("test-key");
  });

  it.each([undefined, "", "  "])("d: 주소가 %j이면 조회하지 않는다", async (url) => {
    const send = vi.fn<typeof fetch>();

    expect(await modelWarnings(["auto"], { url, key: "test-key" }, send)).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it.each(["http://h", "http://h/v1", "http://h/v1/"])("e: %s는 http://h/v1/models를 GET으로 한 번 조회하고 키를 붙인다", async (url) => {
    const { send, calls } = fakeLiteLLM(modelList("auto"));

    await modelWarnings(["auto"], { url, key: "test-key" }, send);

    expect(calls.map((call) => call.url)).toEqual(["http://h/v1/models"]);
    expect(calls[0].init?.method ?? "GET").toBe("GET");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe("Bearer test-key");
  });

  it("e: 키가 없으면 Authorization 머리글을 붙이지 않는다", async () => {
    const { send, calls } = fakeLiteLLM(modelList("auto"));

    await modelWarnings(["auto"], { url: "http://h" }, send);

    expect(new Headers(calls[0].init?.headers).has("Authorization")).toBe(false);
  });

  it("조회 제한 시간은 상태 확인의 10초를 넘지 않는다", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout");
    const { send, calls } = fakeLiteLLM(modelList("auto"));

    await modelWarnings(["auto"], server, send);

    expect(limit).toHaveBeenCalledTimes(1);
    expect(limit.mock.calls[0][0]).toBeLessThanOrEqual(10_000);
    expect(calls[0].init?.signal).toBe(limit.mock.results[0].value);
  });
});

describe("LiteLLM 모델 이름 목록", () => {
  const server = { url: "http://h/v1/", key: "test-key" };

  it("이름을 중복 없이 순서대로 돌려주고 키는 머리글로만 보낸다", async () => {
    const { send, calls } = fakeLiteLLM(modelList("auto", "strong", "auto"));

    expect(await modelNames(server, send)).toEqual(["auto", "strong"]);
    expect(calls.map((call) => call.url)).toEqual(["http://h/v1/models"]);
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe("Bearer test-key");
  });

  it("저장할 수 없는 이름은 후보에서 뺀다", async () => {
    const { send } = fakeLiteLLM(modelList("auto", "*", "openai/*", "openai/gpt-4o"));

    expect(await modelNames(server, send)).toEqual(["auto", "openai/gpt-4o"]);
  });

  it("키가 없으면 Authorization 머리글을 붙이지 않는다", async () => {
    const { send, calls } = fakeLiteLLM(modelList("auto"));

    await modelNames({ url: "http://h" }, send);

    expect(new Headers(calls[0].init?.headers).has("Authorization")).toBe(false);
  });

  it.each([undefined, "", "  "])("주소가 %j이면 부르지 않고 null이다", async (url) => {
    const { send, calls } = fakeLiteLLM(modelList("auto"));

    expect(await modelNames({ url, key: "test-key" }, send)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it.each([
    { name: "HTTP 500", body: "error", status: 500 },
    { name: "JSON이 아닌 응답", body: "<html>", status: 200 },
    { name: "data가 없는 응답", body: { models: [] }, status: 200 },
    { name: "id가 글이 아닌 항목", body: { data: [{ id: 1 }] }, status: 200 },
  ])("$name: null이다", async ({ body, status }) => {
    expect(await modelNames(server, fakeLiteLLM(body, status).send)).toBeNull();
  });

  it("10초 제한 신호를 넘기고, 시간 초과와 연결 실패는 null이다", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout");
    const signals: unknown[] = [];

    for (const error of [new DOMException("timed out", "TimeoutError"), new TypeError("fetch failed")]) {
      expect(await modelNames(server, async (_input, init) => {
        signals.push(init?.signal);
        throw error;
      })).toBeNull();
    }

    expect(limit.mock.calls).toEqual([[10_000], [10_000]]);
    expect(signals).toEqual(limit.mock.results.map((result) => result.value));
    limit.mockRestore();
  });
});
