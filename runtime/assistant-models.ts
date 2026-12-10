// 계정별 AI 모델 규칙. 모델 이름 규칙, 관리자가 준 목록 정리, 지금 쓰일 모델 정하기, LiteLLM 모델 목록 대조를 둔다.
// @MX:NOTE: [AUTO] 관리자 스크립트(scripts/set-user-models.mjs)가 Node의 타입 지우기로 바로 가져온다. 아무것도 가져오지 않고 지울 수 있는 타입 문법만 쓴다. 운영 이미지에는 Dockerfile COPY가 필요하다.
// @MX:SPEC: SPEC-ASSIST-003

// 영문·숫자로 시작하고 영문·숫자와 . _ - : / @만 써서 128자까지다. 대소문자를 구분한다.
// : / @는 openai/gpt-4o, llama3:8b 같은 이름 때문에 허용한다.
const namePattern = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;
export const maxModels = 20;

export function isModelName(value: unknown): value is string {
  return typeof value === "string" && namePattern.test(value);
}

// 관리자가 준 "모델,모델,…" 글을 허용 목록으로 만든다. 이름마다 앞뒤 공백을 지우고, 빈 항목은 버리고, 같은 이름은 처음 것만 남긴다.
// 규칙을 어긴 이름이 하나라도 있으면 목록 전체를 거절하고, 스크립트가 그대로 보일 이유를 돌려준다.
export function parseModelList(text: string): { models: string[] } | { error: string } {
  const models = [...new Set(text.split(",").map((name) => name.trim()).filter(Boolean))];
  if (!models.length) return { error: "모델 이름이 없어요. 쉼표로 구분해 하나 이상 적어 주세요." };
  const invalid = models.filter((name) => !isModelName(name));
  if (invalid.length) {
    return { error: `쓸 수 없는 모델 이름이에요: ${invalid.join(", ")}\n영문·숫자로 시작하고 영문·숫자와 . _ - : / @만 써서 128자 이하로 적어 주세요.` };
  }
  if (models.length > maxModels) return { error: `모델은 계정마다 ${maxModels}개까지 정할 수 있어요. 받은 이름은 ${models.length}개예요.` };
  return { models };
}

// DB에서 읽은 관리자 설정. 읽은 값은 모양을 믿지 않는다.
export type ModelSetting = { allowed: unknown; selected: unknown };

// @MX:ANCHOR: [AUTO] 지금 쓰일 모델을 정하는 유일한 곳이다. 설정 읽기, 생성, 상태 확인, 관리자 스크립트의 지정·보기 명령이 함께 쓴다.
// @MX:REASON: 부르는 곳이 다섯이다(설정 읽기, 생성, 상태 확인, 스크립트의 지정 명령과 보기 명령). 갈라지면 화면에 보이는 모델, 상태를 확인한 모델, 실제로 부르는 모델, 관리자에게 알리는 모델이 달라지고 허용 목록 밖의 모델이 불릴 수 있다.
// @MX:SPEC: SPEC-ASSIST-003
// 설정(row)이 없는 계정은 기본 모델(fallback, LITELLM_MODEL) 하나를 쓴다. 설정이 있으면 그 목록이 전부라 기본 모델을 더하지 않는다.
// 목록에서는 이름 규칙에 맞지 않는 항목만 버린다. 배열이 아닌 값은 빈 목록이다(글에 includes를 쓰면 부분 문자열이 통과한다).
// 고른 모델이 목록에 있으면 그 모델, 아니면 첫 항목이다. 남는 이름이 없으면 model은 null(정할 수 없음)이다.
export function resolveModel(row: ModelSetting | undefined, fallback: string | undefined): { choices: string[]; model: string | null } {
  if (!row) return fallback ? { choices: [fallback], model: fallback } : { choices: [], model: null };
  const choices = Array.isArray(row.allowed) ? row.allowed.filter(isModelName) : [];
  return { choices, model: choices.find((name) => name === row.selected) ?? choices[0] ?? null };
}

// @MX:NOTE: [AUTO] /v1 규칙은 chatEndpoint(runtime/assistant-generate.ts)와 같아야 한다. 주소 끝의 /는 앱 설정(runtime/node/assistant.ts config())처럼 지운다.
// @MX:SPEC: SPEC-ASSIST-003
export function modelsEndpoint(url: string) {
  const base = url.trim().replace(/\/+$/, "");
  return base.endsWith("/v1") ? base + "/models" : base + "/v1/models";
}

// LiteLLM이 돌려주는 {"data":[{"id":"…"}]}에서 이름을 모은다. 모양이 다르면 던진다.
function listedNames(body: unknown) {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data) || !data.every((item) => typeof item?.id === "string")) throw new Error("unexpected model list");
  return new Set<unknown>(data.map((item) => item.id));
}

// 허용 목록을 저장하기 전에 LiteLLM 모델 목록과 대조해 경고 문구를 돌려준다. 경고는 저장을 막지 않는다.
// 목록에서만 숨긴 모델(model_info.discoverable: false)은 부를 수 있기 때문이다. 경고에는 주소와 키를 넣지 않는다.
// send는 시험에서 가짜 fetch를 넣을 때만 바꾼다.
export async function modelWarnings(models: string[], { url, key }: { url?: string; key?: string }, send: typeof fetch = fetch) {
  if (!url?.trim()) return [];
  try {
    const response = await send(modelsEndpoint(url), {
      cache: "no-store", signal: AbortSignal.timeout(10_000), headers: key ? { Authorization: "Bearer " + key } : {},
    });
    if (!response.ok) throw new Error("model list request failed");
    const known = listedNames(await response.json());
    return models.filter((name) => !known.has(name))
      .map((name) => `LiteLLM 모델 목록에 ${name} 이름이 없어요. 오타인지 확인해 주세요(목록에서 숨긴 모델은 그대로 부를 수 있어요).`);
  } catch {
    return ["LiteLLM 모델 목록을 확인하지 못했어요. 모델 이름이 맞는지 나중에 확인해 주세요."];
  }
}

// 관리 화면의 모델 후보인 LiteLLM 모델 이름. 읽지 못하면(주소 없음, 연결 실패, 10초 초과, 오류 응답, 다른 모양) null이다.
// 이유는 돌려주지 않는다. LiteLLM의 오류 문구에는 주소가 담길 수 있다.
export async function modelNames({ url, key }: { url?: string; key?: string }, send: typeof fetch = fetch): Promise<string[] | null> {
  if (!url?.trim()) return null;
  try {
    const response = await send(modelsEndpoint(url), {
      cache: "no-store", signal: AbortSignal.timeout(10_000), headers: key ? { Authorization: "Bearer " + key } : {},
    });
    if (!response.ok) return null;
    // 이름 규칙에 맞지 않는 항목(openai/* 같은 묶음)은 저장할 수 없으므로 후보에서 뺀다.
    return [...listedNames(await response.json())].filter(isModelName);
  } catch {
    return null;
  }
}
