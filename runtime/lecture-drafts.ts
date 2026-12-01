import { z } from "zod";
import { blocksSchema, documentBytes } from "../app/lecture-model";
import { conflict, readBody, respond, unauthorized } from "./http";

const input = z.object({
  id: z.guid(), version: z.number().int().nonnegative(), revision: z.number().int().positive().nullable(),
  draft: z.object({ title: z.string().max(120), description: z.string().max(2000), blocks: blocksSchema }),
});
type Input = z.infer<typeof input>;
export type DraftRow = { owner: string; id: string; slot: number; version: number; revision: number | null;
  updated: number; title: string; payload: string };
type Recent = { id: string; title: string; existing: string | null };
export function draftHandlers(auth: () => Promise<{userId: string} | null>, storage: {
  recent(owner: string): Promise<Recent[]>;
  rows(owner: string, id: string): Promise<DraftRow[]>;
  save(row: DraftRow, expected: number): Promise<boolean>;
}) {
  return {
    async GET(request: Request) {
      const user = await auth();
      if (!user) return unauthorized();
      const id = new URL(request.url).searchParams.get("id");
      if (!id) return respond({ recent: (await storage.recent(user.userId))[0] ?? null });
      if (!z.guid().safeParse(id).success) return respond({ error: "강의 주소를 확인해 주세요." }, 400);
      const rows = await storage.rows(user.userId, id);
      const latest = rows.find(row => !row.slot);
      return respond({ owner: user.userId, version: latest?.version ?? 0, revision: latest?.revision ?? null,
        draft: latest ? JSON.parse(latest.payload) : null,
        versions: rows.filter(row => row.slot).map(row => ({ time: row.updated, draft: JSON.parse(row.payload) })) });
    },
    async PUT(request: Request) {
      const user = await auth();
      if (!user) return unauthorized();
      const parsed = input.safeParse(await readBody(request, documentBytes + 16000));
      if (!parsed.success) return respond({ error: "초안 내용을 확인해 주세요." }, 400);
      const { id, draft, revision, version }: Input = parsed.data;
      const payload = JSON.stringify(draft);
      if (new TextEncoder().encode(JSON.stringify(draft.blocks)).length > documentBytes) return respond({ error: "초안 용량을 초과했어요." }, 413);
      const row = { owner: user.userId, id, slot: 0, version: version + 1, revision,
        updated: Date.now(), title: draft.title, payload };
      return await storage.save(row, version) ? respond({ version: row.version }) : conflict();
    },
  };
}
