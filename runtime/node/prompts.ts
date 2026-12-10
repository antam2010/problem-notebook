// 계정별 AI 지시문과 고른 모델. 지시문은 기본값에서 바꾼 것만 저장하고, 모델은 관리자가 정한 허용 목록 안의 것만 저장한다.
// 보기·저장·되돌리기 모두 로그인한 계정 것만 다룬다.
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { moduleIds, modules, promptLimit, type PromptOverrides } from "../../app/assistant-modules";
import { getDb } from "../../db/postgres";
import { assistantModels, assistantPrompts } from "../../db/postgres/schema";
import { isModelName, resolveModel } from "../assistant-models";
import { readBody, respond, unauthorized } from "../http";
import { getNotebookUser } from "./auth";

const target = z.object({ moduleId: z.enum(moduleIds) });
const change = target.extend({ prompt: z.string().trim().min(1).max(promptLimit) });
const invalid = () => respond({ error: `지시문을 1~${promptLimit}자로 입력해 주세요.` }, 400);
// 화면은 이 문구를 "AI 모델" 아래에 그대로 보이므로 지시문 안내(invalid)를 쓰지 않는다.
const unpickable = () => respond({ error: "고를 수 없는 모델이에요." }, 400);

export async function savedPrompts(owner: string): Promise<PromptOverrides> {
  const rows = await getDb().select({ moduleId: assistantPrompts.moduleId, prompt: assistantPrompts.prompt })
    .from(assistantPrompts).where(eq(assistantPrompts.owner, owner));
  return Object.fromEntries(rows.map(({ moduleId, prompt }) => [moduleId, prompt]));
}

// 계정의 관리자 설정 행. undefined면 설정이 없는 계정이다.
export async function modelSetting(owner: string) {
  // 손으로 쓴 SQL로 들어간 SQL NULL 원소는 드라이버가 글 "NULL"로 읽어 모델 이름이 되므로 SQL에서 지우고 읽는다.
  // array_remove는 다차원 배열에서 오류를 내므로 1차원(빈 배열은 array_ndims가 null)만 지우고, 다차원은 null로 읽어 쓸 모델이 없게 한다.
  const allowed = sql<string[] | null>`case when coalesce(array_ndims(${assistantModels.allowed}), 1) = 1 then array_remove(${assistantModels.allowed}, null) end`;
  const [row] = await getDb().select({ allowed, selected: assistantModels.selected })
    .from(assistantModels).where(eq(assistantModels.owner, owner));
  return row;
}

// 설정 응답의 models. choices는 고를 수 있는 모델, selected는 지금 쓰일 모델이다. 정할 수 없으면 빈 목록과 null이다.
// AI 모드(LITELLM_BASE_URL과 LITELLM_MODEL이 모두 있음)가 아니면 설정을 읽지 않는다.
// 판단 기준은 runtime/node/assistant.ts의 config()·mode()와 같아야 한다. 그 파일이 이 파일을 가져오므로 거꾸로 가져오지 않는다.
async function modelChoices(owner: string) {
  const url = process.env.LITELLM_BASE_URL?.trim().replace(/\/+$/, "");
  const fallback = process.env.LITELLM_MODEL?.trim();
  if (!url || !fallback) return { choices: [], selected: null };
  const { choices, model } = resolveModel(await modelSetting(owner), fallback);
  return { choices, selected: model };
}

const listed = async (owner: string) => respond({ prompts: await savedPrompts(owner) });
const settings = async (owner: string) => respond({ prompts: await savedPrompts(owner), models: await modelChoices(owner) });
const remove = (owner: string, moduleId: string) => getDb().delete(assistantPrompts)
  .where(and(eq(assistantPrompts.owner, owner), eq(assistantPrompts.moduleId, moduleId)));
const asksModel = (body: unknown): body is { model: unknown } => typeof body === "object" && body !== null && "model" in body;

// @MX:ANCHOR: [AUTO] 사용자가 모델을 고르는 공개 API 경계다. 이 계정의 행이고 이름이 허용 목록에 있을 때만 바꾼다는 조건을 갱신 문장 하나에 건다.
// @MX:REASON: 검사와 쓰기를 나누면 그 사이에 관리자가 줄인 목록 밖의 이름이 고른 모델로 남는다. 작업마다 다시 정하는 것(runtime/node/assistant.ts)이 두 번째 방어선이다.
// @MX:SPEC: SPEC-ASSIST-003
async function chooseModel(owner: string, model: unknown) {
  if (!isModelName(model)) return unpickable();
  const changed = await getDb().update(assistantModels).set({ selected: model })
    .where(and(eq(assistantModels.owner, owner), sql`${model} = any(${assistantModels.allowed})`))
    .returning({ owner: assistantModels.owner });
  return changed.length ? settings(owner) : unpickable();
}

export async function GET() {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  return settings(user.userId);
}

export async function PATCH(request: Request) {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const body = await readBody(request, 30000);
  const owner = user.userId;
  const input = change.safeParse(body);
  // 지시문 저장 모양이 아니고 model 칸이 있으면 모델 고르기다.
  if (!input.success) return asksModel(body) ? chooseModel(owner, body.model) : invalid();
  const { moduleId, prompt } = input.data;
  // 기본값과 같은 글은 남기지 않는다. 그래야 나중에 기본값이 바뀌면 따라간다.
  if (prompt === modules[moduleId].prompt) await remove(owner, moduleId);
  else await getDb().insert(assistantPrompts).values({ owner, moduleId, prompt })
    .onConflictDoUpdate({ target: [assistantPrompts.owner, assistantPrompts.moduleId], set: { prompt } });
  return settings(owner);
}

export async function DELETE(request: Request) {
  const user = await getNotebookUser();
  if (!user) return unauthorized();
  const input = target.safeParse(await readBody(request, 2000));
  if (!input.success) return invalid();
  await remove(user.userId, input.data.moduleId);
  return listed(user.userId);
}
