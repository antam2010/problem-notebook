import { describe, expect, it, vi } from "vitest";
import { emptyDraft, type Draft, type RequestKind } from "../../app/assistant-model";
import { generateDraft } from "../assistant-generate";

// Cloudflare 전용 모듈과 로그인은 가짜로 바꾸고, 서비스에는 넘긴 옵션만 가로채 규칙 모드 generate가 요청 종류를 따르는지 확인한다.
vi.mock("cloudflare:workers", () => ({ env: {} }));
vi.mock("../../app/chatgpt-auth", () => ({ getChatGPTUser: async () => null }));
vi.mock("../assistant-service", () => ({ assistantHandlers: vi.fn(() => ({ GET: () => {}, POST: () => {} })) }));

// 모듈은 처음 불러올 때 한 번만 assistantHandlers를 부른다. 시험마다 mock 기록이 지워져도 옵션은 처음 값을 그대로 쓴다.
let loaded: ReturnType<typeof load> | undefined;
async function load() {
  await import("./assistant");
  const { assistantHandlers } = await import("../assistant-service");
  return vi.mocked(assistantHandlers).mock.calls[0][0];
}
const options = () => (loaded ??= load());

const id = "11111111-1111-4111-8111-111111111111";
const source = "세포 이야기\n광합성: 양분 만들기\n1. 수도는? / 서울";

function jobDraft(kind: RequestKind | undefined, content: string): Draft {
  return {
    ...emptyDraft(id), source, messages: [{ role: "user", content }],
    job: { token: "t", state: "running", lease: 1, ...(kind ? { kind } : {}) },
  };
}

describe("Sites 규칙 모드 generate", () => {
  it("AI 모드가 아니고 사진 읽기도 되지 않는다", async () => {
    const { mode } = await options();

    expect(mode()).toEqual({ ai: false, vision: false });
  });

  it("정리하기: 요청 문구 없이 원문의 강의·용어·문제를 기본 규칙으로 정리한다", async () => {
    const { generate } = await options();

    const result = await generate(jobDraft("organize", "정리하기"), "owner");

    expect(result.reply).toBe("붙여넣은 원문을 기본 규칙으로 정리했어요. 항목을 펼쳐 확인하고 고쳐 주세요.");
    expect(result.proposal.lecture?.title).toBe("세포 이야기");
    expect(result.proposal.terms.map((term) => term.word)).toEqual(["광합성"]);
    expect(result.proposal.problems.map((problem) => problem.problem)).toEqual(["수도는?"]);
  });

  it.each(["terms", "answers", "lecture"] as const)("%s: 규칙 모드에서는 다시 요청을 쓸 수 없다고 알리고 초안은 그대로 둔다", async (kind) => {
    const { generate } = await options();
    const draft = jobDraft(kind, "다시");

    const result = await generate(draft, "owner");

    expect(result.reply).toBe("기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.");
    expect(result.proposal).toBe(draft.proposal);
  });

  it.each([undefined, "custom"] as const)("요청 종류가 %s이면 요청 문구로 만드는 지금 방식 그대로다", async (kind) => {
    const { generate } = await options();

    const result = await generate(jobDraft(kind, "용어 정리"), "owner");

    expect(result.reply).toBe("붙여넣은 원문에서 용어 초안을 만들었어요. 초안에서 용어와 뜻을 확인해 주세요.");
    expect(result.proposal.terms).toEqual([{ word: "광합성", definition: "양분 만들기", aiDefinition: false, selected: true }]);
  });
});

// REQ-ASSIST-031: 모델 설정이 없는 Node 쪽 generateDraft와 Sites 쪽 generate는 같은 초안에서 같은 결과를 낸다.
describe("규칙 모드: Sites와 Node의 결과가 같다", () => {
  it.each([
    ["organize", "정리하기"], ["terms", "용어만 다시"], ["answers", "문제 답 채우기"], ["lecture", "강의 노트만 다시"],
    ["custom", "용어 정리"], ["custom", "강의로 정리해줘"], [undefined, "문제 정리"],
  ] as const)("요청 종류 %s, 대화 %s", async (kind, content) => {
    const { generate } = await options();
    const draft = jobDraft(kind, content);

    expect(await generate(draft, "owner")).toEqual(await generateDraft(draft, {}));
  });

  it("원문이 비어 있어도 같다", async () => {
    const { generate } = await options();
    const draft = { ...jobDraft("organize", "정리하기"), source: "" };

    expect(await generate(draft, "owner")).toEqual(await generateDraft(draft, {}));
  });
});
