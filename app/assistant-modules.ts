// 양 도우미의 기능 모듈(강의·문제·시험·용어)을 한곳에 모은다. 모듈마다 모델 지시문, 결과 모양, 다듬기 규칙, 예시 요청을 갖는다.
// assistant-model.ts가 이 파일을 가져온다. 반대로 가져오면 순환 참조가 생긴다.
import { z } from "zod";
import { termFields, termKey } from "./glossary-model";
import { blankCount, blankLimit, fieldsSchema, validAnswers, type Fields } from "./note";
import { courseFields, examFields, idSchema } from "./study-model";

export const sourceLimit = 24000;
export const termLimit = 30;
export const promptLimit = 4000;

export const lectureDraft = courseFields.extend({ body: z.string().trim().max(sourceLimit), selected: z.boolean().default(true) });
// aiAnswer·aiBlankAnswers·aiDefinition은 AI가 채운 값의 표시다. 초안(assistant_drafts.state)에만 남고 저장할 때는 쓰지 않는다.
// 표시 칸이 없던 이전 초안도 읽도록 기본값을 두고, 빈칸 표시는 빈칸 답과 같은 길이로 맞춰 쓴다.
export const problemDraft = fieldsSchema.extend({
  existingId: idSchema.optional(),
  aiAnswer: z.boolean().default(false),
  aiBlankAnswers: z.array(z.boolean()).max(blankLimit).default([]),
  selected: z.boolean().default(true),
});
export const examDraft = examFields.pick({ title: true, date: true }).extend({ existingId: idSchema.optional() });
// 뜻이 비어 있을 수 있다. 일괄 저장할 때는 termFields로 뜻까지 확인한다.
export const termDraft = z.object({
  word: termFields.shape.word,
  definition: z.string().trim().max(3000),
  aiDefinition: z.boolean().default(false),
  selected: z.boolean().default(true),
});

export type Parts = {
  lecture: z.infer<typeof lectureDraft> | null;
  problems: z.infer<typeof problemDraft>[];
  exam: z.infer<typeof examDraft> | null;
  terms: z.infer<typeof termDraft>[];
};

export function problemKey(text: string) {
  return text.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ko");
}

// 도우미 창의 버튼 하나가 요청 한 번이다. custom은 사용자가 요청 문구를 직접 쓴 경우이고, 서버가 작업과 함께 저장한다.
export const requestKinds = ["organize", "terms", "answers", "lecture", "custom"] as const;
export type RequestKind = (typeof requestKinds)[number];
// 대화 기록에는 요청 문구 대신 누른 버튼 이름을 남긴다. 직접 입력은 쓴 글이 그대로 남아 이름표가 없다.
export const requestLabels = {
  organize: "정리하기", terms: "용어만 다시", answers: "문제 답 채우기", lecture: "강의 노트만 다시",
} satisfies Record<Exclude<RequestKind, "custom">, string>;

// 비어 있는 답(빈칸 없는 문제의 답, 빈칸마다의 답)이 하나라도 있는지. 고르지 않은 문제도 센다.
export function hasEmptyAnswers({ problems }: { problems: Pick<Parts["problems"][number], "problem" | "answer" | "blankAnswers">[] }) {
  return problems.some(({ problem, answer, blankAnswers }) => {
    const count = blankCount(problem);
    return count ? Array.from({ length: count }, (_, index) => blankAnswers[index]).some((value) => !value?.trim()) : !answer.trim();
  });
}

// 모델이 정답 칸을 헷갈린 경우만 바로잡는다. 두 칸의 내용이 달라 하나를 버려야 하면 그대로 두어 뒤의 확인에서 거절한다.
// 값이 다른 칸으로 옮겨 가면 모델이 단 채움 표시도 함께 옮긴다.
type Marked = Fields & { aiAnswer: boolean; aiBlankAnswers: boolean[] };

const flagAt = (flags: readonly boolean[] | undefined, index: number) => flags?.[index] === true;

