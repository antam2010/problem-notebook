import { z } from "zod";
import { completeLecture, examDraft, lectureDraft, mentions, parseTerms, problemDraft, requestKinds, sourceLimit, termDraft, termLimit, type RequestKind } from "./assistant-modules";
import { blankCount, fieldsSchema, parseProblemPaste, validAnswers, type Fields } from "./note";
import { idSchema } from "./study-model";

export { hasEmptyAnswers, problemKey, requestKinds, requestLabels, sourceLimit, type RequestKind } from "./assistant-modules";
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
  terms: z.array(z.object({ word: z.string().max(80), definition: z.string().max(3000), aiDefinition: z.boolean().default(false), selected: z.boolean() })).max(termLimit).default([]),
});
const draftFields = z.object({ source: z.string().max(sourceLimit), image: picture.nullable(), proposal: editableProposal });
export const draftAction = z.discriminatedUnion("action", [
  draftFields.extend({ action: z.literal("save"), id: idSchema, revision: z.number().int().nonnegative() }),
  // kind는 누른 버튼이다. 없으면 요청 문구로 만드는 직접 입력(custom)이다. 문구가 비었는지는 서버가 종류를 보고 확인한다.
  draftFields.extend({
    action: z.literal("send"), id: idSchema, revision: z.number().int().nonnegative(),
    kind: z.enum(requestKinds).optional(), command: z.string().trim().max(4000).optional(),
  }),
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
  // kind는 작업을 만들 때 서버가 함께 저장한다. 이어서 시도할 때도 같은 종류로 다시 만든다. 종류가 생기기 전의 작업에는 없다.
  job: { token: string; state: "queued" | "running" | "failed"; lease: number; error?: string; kind?: RequestKind } | null;
  receipt: { lecture: boolean; problems: number; exams: boolean; terms?: number; skippedTerms?: number } | null;
};

export type DraftSummary = Pick<Draft, "id" | "revision" | "updatedAt"> & { title: string; status: string };

export function emptyDraft(id: string): Draft {
  return { id, revision: 0, updatedAt: 0, messages: [], source: "", image: null,
    proposal: emptyProposal, job: null, receipt: null };
}

// 채움 표시나 용어 칸이 생기기 전에 저장한 초안.
type StoredProblem = Omit<Proposal["problems"][number], "aiAnswer" | "aiBlankAnswers"> & { aiAnswer?: boolean; aiBlankAnswers?: boolean[] };
type StoredTerm = Omit<Proposal["terms"][number], "aiDefinition"> & { aiDefinition?: boolean };
export type StoredDraft = Omit<Draft, "proposal"> & {
  proposal: Omit<Proposal, "problems" | "terms"> & { problems: StoredProblem[]; terms?: StoredTerm[] };
};

// 저장해 둔 초안(DB의 JSON)을 읽을 때 쓴다. 타입이 거짓말을 할 수 있는 입력이라, 없는 용어 칸은 빈 목록으로, 없는 채움 표시는
// 꺼진 값으로 채우고 빈칸 표시는 빈칸 답 수에 맞춘다. 던지지 않으며, 받은 값을 바꾸지 않고 새 객체를 돌려준다. 작업의 요청 종류는 건드리지 않는다.
export function normalizeDraft(stored: StoredDraft): Draft {
  const { proposal } = stored;
  return { ...stored, proposal: {
    ...proposal,
    problems: proposal.problems.map((entry) => ({
      ...entry,
      aiAnswer: entry.aiAnswer === true,
      aiBlankAnswers: entry.blankAnswers.map((_, index) => Array.isArray(entry.aiBlankAnswers) && entry.aiBlankAnswers[index] === true),
    })),
    terms: (proposal.terms ?? []).map((term) => ({ ...term, aiDefinition: term.aiDefinition === true })),
  } };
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

// 규칙 모드가 만든 문제는 AI가 채운 값이 없어 채움 표시가 모두 꺼져 있고, 빈칸 표시는 빈칸 수와 같은 길이다.
const plainProblem = (fields: Fields) => ({ ...fields, aiAnswer: false, aiBlankAnswers: fields.blankAnswers.map(() => false), selected: true });
const problemEntry = (line: string) => line.trim().replace(/^\d+[.)](?!\d)\s*/, "");

function problemFrom(line: string) {
  // 점이나 괄호 바로 뒤에 숫자가 오면(3.1 운동) 목록 번호가 아니므로 떼지 않는다.
  const entry = problemEntry(line);
  const parsed = parseProblemPaste(entry);
  if (parsed) return [plainProblem(parsed)];
  const [problem, ...answerParts] = entry.split(/\s*(?:\/\s*(?:답\s*[:：])?|\n(?:답|정답)\s*[:：])\s*/);
  const answer = answerParts.join(" / ").trim();
  const count = blankCount(problem);
  const split = answer.split(/\s*,\s*/);
  const fields = fieldsSchema.safeParse({ problem, answer: count ? "" : answer,
    blankAnswers: count && count <= 100 ? Array.from({ length: count }, (_, i) => split.length === count ? split[i] : "") : [] });
  return fields.success ? [plainProblem(fields.data)] : [];
}

// 번호 붙은 줄마다 문제 하나다. 정리하기는 원문 전체를 문제 하나로 만들지 않고, 번호가 붙었거나 `문제:`·`답:` 형식으로 적힌 덩어리만 문제로 읽는다.
function problemsFrom(source: string, organize: boolean) {
  const lines = source.trim().split(/\n(?=\s*\d+[.)]\s+)/);
  const chosen = organize ? lines.filter((line) => /^\s*\d+[.)]\s+/.test(line) || parseProblemPaste(problemEntry(line))) : lines;
  return chosen.slice(0, 30).flatMap(problemFrom);
}

