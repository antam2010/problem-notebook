import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

export function validCredentials(authorization: string | null): boolean {
  const password = process.env.NOTEBOOK_PASSWORD;
  if (!password || !authorization) return false;
  const match = /^Basic ([A-Za-z0-9+/]+=*)$/i.exec(authorization);
  if (!match) return false;
  const expected = (process.env.NOTEBOOK_USER || "notebook") + ":" + password;
  const digest = (value: string | Buffer) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(expected), digest(Buffer.from(match[1], "base64")));
}

export async function getNotebookUser() {
  const requestHeaders = await headers();
  return validCredentials(requestHeaders.get("authorization")) ? { userId: "owner" } : null;
}