function settleAnswers(item: Marked): Marked {
  const { problem, blankAnswers, aiBlankAnswers } = item;
  const count = blankCount(problem);
  // 쉼표만 적힌 answer는 정답이 아니다.
  const answer = /^[\s,]*$/.test(item.answer) ? "" : item.answer;
  const given = blankAnswers.filter((value) => value && value !== "()").join(", ");
  const answerMarked = Boolean(answer) && item.aiAnswer;
  if (!count) {
    // 빈칸이 없는데 blankAnswers를 채운 경우. 옮겨 온 값은 값이 있는 빈칸의 표시가 하나라도 켜져 있으면 켠다.
    if (given && answer && answer !== given) return item;
    const givenMarked = blankAnswers.some((value, index) => value && value !== "()" && flagAt(aiBlankAnswers, index));
    return { problem, answer: answer || given, blankAnswers: [], aiAnswer: answerMarked || givenMarked, aiBlankAnswers: [] };
  }
  // 빈칸 정답을 answer에만 적은 경우. 빈칸이 여럿이면 쉼표로 나눈 수가 맞을 때만 옮긴다. 나눠진 빈칸 답은 answer의 표시를 따른다.
  if (!given && answer) {
    const parts = count === 1 ? [answer] : answer.split(/\s*,\s*/);
    if (parts.length === count) return { problem, answer: "", blankAnswers: parts, aiAnswer: false, aiBlankAnswers: parts.map(() => answerMarked) };
  }
  // 같은 정답을 두 칸에 모두 적은 경우.
  if (blankAnswers.length === count && answer === given) {
    return { problem, answer: "", blankAnswers, aiAnswer: false, aiBlankAnswers: blankAnswers.map((_, index) => answerMarked || flagAt(aiBlankAnswers, index)) };
  }
  return { problem, answer, blankAnswers, aiAnswer: item.aiAnswer, aiBlankAnswers };
}

