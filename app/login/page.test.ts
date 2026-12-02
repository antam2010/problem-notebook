import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// 로그인 화면이 쓰는 라우터는 서버 렌더에서 호출되지 않으므로, 불러오기만 되게 둔다.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => undefined }) }));

import LoginPage from "./page";

// 서버가 내려 주는 HTML은 화면 스크립트가 연결되기 전의 모양이다.
// 이때 제출이 일어나면 브라우저 기본 동작이 쓰이므로, 비밀번호가 주소창으로 나가지 않는지를 고정한다.
const html = renderToString(createElement(LoginPage));

describe("로그인 화면의 서버 HTML", () => {
  it("폼은 POST로만 제출된다(GET이면 이메일과 비밀번호가 주소에 실린다)", () => {
    const form = /<form[^>]*>/.exec(html)?.[0] ?? "";
    expect(form).toMatch(/method="post"/i);
  });

  it("화면 스크립트가 연결되기 전에는 로그인 버튼이 비활성이라 제출되지 않는다", () => {
    const button = /<button[^>]*type="submit"[^>]*>/.exec(html)?.[0] ?? "";
    expect(button).toMatch(/\bdisabled\b/);
  });
});
