import { after } from "next/server";
import { getConnection } from "../../db/postgres";
import { checkModel, generateDraft } from "../assistant-generate";
import { assistantHandlers } from "../assistant-service";
import { assistantStore, type Statement } from "../assistant-store";
import { getNotebookUser } from "./auth";
import { savedPrompts } from "./prompts";

function store() {
  const db = getConnection();
  const placeholders = (query: string) => {
    let index = 0;
    return query.replace(/\?/g, () => "$" + ++index);
  };
  return assistantStore(
    ({ sql, args }) => db.unsafe(placeholders(sql), args),
    async (steps: Statement[]) => {
      await db.begin(async (tx) => {
        for (const { sql, args } of steps) await tx.unsafe(placeholders(sql), args);
      });
    }, true,
  );
}

function config() {
  const url = process.env.LITELLM_BASE_URL?.trim().replace(/\/+$/, "");
  const model = process.env.LITELLM_MODEL?.trim();
  const vision = process.env.LITELLM_VISION_MODEL?.trim();
  return { url, model, vision, key: process.env.LITELLM_API_KEY };
}

// 모델 확인은 실제 호출이라 30초 동안 같은 결과를 돌려준다. 여러 화면이 동시에 물어도 한 번만 부른다.
let health: { checkedAt: number; up: Promise<boolean> } | undefined;
function available() {
  if (!health || Date.now() - health.checkedAt > 30_000) health = { checkedAt: Date.now(), up: checkModel(config()) };
  return health.up;
}

export const { GET, POST } = assistantHandlers({
  user: getNotebookUser, store, schedule: after,
  generate: async (draft, owner) => generateDraft(draft, { ...config(), prompts: await savedPrompts(owner) }),
  mode: () => { const { url, model, vision } = config(); return { ai: !!(url && model), vision: !!(url && model && vision) }; },
  available,
});
