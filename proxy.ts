import type { NextRequest } from "next/server";
import { protect } from "@notebook-runtime/protection";

export function proxy(request: NextRequest) {
  return protect(request);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|api/healthz$).*)"] };
