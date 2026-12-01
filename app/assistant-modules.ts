// 양 도우미의 기능 모듈(강의·문제·시험·용어)을 한곳에 모은다. 모듈마다 모델 지시문, 결과 모양, 다듬기 규칙, 예시 요청을 갖는다.
// assistant-model.ts가 이 파일을 가져온다. 반대로 가져오면 순환 참조가 생긴다.
import { z } from "zod";
import { termFields, termKey } from "./glossary-model";
import { blankCount, fieldsSchema, validAnswers, type Fields } from "./note";
import { courseFields, examFields, idSchema } from "./study-model";

export const sourceLimit = 24000;
export const termLimit = 30;
export const promptLimit = 4000;

export const lectureDraft = courseFields.extend({ body: z.string().trim().max(sourceLimit), selected: z.boolean().default(true) });
export const problemDraft = fieldsSchema.extend({ existingId: idSchema.optional(), selected: z.boolean().default(true) });
export const examDraft = examFields.pick({ title: true, date: true }).extend({ existingId: idSchema.optional() });
// 원문에 뜻이 없으면 비워 둔다. 일괄 저장할 때는 termFields로 뜻까지 확인한다.
export const termDraft = z.object({ word: termFields.shape.word, definition: z.string().trim().max(3000), selected: z.boolean().default(true) });

export type Parts = {
  lecture: z.infer<typeof lectureDraft> | null;
  problems: z.infer<typeof problemDraft>[];
  exam: z.infer<typeof examDraft> | null;
  terms: z.infer<typeof termDraft>[];
};

export function problemKey(text: string) {
  return text.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ko");
}

// 모델이 정답 칸을 헷갈린 경우만 바로잡는다. 두 칸의 내용이 달라 하나를 버려야 하면 그대로 두어 뒤의 확인에서 거절한다.
function settleAnswers(fields: Fields): Fields {
  const { problem, blankAnswers } = fields;
  const count = blankCount(problem);
  // 쉼표만 적힌 answer는 정답이 아니다.
  const answer = /^[\s,]*$/.test(fields.answer) ? "" : fields.answer;
  const given = blankAnswers.filter((value) => value && value !== "()").join(", ");
  if (!count) {
    // 빈칸이 없는데 blankAnswers를 채운 경우.
    if (given && answer && answer !== given) return fields;
    return { problem, answer: answer || given, blankAnswers: [] };
  }
  // 빈칸 정답을 answer에만 적은 경우. 빈칸이 여럿이면 쉼표로 나눈 수가 맞을 때만 옮긴다.
  if (!given && answer) {
    const parts = count === 1 ? [answer] : answer.split(/\s*,\s*/);
    if (parts.length === count) return { problem, answer: "", blankAnswers: parts };
  }
  // 같은 정답을 두 칸에 모두 적은 경우.
  if (blankAnswers.length === count && answer === given) return { problem, answer: "", blankAnswers };
  return { problem, answer, blankAnswers };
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
  // 지금 초안에서 모델에게 보낼 값. 선택 여부와 기존 항목 연결은 화면 상태라 보내지 않는다.
  input: (parts: Parts) => unknown;
  // 모델 응답을 검증하고 다듬어 초안의 해당 칸을 돌려준다. context는 원문과 asked 여부다.
  apply: (raw: unknown, previous: Parts, context: { source: string; asked: boolean }) => Partial<Parts>;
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
      // 새로 만드는 강의만 빈 칸을 채운다. 이미 있는 강의는 모델이 바꾼 그대로 둔다.
      const filled = lecture ? answer : answer || asked ? completeLecture(answer, source) : null;
      const parsed = lectureDraft.omit({ selected: true }).nullable().parse(filled);
      return { lecture: parsed && { ...parsed, selected: lecture?.selected ?? true } };
    },
  },
  problem: {
    key: "problems",
    keywords: ["문제", "문항", "기출", "퀴즈", "빈칸", "답"],
    example: "문제와 답 나누기",
    prompt: "unless the command asks to change the wording, copy each problem sentence as written in the source, without its list number, and keep every () blank. For blanks use literal () and assign one array item of blankAnswers per blank in order. Unknown answers stay empty. Maximum 30 problems. Copy every answer the source gives into answer or blankAnswers; leave them empty only when the source gives none.",
    output: z.array(z.object({ problem: z.string(), answer: z.string(), blankAnswers: z.array(z.string()) })),
    input: ({ problems }) => problems.map(({ problem, answer, blankAnswers }) => ({ problem, answer, blankAnswers })),
    apply: (raw, { problems }) => {
      const known = new Set(problems.map((entry) => problemKey(entry.problem)));
      // 지금 초안에 없는 새 문장만 다듬는다. 원문에서 따라온 목록 번호를 떼고, 띄어 쓴 ( )는 앱의 빈칸 표기 ()로 붙인다.
      const tidy = (text: string) => known.has(problemKey(text)) ? text
        : text.replace(/^\d+[.)](?!\d)\s*/, "").replace(/\(\s+\)/g, "()") || text;
      // 모델이 덤으로 붙인 빈 항목(담긴 내용 없음)은 버린다.
      const filled = Array.isArray(raw) ? raw.filter((item) =>
        [item?.problem, item?.answer, ...[item?.blankAnswers].flat()].some((value) => String(value ?? "").trim())) : raw;
      const parsed = z.array(fieldsSchema).max(30).parse(filled).map((item) => settleAnswers({ ...item, problem: tidy(item.problem) }));
      if (!parsed.every(validAnswers)) throw new Error("빈칸 수와 답 개수를 맞춰 주세요.");
      return { problems: parsed.map((problem) => {
        const previous = problems.find((entry) => problemKey(entry.problem) === problemKey(problem.problem));
        return { ...problem, existingId: previous?.existingId, selected: previous?.selected ?? true };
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
    prompt: "list glossary terms found in the source. word is the term as written, one line, at most 80 characters. definition is the meaning stated in the source; leave it empty when the source gives none. Do not repeat a term. Maximum 30 terms.",
    output: z.array(z.object({ word: z.string(), definition: z.string() })),
    input: ({ terms }) => terms.map(({ word, definition }) => ({ word, definition })),
    apply: (raw, { terms }) => {
      const parsed = z.array(termDraft.omit({ selected: true })).max(termLimit).parse(raw);
      return { terms: uniqueTerms(parsed).map((term) => {
        const previous = terms.find((entry) => termKey(entry.word.trim()) === termKey(term.word));
        return { ...term, selected: previous?.selected ?? true };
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

// @MX:NOTE: [AUTO] 모델을 부르지 않고 요청 낱말 → 지금 초안에 있는 칸 → 원문의 문제·답 표기 순서로 고른다. 그래도 가려낼 수 없으면 전부 고르고, 시험을 고르면 문제도 고른다.
export function selectModules(command: string, source: string, parts: Parts): ModuleId[] {
  const picked = new Set(moduleIds.filter((id) => mentions(command, id)));
  if (!picked.size) {
    for (const id of moduleIds) if (isFilled(parts, id)) picked.add(id);
  }
  if (!picked.size && /^[ \t]*문제[ \t]*[:：]/m.test(source) && /^[ \t]*(?:답|정답)[ \t]*[:：]/m.test(source)) picked.add("problem");
  if (!picked.size) return moduleIds;
  if (picked.has("exam")) picked.add("problem");
  return moduleIds.filter((id) => picked.has(id));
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
