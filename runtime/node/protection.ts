import { NextResponse, type NextRequest } from "next/server";
import { validCredentials } from "./auth";

export function protect(request: NextRequest) {
  if (validCredentials(request.headers.get("authorization"))) return NextResponse.next();

  return new NextResponse("문제노트 로그인", {
    status: 401,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "WWW-Authenticate": 'Basic realm="Problem Notebook", charset="UTF-8"',
      "Cache-Control": "private, no-store",
    },
  });
}

