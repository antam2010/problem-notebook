export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function apiRequest<T>(path: "lecture-drafts" | `lecture-drafts?id=${string}` | "assistant" | `assistant?id=${string}` | "assistant?status" | "notes" | "study" | "glossary" | "prompts" | "session" | "admin/models" | `study?lecture=${string}`, method = "GET", data?: object): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    ...(data && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !result) {
    throw new RequestError(result?.error || "일시적으로 연결할 수 없습니다. 다시 시도해 주세요.", response.status);
  }
  return result;
}
