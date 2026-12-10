// 관리자 API(SPEC-ASSIST-004). 계정마다 허용 모델 목록을 보고, 바꾸고, 지운다. 표와 규칙은 관리자 스크립트(scripts/set-user-models.mjs)와 같다.
// 처리기마다 맨 앞에서 관리자인지 확인한다. 화면에서 메뉴를 숨기는 것은 편의일 뿐이다.
// 다른 사이트에서 온 쓰기는 protection.ts가, JSON이 아닌 본문은 readBody가 거절한다.
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../db/postgres";
import { assistantModels, users } from "../../db/postgres/schema";
import { isModelName, maxModels, modelNames, modelWarnings, resolveModel } from "../assistant-models";
import { readBody, respond, unauthorized } from "../http";
import { getAdminUser } from "./auth";

const target = z.object({ userId: z.string().min(1).max(200) });
const change = target.extend({ models: z.array(z.string()) });
const rejected = (error: string) => respond({ error }, 400);
const invalid = () => rejected("계정과 모델 이름을 확인해 주세요.");
const missing = () => respond({ error: "계정을 찾을 수 없어요." }, 404);

// 거절할 응답. null이면 관리자다.
async function refusal() {
  const user = await getAdminUser();
  if (!user) return unauthorized();
  return user.admin ? null : respond({ error: "관리자만 쓸 수 있어요." }, 403);
}

const litellm = () => ({ url: process.env.LITELLM_BASE_URL, key: process.env.LITELLM_API_KEY });

// 계정과 그 설정. userId를 주면 그 계정만 읽는다. 비밀번호 해시 등 다른 칸은 읽지 않는다.
// 지금 쓰일 모델의 판단은 runtime/node/prompts.ts의 modelChoices와 같다. AI 모드가 아니면 null이다.
async function readAccounts(userId?: string) {
  // runtime/node/prompts.ts의 modelSetting과 같은 SQL이다. 손으로 쓴 SQL의 NULL 원소는 지우고, 다차원 배열은 null로 읽는다.
  const allowed = sql<string[] | null>`case when coalesce(array_ndims(${assistantModels.allowed}), 1) = 1 then array_remove(${assistantModels.allowed}, null) end`;
  const rows = await getDb()
    .select({ id: users.id, email: users.email, owner: assistantModels.owner, allowed, selected: assistantModels.selected })
    .from(users).leftJoin(assistantModels, eq(assistantModels.owner, users.id))
    .where(userId === undefined ? undefined : eq(users.id, userId))
    .orderBy(users.email);
  const url = process.env.LITELLM_BASE_URL?.trim().replace(/\/+$/, "");
  const fallback = process.env.LITELLM_MODEL?.trim();
  return rows.map((row) => {
    const configured = row.owner !== null;
    const { choices, model } = resolveModel(configured ? { allowed: row.allowed, selected: row.selected } : undefined, fallback);
    return {
      id: row.id, email: row.email, configured, allowed: configured ? choices : [], selected: row.selected,
      model: url && fallback ? model : null,
    };
  });
}

export async function GET() {
  const refused = await refusal();
  if (refused) return refused;
  const [accounts, candidates] = await Promise.all([readAccounts(), modelNames(litellm())]);
  return respond({ accounts, candidates });
}

export async function PUT(request: Request) {
  const refused = await refusal();
  if (refused) return refused;
  const input = change.safeParse(await readBody(request, 10_000));
  if (!input.success) return invalid();
  const { userId } = input.data;
  // 항목마다 따로 검사한다. 글로 이어 붙여 나누면 ["auto,strong"]이 두 이름이 된다.
  const models = [...new Set(input.data.models.map((name) => name.trim()).filter(Boolean))];
  if (!models.length) return rejected("모델을 하나 이상 골라 주세요.");
  const wrong = models.filter((name) => !isModelName(name));
  if (wrong.length) return rejected(`쓸 수 없는 모델 이름이에요: ${wrong.join(", ")}`);
  if (models.length > maxModels) return rejected(`모델은 계정마다 ${maxModels}개까지 정할 수 있어요.`);
  if (!(await readAccounts(userId)).length) return missing();

  // @MX:WARN: [AUTO] 계정의 허용 목록을 통째로 바꾸고, 새 목록에 없는 고른 모델을 지운다.
  // @MX:REASON: 관리자 스크립트의 지정 명령(assign)과 같은 규칙이어야 한다. 목록과 고른 모델을 한 문장에서 바꿔야 그 사이에 사용자가 목록 밖의 이름을 남기지 못한다.
  // @MX:SPEC: SPEC-ASSIST-004
  await getDb().insert(assistantModels).values({ owner: userId, allowed: models }).onConflictDoUpdate({
    target: assistantModels.owner,
    set: {
      allowed: sql`excluded.allowed`,
      selected: sql`case when ${assistantModels.selected} = any(excluded.allowed) then ${assistantModels.selected} end`,
    },
  });
  // 경고는 저장을 막지 않는다(D32). 목록에서 숨긴 모델도 부를 수 있다.
  const warnings = await modelWarnings(models, litellm());
  const [account] = await readAccounts(userId);
  return respond({ account, warnings });
}

export async function DELETE(request: Request) {
  const refused = await refusal();
  if (refused) return refused;
  const input = target.safeParse(await readBody(request, 2000));
  if (!input.success) return invalid();
  const { userId } = input.data;
  await getDb().delete(assistantModels).where(eq(assistantModels.owner, userId));
  const [account] = await readAccounts(userId);
  return account ? respond({ account }) : missing();
}
