export function respond(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function readBody(request: Request, maxLength: number): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return null;
  try {
    const text = await request.text();
    return text.length <= maxLength ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export const unauthorized = () => respond({ error: "다시 로그인한 뒤 이용해 주세요." }, 401);
export const conflict = () => respond({ error: "다른 화면에서 기록이 변경됐어요. 최신 내용을 확인해 주세요." }, 409);
