import { NextResponse, type NextRequest } from "next/server";
import { respond, unauthorized } from "../http";
import { sessionCookie } from "./cookie";

// 로그인 화면과 로그인 요청은 쿠키 없이 연다.
const open = new Set(["/login", "/api/session"]);

// 브라우저는 다른 사이트에서 보낸 쓰기 요청에도 Origin을 붙인다. 우리 주소가 아니면 거절한다(CSRF 방지).
function foreignOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

// 여기서는 쿠키가 있는지만 본다. 세션이 유효한지는 각 API가 DB에서 확인한다(getNotebookUser).
export function protect(request: NextRequest) {
  if (foreignOrigin(request)) return respond({ error: "허용되지 않은 요청이에요." }, 403);
  const { pathname } = request.nextUrl;
  if (open.has(pathname) || request.cookies.has(sessionCookie)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return unauthorized();

  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(new URL("/login", `${protocol}://${request.headers.get("host") ?? request.nextUrl.host}`));
}
