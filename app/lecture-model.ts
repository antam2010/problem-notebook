import { z } from "zod";

export const textKinds = ["text", "heading", "list", "code"] as const;
export const penColors = ["#29221e", "#b7440b", "#2257a8", "#237254"] as const;
export const blockLimit = 160;
export const blockTextLimit = 24000;
export const strokeLimit = 180;
export const pointLimit = 360;
export const documentBytes = 650000;

const id = z.guid();
const stroke = z.object({
  color: z.enum(penColors),
  width: z.union([z.literal(3), z.literal(6), z.literal(10)]),
  points: z.array(z.number().int().min(0).max(640)).min(2).max(pointLimit * 2)
    .refine((points) => points.length % 2 === 0 && points.every((point, i) => i % 2 === 0 || point <= 320)),
});

export const blocksSchema = z.array(z.union([
  z.object({ id, kind: z.enum(textKinds), text: z.string().max(blockTextLimit), marks: z.array(z.object({
    from: z.number().int().min(0).max(blockTextLimit),
    to: z.number().int().min(1).max(blockTextLimit),
    kind: z.enum(["bold", "underline"]),
  })).max(blockTextLimit).optional() }),
  z.object({ id, kind: z.literal("drawing"), strokes: z.array(stroke).max(strokeLimit) }),
])).max(blockLimit).refine((blocks) => new Set(blocks.map((block) => block.id)).size === blocks.length);

export type Block = z.infer<typeof blocksSchema>[number];
export type Stroke = z.infer<typeof stroke>;
export type BlockKind = Block["kind"];

export function decodeBlocks(value: string): Block[] {
  const result = blocksSchema.parse(JSON.parse(value));
  return result;
}
