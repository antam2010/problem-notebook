// 계정별 AI 지시문. 기본값에서 바꾼 것만 저장하고, 보기·저장·되돌리기 모두 로그인한 계정 것만 다룬다.
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { moduleIds, modules, promptLimit, type PromptOverrides } from "../../app/assistant-modules";
import { getDb } from "../../db/postgres";
import { assistantPrompts } from "../../db/postgres/schema";
import { readBody, respond, unauthorized } from "../http";
import { getNotebookUser } from "./auth";

const target = z.object({ moduleId: z.enum(moduleIds) });
const change = target.extend({ prompt: z.string().trim().min(1).max(promptLimit) });
const invalid = () => respond({ error: `지시문을 1~${promptLimit}자로 입력해 주세요.` }, 400);

export async function savedPrompts(owner: string): Promise<PromptOverrides> {
  const rows = await getDb().select({ moduleId: assistantPrompts.moduleId, prompt: assistantPrompts.prompt })
    .from(assistantPrompts).where(eq(assistantPrompts.owner, owner));
  return Object.fromEntries(rows.map(({ moduleId, prompt }) => [moduleId, prompt]));
}

const listed = async (owner: string) => respond({ prompts: await savedPrompts(owner) });
const remove = (owner: string, moduleId: string) => getDb().delete(assistantPrompts)
  .where(and(eq(assistantPrompts.owner, owner), eq(assistantPrompts.moduleId, moduleId)));

export async function GET() {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  return listed(user.userId);
}

export async function PATCH(request: Request) {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const input = change.safeParse(await readBody(request, 30000));
  if (!input.success) return invalid();
  const { moduleId, prompt } = input.data;
  const owner = user.userId;
  // 기본값과 같은 글은 남기지 않는다. 그래야 나중에 기본값이 바뀌면 따라간다.
  if (prompt === modules[moduleId].prompt) await remove(owner, moduleId);
  else await getDb().insert(assistantPrompts).values({ owner, moduleId, prompt })
    .onConflictDoUpdate({ target: [assistantPrompts.owner, assistantPrompts.moduleId], set: { prompt } });
  return listed(owner);
}

export async function DELETE(request: Request) {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const input = target.safeParse(await readBody(request, 2000));
  if (!input.success) return invalid();
  await remove(user.userId, input.data.moduleId);
  return listed(user.userId);
}
