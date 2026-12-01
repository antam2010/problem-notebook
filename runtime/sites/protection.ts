import { NextResponse } from "next/server";

export function protect(_request: Request) {
  return NextResponse.next();
}
