import { describe, expect, it } from "vitest";
import { adminPageId, checklist, defaultOf, isAdminSession, menuPages, orderedModels } from "./admin-models-model";
import { RequestError } from "./api-client";

// 관리 화면의 순수 함수(SPEC-ASSIST-004). 화면 부품 시험 도구 없이 확인한다.
const pages = [{ id: "notes" }, { id: adminPageId }, { id: "prompts" }];
const ids = (admin: boolean) => menuPages(pages, admin).map((page) => page.id);

describe("계정 AI 모델 메뉴", () => {
  it("관리자일 때만 넣고 다른 메뉴는 그대로 둔다", () => {
    expect(ids(true)).toEqual(["notes", adminPageId, "prompts"]);
    expect(ids(false)).toEqual(["notes", "prompts"]);
  });

  it("세션 확인이 admin: true를 돌려줄 때만 관리자로 본다", async () => {
    expect(await isAdminSession(async () => ({ email: "m@example.test", admin: true }))).toBe(true);
    for (const body of [{ email: "u@example.test", admin: false }, { email: "u@example.test" }, { admin: "true" }, null]) {
      expect(await isAdminSession(async () => body), JSON.stringify(body)).toBe(false);
    }
  });

  it.each([
    new RequestError("다시 로그인해 주세요.", 401),
    new RequestError("이 환경에서는 ChatGPT 로그인을 사용해요.", 404),
    new TypeError("Failed to fetch"),
  ])("세션 확인에 실패하면 관리자가 아니다: %s", async (error) => {
    expect(await isAdminSession(async () => { throw error; })).toBe(false);
  });
});

describe("모델 체크 목록", () => {
  it("계정의 이름을 먼저, 남은 후보를 뒤에 두고 후보에 없는 이름을 표시한다", () => {
    expect(checklist(["hidden", "auto"], ["auto", "strong"])).toEqual([
      { name: "hidden", unlisted: true },
      { name: "auto", unlisted: false },
      { name: "strong", unlisted: false },
    ]);
  });

  it("후보를 읽지 못하면 계정의 이름만 보이고 목록에 없다고 표시하지 않는다", () => {
    expect(checklist(["hidden", "auto"], null)).toEqual([
      { name: "hidden", unlisted: false },
      { name: "auto", unlisted: false },
    ]);
  });
});

describe("저장할 모델 순서", () => {
  it("기본 모델을 첫 항목으로 옮기고 나머지 순서는 그대로 둔다", () => {
    expect(orderedModels(["auto", "strong"], "strong")).toEqual(["strong", "auto"]);
    expect(orderedModels(["auto", "strong", "other"], "other")).toEqual(["other", "auto", "strong"]);
  });

  it("기본 모델이 체크에서 빠졌으면 체크한 첫 항목이 기본이다", () => {
    expect(defaultOf(["auto", "strong"], "other")).toBe("auto");
    expect(orderedModels(["auto", "strong"], "")).toEqual(["auto", "strong"]);
  });

  it("체크한 것이 없으면 비어 있다", () => {
    expect(defaultOf([], "auto")).toBe("");
    expect(orderedModels([], "auto")).toEqual([]);
  });
});
