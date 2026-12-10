import { describe, expect, it } from "vitest";
import { isAdminEmail } from "./admin-emails";

// 관리자 판정(SPEC-ASSIST-004 REQ-001·002). 환경 변수를 읽지 않고 값을 인자로 받아 확인한다.
describe("관리자 판정", () => {
  const setting = " Admin@Example.com , second@example.com ,,";

  it("쉼표로 나눈 이메일을 앞뒤 공백과 대소문자 없이 맞춘다", () => {
    for (const email of ["admin@example.com", "ADMIN@EXAMPLE.COM", "second@example.com"]) {
      expect(isAdminEmail(email, setting), email).toBe(true);
    }
  });

  it("적히지 않은 이메일과 이메일의 일부는 관리자가 아니다", () => {
    for (const email of ["other@example.com", "example.com", "admin", "admin@example.com,second@example.com", ""]) {
      expect(isAdminEmail(email, setting), email).toBe(false);
    }
  });

  it.each([undefined, "", " , ,", "   "])("설정이 %j이면 어떤 이메일도 관리자가 아니다", (value) => {
    for (const email of ["admin@example.com", "", " ", "undefined"]) {
      expect(isAdminEmail(email, value), JSON.stringify(email)).toBe(false);
    }
  });
});
