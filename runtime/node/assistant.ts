import { after } from "next/server";
import { getConnection } from "../../db/postgres";
import { generateDraft } from "../assistant-generate";
import { assistantHandlers } from "../assistant-service";
import { assistantStore, type Statement } from "../assistant-store";
import { getNotebookUser } from "./auth";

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

export const { GET, POST } = assistantHandlers({
  user: getNotebookUser, store, generate: (draft) => generateDraft(draft, config()), schedule: after,
  mode: () => { const { url, model, vision } = config(); return { ai: !!(url && model), vision: !!(url && model && vision) }; },
});
