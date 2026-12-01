import { checkDatabase } from "@notebook-runtime/health";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await checkDatabase();
    return new Response("ok", { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