export function previewProposal(source: string, command: string, proposal: Proposal, kind?: RequestKind): { reply: string; proposal: Proposal } {
  if (!source.trim()) return { reply: "원문 입력칸에 메모나 문제를 붙여넣어 주세요.", proposal };
  // 모델 없이는 용어·답·강의 노트만 따로 다시 만들 수 없다. 초안은 그대로 두고 직접 고치도록 안내한다.
  if (kind === "terms" || kind === "answers" || kind === "lecture") {
    return { reply: "기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.", proposal };
  }
  if (proposal.problems.length || proposal.lecture || proposal.terms.length) {
    return { reply: "미리보기에서는 초안 카드에서 내용을 직접 수정할 수 있어요.", proposal };
  }
  // 정리하기: 요청 문구 없이 원문의 강의 노트, `용어: 뜻` 줄의 용어, 번호가 붙은 문제를 한 번에 만든다. 시험은 짐작하지 않고 받은 값을 그대로 둔다.
  if (kind === "organize") {
    const built = completeLecture(null, source);
    return {
      reply: "붙여넣은 원문을 기본 규칙으로 정리했어요. 항목을 펼쳐 확인하고 고쳐 주세요.",
      proposal: { ...proposal, lecture: built && { ...built, selected: true }, problems: problemsFrom(source, true), terms: parseTerms(source) },
    };
  }
  if (mentions(command, "term")) {
    const terms = parseTerms(source);
    return terms.length
      ? { reply: "붙여넣은 원문에서 용어 초안을 만들었어요. 초안에서 용어와 뜻을 확인해 주세요.", proposal: { ...proposal, terms } }
      : { reply: "'용어: 뜻' 형식의 줄을 찾지 못했어요. 한 줄에 하나씩 '용어: 뜻'으로 적어 주세요.", proposal };
  }
  const lectureOnly = /강의|필기|메모/.test(command) && !/문제|시험/.test(command);
  const problems = lectureOnly ? [] : problemsFrom(source, false);
  // 모델이 없어도 강의 제목·소개·내용을 원문에서 채운다.
  const built = lectureOnly ? completeLecture(null, source) : null;
  const lecture = built && { ...built, selected: true };
  return { reply: "붙여넣은 원문에서 초안을 만들었어요. 초안에서 내용과 시험 연결을 확인해 주세요.", proposal: { ...proposal, problems, lecture } };
}
