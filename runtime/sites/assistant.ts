import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../app/chatgpt-auth";
import { previewProposal } from "../../app/assistant-model";
import { assistantHandlers } from "../assistant-service";
import { assistantStore, type Statement } from "../assistant-store";

function store() {
  const db = env.DB;
  if (!db) throw new Error("Database binding is unavailable.");
  const bind = ({ sql, args }: Statement) => db.prepare(sql).bind(...args);
  return assistantStore(async (step) => (await bind(step).all()).results,
    async (steps) => { await db.batch(steps.map(bind)); });
}

export const { GET, POST } = assistantHandlers({
  user: getChatGPTUser, store,
  generate: async (draft) => previewProposal(draft.source, draft.messages.at(-1)?.content ?? "", draft.proposal, draft.job?.kind),
  schedule: (task) => task(),
  mode: () => ({ ai: false, vision: false }),
  available: async () => false,
});
