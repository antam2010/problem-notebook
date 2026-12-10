import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { protect } from "./protection";

function request(path: string, init: { method?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(`http://notebook.test${path}`, {
    method: init.method ?? "GET",
    headers: { host: "notebook.test", ...init.headers },
  });
}

const passed = (response: Response) => response.headers.get("x-middleware-next") === "1";
const cookie = "nb_session=anything";

describe("protect", () => {
  it("쿠키 없이 화면을 열면 로그인 화면으로 보낸다", () => {
    const response = protect(request("/", { headers: { "x-forwarded-proto": "https" } }));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://notebook.test/login");
  });

  it("쿠키 없는 API 요청은 401이다", () => {
    expect(protect(request("/api/notes")).status).toBe(401);
  });

  it("로그인 화면과 로그인 요청은 통과시킨다", () => {
    expect(passed(protect(request("/login")))).toBe(true);
    expect(passed(protect(request("/api/session", { method: "POST", headers: { origin: "https://notebook.test" } })))).toBe(true);
  });

  it("세션 쿠키가 있으면 통과시킨다", () => {
    expect(passed(protect(request("/api/notes", { headers: { cookie } })))).toBe(true);
  });

  it("다른 사이트에서 온 쓰기 요청은 쿠키가 있어도 403이다", () => {
    for (const origin of ["https://evil.test", "null"]) {
      expect(protect(request("/api/notes", { method: "POST", headers: { cookie, origin } })).status).toBe(403);
    }
  });

  it("다른 사이트에서 온 관리자 API의 저장과 되돌리기는 403이다", () => {
    for (const method of ["PUT", "DELETE"]) {
      for (const origin of ["https://evil.test", "null"]) {
        expect(protect(request("/api/admin/models", { method, headers: { cookie, origin } })).status).toBe(403);
      }
      expect(passed(protect(request("/api/admin/models", { method, headers: { cookie, origin: "https://notebook.test" } })))).toBe(true);
    }
    expect(protect(request("/api/admin/models")).status).toBe(401);
  });
});
