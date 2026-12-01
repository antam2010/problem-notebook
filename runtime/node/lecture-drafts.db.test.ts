import { afterAll, expect, it, vi } from "vitest";
import { closeDatabase, hasDatabase, newOwner } from "../../test/db";
import { handlers } from "./lecture-drafts";

const auth = vi.hoisted(() => ({ userId: "" }));
vi.mock("./auth", () => ({ getNotebookUser: async () => auth }));
afterAll(closeDatabase);

it.skipIf(!hasDatabase)("기기 간 같은 초안 복원, 동시 수정 충돌, 변경 이력 보관 및 계정 분리", async () => {
  const id = crypto.randomUUID();
  const url = "http://localhost/api/lecture-drafts?id=" + id;
  auth.userId = newOwner("lecture");
  let clock = Date.now();
  const now = vi.spyOn(Date, "now").mockImplementation(() => clock);
  const put = (version: number) => handlers.PUT(new Request(url, { method: "PUT",
    headers: { "content-type": "application/json" }, body: JSON.stringify({
      id, version, revision: null, draft: { title: String(version), description: "", blocks: [] },
    }) }));
  const read = async () => (await handlers.GET(new Request(url))).json() as Promise<{draft: {title: string} | null; versions: {draft: {title: string}}[]}>;
  try {
    expect((await put(0)).status).toBe(200);
    expect((await put(1)).status).toBe(200);
    expect((await read()).versions).toHaveLength(1);
    expect((await put(0)).status).toBe(409);
    for (let version = 2; version <= 7; version++) {
      clock += 300_000;
      expect((await put(version)).status).toBe(200);
    }
    const result = await read();
    expect(result.draft?.title).toBe("7");
    expect(result.versions.map((item: {draft: {title: string}}) => item.draft.title)).toEqual(["7","6","5","4","3"]);
    auth.userId = newOwner("other");
    expect((await read()).draft).toBeNull();
  } finally { now.mockRestore(); }
});
