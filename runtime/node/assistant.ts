import { after } from "next/server";
import type { Draft } from "../../app/assistant-model";
import { getConnection } from "../../db/postgres";
import { checkModel, generateDraft } from "../assistant-generate";
import { resolveModel } from "../assistant-models";
import { assistantHandlers } from "../assistant-service";
import { assistantStore, type Statement } from "../assistant-store";
import { getNotebookUser } from "./auth";
import { modelSetting, savedPrompts } from "./prompts";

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

// 모델 확인은 실제 호출이라 모델 이름마다 30초 동안 같은 결과를 돌려준다. 여러 화면과 계정이 동시에 물어도 이름마다 한 번만 부른다.
const health = new Map<string, { checkedAt: number; up: Promise<boolean> }>();

// @MX:NOTE: [AUTO] 로그인한 계정이 다음 작업에 쓸 텍스트 모델로 확인하고, 정할 수 없으면 부르지 않고 꺼짐이다. 이름마다 30초 캐시이며 캐시는 실제로 쓰인 이름 수만큼만 커진다.
// @MX:SPEC: SPEC-ASSIST-003
async function available(owner: string) {
  const settings = config();
  const { model } = resolveModel(await modelSetting(owner), settings.model);
  if (!model) return false;
  let check = health.get(model);
  if (!check || Date.now() - check.checkedAt > 30_000) {
    check = { checkedAt: Date.now(), up: checkModel({ ...settings, model }) };
    health.set(model, check);
  }
  return check.up;
}

// @MX:NOTE: [AUTO] 다시 시도를 포함해 작업마다 DB 값으로 텍스트 모델을 다시 정한다. 브라우저가 보낸 이름은 쓰지 않고, 사진 모델이 설정된 사진 작업은 계정 설정과 관계없이 사진 모델이다.
// 텍스트 모델을 정할 수 없으면 작업을 실패시킨다. 빈 model을 넘기면 generateDraft가 기본 정리 모드 결과를 만든다.
// @MX:SPEC: SPEC-ASSIST-003
async function generate(draft: Draft, owner: string) {
  const settings = config();
  const prompts = await savedPrompts(owner);
  // 기본 정리 모드에서는 모델 설정을 읽지 않는다.
  if (!settings.url || !settings.model) return generateDraft(draft, { ...settings, prompts });
  // 사진 작업은 텍스트 모델 자리에도 사진 모델을 넣어 다른 모델이 불릴 길을 남기지 않는다.
  const model = draft.image && settings.vision ? settings.vision : resolveModel(await modelSetting(owner), settings.model).model;
  if (!model) {
    const error = new Error("No usable model for this account");
    error.name = "NoUsableModelError";
    throw error;
  }
  return generateDraft(draft, { ...settings, model, prompts });
}

export const { GET, POST } = assistantHandlers({
  user: getNotebookUser, store, schedule: after, generate,
  mode: () => { const { url, model, vision } = config(); return { ai: !!(url && model), vision: !!(url && model && vision) }; },
  available,
});
