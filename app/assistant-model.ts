import { z } from "zod";
import { completeLecture, examDraft, lectureDraft, mentions, parseTerms, problemDraft, sourceLimit, termDraft, termLimit } from "./assistant-modules";
import { blankCount, fieldsSchema, parseProblemPaste, validAnswers } from "./note";
import { idSchema } from "./study-model";

export { problemKey, sourceLimit } from "./assistant-modules";
const picture = z.string().max(1200000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/);
export const proposalSchema = z.object({
  lecture: lectureDraft.nullable(),
  problems: z.array(problemDraft).max(30),
  exam: examDraft.nullable(),
  // 용어 칸이 생기기 전에 만든 요청과 초안은 빈 목록으로 읽는다.
  terms: z.array(termDraft).max(termLimit).default([]),
});
export type Proposal = z.infer<typeof proposalSchema>;
export const emptyProposal: Proposal = { lecture: null, problems: [], exam: null, terms: [] };
const editableProposal = proposalSchema.extend({
  lecture: z.object({ title: z.string().max(120), description: z.string().max(2000), body: z.string().max(sourceLimit), selected: z.boolean() }).nullable(),
  problems: z.array(problemDraft.extend({ problem: z.string().max(20000) })).max(30),
  exam: z.object({ title: z.string().max(120), date: z.string().max(10), existingId: idSchema.optional() }).nullable(),
  terms: z.array(z.object({ word: z.string().max(80), definition: z.string().max(3000), selected: z.boolean() })).max(termLimit).default([]),
});
const draftFields = z.object({ source: z.string().max(sourceLimit), image: picture.nullable(), proposal: editableProposal });
export const draftAction = z.discriminatedUnion("action", [
  draftFields.extend({ action: z.literal("save"), id: idSchema, revision: z.number().int().nonnegative() }),
  draftFields.extend({ action: z.literal("send"), id: idSchema, revision: z.number().int().nonnegative(), command: z.string().trim().min(1).max(4000) }),
  draftFields.extend({ action: z.literal("commit"), id: idSchema, revision: z.number().int().positive() }),
  z.object({ action: z.literal("resume"), id: idSchema }),
  z.object({ action: z.literal("delete"), id: idSchema }),
]);

export type Message = { role: "user" | "assistant"; content: string };
export type Draft = z.infer<typeof draftFields> & {
  id: string;
  revision: number;
  updatedAt: number;
  messages: Message[];
  job: { token: string; state: "queued" | "running" | "failed"; lease: number; error?: string } | null;
  receipt: { lecture: boolean; problems: number; exams: boolean; terms?: number; skippedTerms?: number } | null;
};

export type DraftSummary = Pick<Draft, "id" | "revision" | "updatedAt"> & { title: string; status: string };

export function emptyDraft(id: string): Draft {
  return { id, revision: 0, updatedAt: 0, messages: [], source: "", image: null,
    proposal: emptyProposal, job: null, receipt: null };
}

export function readProposal(raw: unknown) {
  const proposal = proposalSchema.parse(raw);
  if (!proposal.problems.every(validAnswers)) throw new Error("빈칸 수와 답 개수를 맞춰 주세요.");
  return proposal;
}

// 편집 중인 칸이 남아 있어도 통과하는 기준. 저장 요청과 같은 기준이다.
export function readEditableProposal(raw: unknown): Proposal {
  return editableProposal.parse(raw);
}

export function draftTitle(draft: Draft) {
  return draft.proposal.exam?.title || draft.proposal.lecture?.title ||
    (draft.source.trim() || draft.messages[0]?.content || (draft.image ? "사진 초안" : "새 대화")).split("\n")[0].slice(0, 55);
}

export function previewProposal(source: string, command: string, proposal: Proposal): { reply: string; proposal: Proposal } {
  if (!source.trim()) return { reply: "원문 입력칸에 메모나 문제를 붙여넣어 주세요.", proposal };
  if (proposal.problems.length || proposal.lecture || proposal.terms.length) {
    return { reply: "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요.", proposal };
  }
  if (mentions(command, "term")) {
    const terms = parseTerms(source);
    return terms.length
      ? { reply: "붙여넣은 원문에서 용어 초안을 만들었어요. 초안에서 용어와 뜻을 확인해 주세요.", proposal: { ...proposal, terms } }
      : { reply: "'용어: 뜻' 형식의 줄을 찾지 못했어요. 한 줄에 하나씩 '용어: 뜻'으로 적어 주세요.", proposal };
  }
  const lines = source.trim().split(/\n(?=\s*\d+[.)]\s+)/).slice(0, 30);
  const lectureOnly = /강의|필기|메모/.test(command) && !/문제|시험/.test(command);
  const problems = lectureOnly ? [] : lines.flatMap((line) => {
    // 점이나 괄호 바로 뒤에 숫자가 오면(3.1 운동) 목록 번호가 아니므로 떼지 않는다.
    const entry = line.trim().replace(/^\d+[.)](?!\d)\s*/, "");
    const parsed = parseProblemPaste(entry);
    if (parsed) return [{ ...parsed, selected: true }];
    const [problem, ...answerParts] = entry.split(/\s*(?:\/\s*(?:답\s*[:：])?|\n(?:답|정답)\s*[:：])\s*/);
    const answer = answerParts.join(" / ").trim();
    const count = blankCount(problem);
    const split = answer.split(/\s*,\s*/);
    const fields = fieldsSchema.safeParse({ problem, answer: count ? "" : answer,
      blankAnswers: count && count <= 100 ? Array.from({ length: count }, (_, i) => split.length === count ? split[i] : "") : [] });
    return fields.success ? [{ ...fields.data, selected: true }] : [];
  });
  // 모델이 없어도 강의 제목·소개·내용을 원문에서 채운다.
  const built = lectureOnly ? completeLecture(null, source) : null;
  const lecture = built && { ...built, selected: true };
  return { reply: "붙여넣은 원문에서 초안을 만들었어요. 초안에서 내용과 시험 연결을 확인해 주세요.", proposal: { ...proposal, problems, lecture } };
}