function uniqueTerms<T extends { word: string }>(terms: T[]) {
  const seen = new Set<string>();
  return terms.filter((term) => {
    const key = termKey(term.word);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// 모델 응답을 읽는 틀. 채움 표시 칸이 빠졌거나 참·거짓이 아니어도 읽는다. 표시는 코드가 다시 정하기 때문이다.
const modelFlag = z.boolean().catch(false);
const modelTerm = termDraft.omit({ selected: true }).extend({ aiDefinition: modelFlag });
const modelProblem = fieldsSchema.extend({ aiAnswer: modelFlag, aiBlankAnswers: z.array(modelFlag).catch(() => []) });

export type ApplyContext = {
  // 원문 입력칸의 글. 사진만 보낸 작업은 비어 있다.
  source: string;
  // 사용자가 쓴 글: 원문과, 직접 입력한 요청 문구. 정리하기·다시 요청 버튼은 문구가 없어 원문뿐이다.
  userText: string;
  // 요청에서 이 칸을 콕 집었는데 초안에 아직 결과가 없어 모델이 비울 수 없게 한 경우.
  asked: boolean;
};
type Earlier = { value: string; ai: boolean } | undefined;

// 글자 모양만 다른 값은 같은 값으로 본다: 전각·반각, 대소문자, 공백, 문장부호.
const squash = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]+/gu, "");

// @MX:NOTE: [AUTO] 채움 표시는 모델이 단 표시를 그대로 믿지 않고 코드가 다시 정한다. 모델은 원문에 있는 값을 채웠다고 하거나 지어낸 값을 원문에서 옮겼다고 할 수 있어서, 사용자 글에 값이 있는지 코드가 직접 확인한다.
// 순서: 빈 값은 표시 없음 → 작업 전 초안에 같은 값이 있으면 그때의 표시(표시가 없던 옛 초안은 꺼짐) → 모델이 켰으면 켬 → 사진만 보낸 작업은 모델의 표시 → 사용자 글에 없으면 켬.
function markFor({ source, userText }: ApplyContext) {
  const text = squash(userText);
  return (value: string, model: boolean, earlier: Earlier) => {
    if (!value.trim()) return false;
    if (earlier && earlier.value.trim() === value.trim()) return earlier.ai;
    if (model) return true;
    if (!source.trim()) return false;
    const needle = squash(value);
    return !needle || !text.includes(needle);
  };
}
type Decide = ReturnType<typeof markFor>;

type EarlierProblem = { answer: string; blankAnswers: string[]; aiAnswer?: boolean; aiBlankAnswers?: boolean[] };

function problemMarks(item: Marked, before: EarlierProblem | undefined, decide: Decide) {
  return {
    aiAnswer: decide(item.answer, item.aiAnswer, before && { value: before.answer, ai: before.aiAnswer === true }),
    aiBlankAnswers: item.blankAnswers.map((value, index) => decide(value, flagAt(item.aiBlankAnswers, index),
      before && index < before.blankAnswers.length ? { value: before.blankAnswers[index], ai: flagAt(before.aiBlankAnswers, index) } : undefined)),
  };
}

// 문제 답 채우기(REQ-ASSIST-026): 작업 전에 비어 있던 답만 모델 답으로 채우고, 문제 글·이미 있는 답·순서·선택·기존 연결은 그대로 둔다.
// 응답에 없는 문제와 응답에만 있는 새 문제는 건드리지 않는다. 후보를 읽을 수 없거나 빈칸 수와 맞지 않으면 그 문제만 그대로 두어 작업이 실패하지 않는다.
export function fillAnswers(raw: unknown, previous: Parts, context: ApplyContext): Pick<Parts, "problems"> {
  const answers = z.array(z.unknown()).parse(raw).flatMap((item) => {
    const parsed = modelProblem.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  const decide = markFor(context);
  return { problems: previous.problems.map((entry) => {
    const found = answers.find((item) => problemKey(item.problem) === problemKey(entry.problem));
    if (!found) return entry;
    // 모델이 문제 글을 바꿔 써도 빈칸 수는 작업 전 문제 글로 센다.
    const candidate = settleAnswers({ ...found, problem: entry.problem });
    if (!validAnswers(candidate)) return entry;
    const count = blankCount(entry.problem);
    if (!count) {
      if (entry.answer.trim() || !candidate.answer) return entry;
      return { ...entry, answer: candidate.answer, aiAnswer: decide(candidate.answer, candidate.aiAnswer, undefined) };
    }
    const slots = Array.from({ length: count }, (_, index) => {
      const value = entry.blankAnswers[index] ?? "";
      const given = candidate.blankAnswers[index] ?? "";
      return !value.trim() && given
        ? { value: given, ai: decide(given, flagAt(candidate.aiBlankAnswers, index), undefined), filled: true }
        : { value, ai: flagAt(entry.aiBlankAnswers, index), filled: false };
    });
    if (!slots.some((slot) => slot.filled)) return entry;
    return { ...entry, blankAnswers: slots.map((slot) => slot.value), aiBlankAnswers: slots.map((slot) => slot.ai) };
  }) };
}

export const lectureOutput = z.object({ title: z.string(), description: z.string(), body: z.string() });

// 새로 만드는 강의는 모델이 비우거나 빠뜨린 제목·소개·내용을 원문으로 채운다. 채울 글이 없으면 null이다.
export function completeLecture(lecture: z.infer<typeof lectureOutput> | null, source: string) {
  const body = lecture?.body.trim() || source.trim();
  if (!body) return null;
  // 제목과 소개를 따올 때는 제목 표시(#)와 목록 기호·번호를 뗀다.
  const lines = body.split("\n").map((line) => line.replace(/^\s*#{1,6}\s+/, "").replace(/^(?:[\s>*•·-]+|\d+[.)]\s+)+/, "").trim()).filter(Boolean);
  const given = lecture?.title.trim();
  const title = given || (lines[0] ?? "").slice(0, 60);
  if (!title) return null;
  // 제목으로 쓴 줄은 소개에서 건너뛴다.
  const rest = given ? lines.filter((line) => line !== given) : lines.slice(1);
  const description = lecture?.description.trim() || (rest[0] ?? "").slice(0, 120);
  return { title, description, body };
}

export type Module = {
  key: keyof Parts;
  keywords: string[];
  example: string;
  // 기본 지시문. 모델에는 "key: 지시문"으로 보내며, 계정마다 바꿀 수 있다.
  prompt: string;
  // 모델에게 보여 주는 결과 모양이다. 구조만 담고, 개수·길이·빈칸 답 규칙은 apply가 확인한다.
  output: z.ZodType;
  // 요청에서 이 기능을 콕 집었는데 초안에 아직 결과가 없을 때 쓰는 결과 모양이다. null을 허용하지 않아 모델이 빈 결과로 넘기지 못한다.
  asked?: z.ZodType;
  // 지금 초안에서 모델에게 보낼 값. 선택 여부, 기존 항목 연결, 채움 표시는 화면 상태라 보내지 않는다.
  input: (parts: Parts) => unknown;
  // 모델 응답을 검증하고 다듬어 초안의 해당 칸을 돌려준다. context는 원문, 사용자 글, asked 여부다.
  apply: (raw: unknown, previous: Parts, context: ApplyContext) => Partial<Parts>;
};

export const modules = {
  lecture: {
    key: "lecture",
    keywords: ["강의", "필기", "수업"],
    example: "강의 메모 정리",
    prompt: "organize the source into one lecture note and fill all three fields: title is a short, specific lecture name of at most 40 characters; description is one or two sentences saying what the lecture covers; body is the full note, with a Markdown heading starting with ## on its own line for each topic and short plain lines under it without list markers, keeping every fact, term, number and example from the source and dropping nothing. Use null only when the source has no lecture content.",
    output: lectureOutput.nullable(),
    asked: lectureOutput,
    input: ({ lecture }) => lecture && { title: lecture.title, description: lecture.description, body: lecture.body },
    apply: (raw, { lecture }, { source, asked }) => {
      const answer = lectureOutput.nullable().parse(raw);
      // 새로 만드는 강의와 반드시 채우라고 한 강의는 모델이 비우거나 빠뜨린 칸을 원문으로 채운다. 그 밖의 기존 강의는 모델이 바꾼 그대로 둔다.
      const filled = asked || (!lecture && answer) ? completeLecture(answer, source) ?? lecture : lecture ? answer : null;
      const parsed = lectureDraft.omit({ selected: true }).nullable().parse(filled);
      return { lecture: parsed && { ...parsed, selected: lecture?.selected ?? true } };
    },
  },
  problem: {
    key: "problems",
    keywords: ["문제", "문항", "기출", "퀴즈", "빈칸", "답"],
    example: "문제와 답 나누기",
    prompt: "unless the command asks to change the wording, copy each problem sentence as written in the source, without its list number, and keep every () blank. For blanks use literal () and assign one array item of blankAnswers per blank in order; a problem with blanks keeps answer empty. Do not invent problems. Maximum 30 problems. Copy every answer the source gives into answer or blankAnswers exactly as written and set its mark to false. When the source gives no answer for a problem or a blank, work out the correct short answer yourself, write it there and set its mark to true. The marks are aiAnswer for answer, and aiBlankAnswers with exactly one boolean per blank in the same order (an empty array when the problem has no blanks). Leave an answer empty, with its mark false, only when it truly cannot be determined.",
    output: z.array(z.object({
      problem: z.string(), answer: z.string(), blankAnswers: z.array(z.string()), aiAnswer: z.boolean(), aiBlankAnswers: z.array(z.boolean()),
    })),
    input: ({ problems }) => problems.map(({ problem, answer, blankAnswers }) => ({ problem, answer, blankAnswers })),
    apply: (raw, { problems }, context) => {
      const known = new Set(problems.map((entry) => problemKey(entry.problem)));
      // 지금 초안에 없는 새 문장만 다듬는다. 원문에서 따라온 목록 번호를 떼고, 띄어 쓴 ( )는 앱의 빈칸 표기 ()로 붙인다.
      const tidy = (text: string) => known.has(problemKey(text)) ? text
        : text.replace(/^\d+[.)](?!\d)\s*/, "").replace(/\(\s+\)/g, "()") || text;
      // 모델이 덤으로 붙인 빈 항목(담긴 내용 없음)은 버린다.
      const filled = Array.isArray(raw) ? raw.filter((item) =>
        [item?.problem, item?.answer, ...[item?.blankAnswers].flat()].some((value) => String(value ?? "").trim())) : raw;
      const parsed = z.array(modelProblem).max(30).parse(filled).map((item) => settleAnswers({ ...item, problem: tidy(item.problem) }));
      if (!parsed.every(validAnswers)) throw new Error("빈칸 수와 답 개수를 맞춰 주세요.");
      const decide = markFor(context);
      return { problems: parsed.map((item) => {
        const previous = problems.find((entry) => problemKey(entry.problem) === problemKey(item.problem));
        return {
          problem: item.problem, answer: item.answer, blankAnswers: item.blankAnswers, ...problemMarks(item, previous, decide),
          existingId: previous?.existingId, selected: previous?.selected ?? true,
        };
      }) };
    },
  },
  exam: {
    key: "exam",
    keywords: ["시험", "중간고사", "기말고사", "모의고사", "출제"],
    example: "시험에 문제 연결",
    prompt: "do not guess test names or dates. Use the explicit current date for relative dates and request clarification if the exam is ambiguous. Write the exam date as YYYY-MM-DD. Use null when there is no exam. Take relative dates from the calendar list. If a relative date is listed in dates, use that value.",
    output: z.object({ title: z.string(), date: z.string() }).nullable(),
    input: ({ exam }) => exam && { title: exam.title, date: exam.date },
    apply: (raw, { exam }) => {
      const parsed = examDraft.omit({ existingId: true }).nullable().parse(raw);
      const same = exam && parsed && exam.title === parsed.title && exam.date === parsed.date;
      return { exam: parsed && { ...parsed, existingId: same ? exam.existingId : undefined } };
    },
  },
  term: {
    key: "terms",
    keywords: ["용어", "단어", "뜻"],
    example: "용어 정리",
    prompt: "list glossary terms found in the source. word is the term as written, one line, at most 80 characters. definition is a short, accurate meaning: when the source states the meaning of a term, copy it as written and set aiDefinition to false; when the source gives none, write a short correct definition yourself and set aiDefinition to true. Never leave a definition empty unless the term truly cannot be defined. Do not repeat a term. Maximum 30 terms.",
    output: z.array(z.object({ word: z.string(), definition: z.string(), aiDefinition: z.boolean() })),
    input: ({ terms }) => terms.map(({ word, definition }) => ({ word, definition })),
    apply: (raw, { terms }, context) => {
      const parsed = z.array(modelTerm).max(termLimit).parse(raw);
      const decide = markFor(context);
      return { terms: uniqueTerms(parsed).map((term) => {
        const previous = terms.find((entry) => termKey(entry.word.trim()) === termKey(term.word));
        return {
          word: term.word, definition: term.definition,
          aiDefinition: decide(term.definition, term.aiDefinition, previous && { value: previous.definition, ai: previous.aiDefinition === true }),
          selected: previous?.selected ?? true,
        };
      }) };
    },
  },
} satisfies Record<string, Module>;

export type ModuleId = keyof typeof modules;
export const moduleIds = Object.keys(modules) as ModuleId[];
// 계정이 기본값에서 바꾼 지시문. 없는 모듈은 modules[id].prompt를 쓴다.
export type PromptOverrides = Partial<Record<ModuleId, string>>;

export function mentions(command: string, id: ModuleId) {
  const text = command.normalize("NFKC").toLowerCase();
  return modules[id].keywords.some((word) => text.includes(word));
}

// 지금 초안에 이 기능의 결과가 이미 있는지.
export function isFilled(parts: Parts, id: ModuleId) {
  const value = parts[modules[id].key];
  return Array.isArray(value) ? value.length > 0 : Boolean(value);
}

// 원문이 `문제:` 줄과 `답:`(정답) 줄을 모두 갖춘 문제 붙여넣기 형식인지.
export function isProblemPaste(source: string) {
  return /^[ \t]*문제[ \t]*[:：]/m.test(source) && /^[ \t]*(?:답|정답)[ \t]*[:：]/m.test(source);
}

// @MX:NOTE: [AUTO] 모델을 부르지 않고 요청 낱말 → 지금 초안에 있는 칸 → 원문의 문제·답 표기 순서로 고른다. 그래도 가려낼 수 없으면 전부 고르고, 시험을 고르면 문제도 고른다.
export function selectModules(command: string, source: string, parts: Parts): ModuleId[] {
  const picked = new Set(moduleIds.filter((id) => mentions(command, id)));
  if (!picked.size) {
    for (const id of moduleIds) if (isFilled(parts, id)) picked.add(id);
  }
  if (!picked.size && isProblemPaste(source)) picked.add("problem");
  if (!picked.size) return moduleIds;
  if (picked.has("exam")) picked.add("problem");
  return moduleIds.filter((id) => picked.has(id));
}

// 요청 종류별로 모델에 맡길 칸(picked)과, 초안에 아직 없어 모델이 비울 수 없게 할 칸(asked)을 정한다. 어느 종류든 모델 호출은 한 번이다.
export function planModules(kind: RequestKind, command: string, source: string, parts: Parts): { picked: ModuleId[]; asked: Set<ModuleId> } {
  switch (kind) {
    // 정리하기는 네 칸을 모두 맡긴다. 강의가 아직 없고 문제·답 붙여넣기도 아니면 강의 노트는 반드시 채운다. 시험은 비울 수 있다.
    case "organize": return { picked: [...moduleIds], asked: new Set<ModuleId>(parts.lecture || isProblemPaste(source) ? [] : ["lecture"]) };
    case "terms": return { picked: ["term"], asked: new Set() };
    case "answers": return { picked: ["problem"], asked: new Set() };
    case "lecture": return { picked: ["lecture"], asked: new Set<ModuleId>(["lecture"]) };
    // 직접 입력은 요청 문구로 칸을 고른다. 요청에서 강의처럼 한 기능을 콕 집었는데 초안에 아직 없으면, 모델이 null로 건너뛰지 못하게 한다.
    default: {
      const picked = selectModules(command, source, parts);
      return { picked, asked: new Set(picked.filter((id) => (modules[id] as Module).asked && mentions(command, id) && !isFilled(parts, id))) };
    }
  }
}

// 규칙 모드(모델 없음)의 용어 파서. 원문의 `용어: 뜻` 줄만 읽고, 문제 붙여넣기 표기(문제·답·정답)는 건너뛴다.
// 점이나 괄호 바로 뒤에 숫자가 오면(3.1 운동) 목록 번호가 아니므로 떼지 않는다.
export function parseTerms(source: string): Parts["terms"] {
  const found = source.split("\n").flatMap((line) => {
    const match = /^([^:：]+)[:：](.*)$/.exec(line.trim().replace(/^(?:[-*•]|\d+[.)](?!\d))\s*/, ""));
    if (!match || /^(?:문제|답|정답)$/.test(match[1].trim())) return [];
    const term = termDraft.safeParse({ word: match[1], definition: match[2] });
    return term.success ? [term.data] : [];
  });
  return uniqueTerms(found).slice(0, termLimit);
}
