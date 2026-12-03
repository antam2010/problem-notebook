// 도우미 창의 화면 상태와 파생값을 모은 순수 모듈이다. React·Next·DOM을 가져오지 않아 vitest로 바로 시험한다.
import { hasEmptyAnswers, problemKey, requestLabels, type Draft, type Proposal, type RequestKind } from "./assistant-model";
import { termKey } from "./glossary-model";
import { blankCount, blankLimit } from "./note";

export type Mode = { ai: boolean; vision: boolean };
// 이 화면이 지금 직접 기다리는 요청이다. 서버 작업(job)이 도는 중인 것과는 따로 센다.
export type Activity = "organize" | "commit" | null;
export type ProblemItem = Proposal["problems"][number];
export type TermItem = Proposal["terms"][number];
export type LectureItem = NonNullable<Proposal["lecture"]>;
export type ExamItem = NonNullable<Proposal["exam"]>;
type Receipt = NonNullable<Draft["receipt"]>;

const aiDownReason = "AI가 응답하지 않아요. 연결을 확인한 뒤 다시 시도해 주세요.";
const ruleModeBlock = "기본 정리 모드에서는 다시 요청을 쓸 수 없어요. 항목을 펼쳐 직접 고쳐 주세요.";
export const badgeText = { ai: "AI가 채움", known: "이미 있는 용어", check: "확인 필요" } as const;

// ---------------------------------------------------------------------------------------------------------------------
// 옛 화면이 인라인으로 계산하던 값. 동작은 그대로이고 특성 시험이 고정한다.
// ---------------------------------------------------------------------------------------------------------------------

export const isPending = (draft: Pick<Draft, "job"> | null) => draft?.job?.state === "queued" || draft?.job?.state === "running";

// 요청이 오가는 중이거나 작업이 도는 중이거나 이미 저장한 대화는 입력을 잠근다.
export const isLocked = (draft: Pick<Draft, "job" | "receipt"> | null, busy: boolean) => busy || isPending(draft) || !!draft?.receipt;

// 시험은 고르는 항목이 아니라서 세지 않는다.
export function selectedCount(proposal: Proposal) {
  return proposal.problems.filter((item) => item.selected).length + Number(!!proposal.lecture?.selected) +
    proposal.terms.filter((item) => item.selected).length;
}

export const knownWordSet = (terms: { word: string }[]) => new Set(terms.map((term) => termKey(term.word)));

// 같은 문제 키를 가진 기존 문제는 먼저 나온 것 하나만 후보로 둔다.
export function matchingNotes<T extends { problem: string }>(notes: T[]) {
  const found = new Map<string, T>();
  for (const note of notes) {
    const key = problemKey(note.problem);
    if (!found.has(key)) found.set(key, note);
  }
  return found;
}

// 용어사전 쪽 낱말은 자르지 않고 키로 바꾸고, 초안 쪽 낱말만 비교 전에 자른다.
export const termKnown = (item: TermItem, known: ReadonlySet<string>) => known.has(termKey(item.word.trim()));
export const termBlank = (item: TermItem) => !item.definition.trim();
// 빈칸 문제는 빈칸 답이 하나라도 비면 답이 없는 것이다. 본문에 빈칸이 있는데 빈칸 답 목록이 비어 있으면 [].every가 참이라 없는 것으로 보지 않는다(기존 동작).
export const answerMissing = (item: ProblemItem) => blankCount(item.problem) ? !item.blankAnswers.every(Boolean) : !item.answer;
export const hasCandidate = (item: ProblemItem, matching: ReadonlyMap<string, unknown>) => matching.has(problemKey(item.problem));

// 일괄 저장을 막는 이유를 정해진 순서로 하나만 돌려준다. 앞의 둘 가운데 시험 제목과 서버 저장 여부는 옛 화면도 막던 조건이다.
export function commitReason(draft: Draft): string | null {
  const { proposal } = draft;
  if (selectedCount(proposal) === 0) return "저장할 항목을 하나 이상 골라 주세요.";
  if (!draft.revision) return "초안을 먼저 임시 저장해 주세요.";
  if (proposal.exam && !proposal.exam.title.trim()) return "시험 제목을 적어 주세요.";
  if (proposal.terms.some((item) => item.selected && termBlank(item))) return "뜻이 비어 있는 용어가 있어요. 뜻을 적거나 선택을 해제해 주세요.";
  return null;
}

// 임시 저장은 서버에 없거나 바뀐 내용이 있고, 저장할 것(원문·사진·찾은 항목)이 있을 때만 켠다.
// 옛 화면은 원문이나 사진만 봤고, 찾은 항목만 고친 대화도 저장할 수 있게 항목을 더했다.
export const canSave = (draft: Draft, dirty: boolean) =>
  (dirty || !draft.revision) && !!(draft.source.trim() || draft.image || countItems(draft.proposal).found);

// 아무것도 없는 새 대화는 지울 것이 없다. 서버에 저장했거나 적은 것이 있으면 지울 수 있다.
export const canDelete = (draft: Draft, dirty: boolean) => !!(draft.revision || dirty || draft.source || draft.messages.length);

// ---------------------------------------------------------------------------------------------------------------------
// AI가 채운 값 읽기와 고치기
// ---------------------------------------------------------------------------------------------------------------------

// 표시는 === true로만 읽는다. 표시 칸이 없거나 길이가 어긋난 낡은 초안도 꺼진 값으로 본다.
// 값이 비어 있으면 표시가 켜져 있어도 채운 값으로 치지 않는다. 빈 값에는 배지를 달지 않는다.
export const definitionFilled = (item: TermItem) => item.aiDefinition === true && !!item.definition.trim();
export const answerFilled = (item: ProblemItem) => item.aiAnswer === true && !!item.answer.trim();
export const blankFilled = (item: ProblemItem, index: number) => item.aiBlankAnswers?.[index] === true && !!item.blankAnswers[index]?.trim();
const problemFilled = (item: ProblemItem) => answerFilled(item) || item.blankAnswers.some((_, index) => blankFilled(item, index));

const mapAt = <T>(items: T[], index: number, change: (item: T) => T) => items.map((item, i) => i === index ? change(item) : item);

// @MX:NOTE: [AUTO] 표시는 "AI가 채운 그 값이 아직 그대로 있다"는 뜻이다. 값을 직접 고치는 길은 모두 아래 고치기 함수를 지나며 해당 표시를 끈다.
// 낱말이나 선택처럼 값이 아닌 칸을 바꾸는 patch*는 표시를 건드리지 않고, 타입으로도 값 칸을 받지 않아 표시를 우회할 수 없다.
export const editTermDefinition = (proposal: Proposal, index: number, definition: string): Proposal =>
  ({ ...proposal, terms: mapAt(proposal.terms, index, (item) => ({ ...item, definition, aiDefinition: false })) });

export const editProblemAnswer = (proposal: Proposal, index: number, answer: string): Proposal =>
  ({ ...proposal, problems: mapAt(proposal.problems, index, (item) => ({ ...item, answer, aiAnswer: false })) });

// 고친 빈칸의 표시만 끄고 나머지 빈칸은 둔다. 표시 목록은 빈칸 답 길이에 맞춰 새로 만든다.
export const editBlankAnswer = (proposal: Proposal, index: number, blank: number, value: string): Proposal =>
  ({ ...proposal, problems: mapAt(proposal.problems, index, (item) => ({
    ...item,
    blankAnswers: item.blankAnswers.map((old, n) => n === blank ? value : old),
    aiBlankAnswers: item.blankAnswers.map((_, n) => n !== blank && item.aiBlankAnswers?.[n] === true),
  })) });

// 문제 본문을 고치면 빈칸 답을 다시 맞춘다. 빈칸 수가 그대로일 때만 쓴 답과 표시를 남기고, 바뀌면 답을 모두 비우며 표시도 함께 끈다.
// 빈칸이 생기면 일반 답은 비우므로 그 표시도 끈다. 빈칸이 100개를 넘으면 100칸까지만 만든다.
export function editProblemText(proposal: Proposal, index: number, problem: string): Proposal {
  return { ...proposal, problems: mapAt(proposal.problems, index, (item) => {
    const blanks = Math.min(blankLimit, blankCount(problem));
    const same = blankCount(item.problem) === blanks;
    return {
      ...item, problem,
      answer: blanks ? "" : item.answer,
      aiAnswer: blanks ? false : item.aiAnswer,
      blankAnswers: Array.from({ length: blanks }, (_, n) => same ? item.blankAnswers[n] ?? "" : ""),
      aiBlankAnswers: Array.from({ length: blanks }, (_, n) => same && item.aiBlankAnswers?.[n] === true),
    };
  }) };
}

export const patchTerm = (proposal: Proposal, index: number, patch: Partial<Pick<TermItem, "word" | "selected">>): Proposal =>
  ({ ...proposal, terms: mapAt(proposal.terms, index, (item) => ({ ...item, ...patch })) });

export const patchProblem = (proposal: Proposal, index: number, patch: Partial<Pick<ProblemItem, "selected" | "existingId">>): Proposal =>
  ({ ...proposal, problems: mapAt(proposal.problems, index, (item) => ({ ...item, ...patch })) });

export const patchLecture = (proposal: Proposal, patch: Partial<LectureItem>): Proposal =>
  proposal.lecture ? { ...proposal, lecture: { ...proposal.lecture, ...patch } } : proposal;

export const patchExam = (proposal: Proposal, patch: Partial<ExamItem>): Proposal =>
  proposal.exam ? { ...proposal, exam: { ...proposal.exam, ...patch } } : proposal;

// 시험 연결 선택 값: 기존 시험이면 그 아이디, 새 시험이면 "new", 연결 안 함이면 "". 날짜는 호출하는 쪽이 오늘 날짜로 넘긴다.
export const examChoice = (exam: Proposal["exam"]) => exam?.existingId ?? (exam ? "new" : "");

export function chooseExam(choice: string, exams: { id: string; title: string; date: string }[], today: string): Proposal["exam"] {
  const existing = exams.find((item) => item.id === choice);
  return existing ? { existingId: existing.id, title: existing.title, date: existing.date } : choice === "new" ? { title: "", date: today } : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// 배지와 행 요약
// ---------------------------------------------------------------------------------------------------------------------

export const termBadges = (item: TermItem, known: ReadonlySet<string>): string[] => [
  ...(definitionFilled(item) ? [badgeText.ai] : []),
  ...(termKnown(item, known) ? [badgeText.known] : []),
  ...(item.selected && termBlank(item) ? [badgeText.check] : []),
];

export const problemBadges = (item: ProblemItem, matching: ReadonlyMap<string, unknown>): string[] => [
  ...(problemFilled(item) ? [badgeText.ai] : []),
  ...(item.selected && !item.existingId && (answerMissing(item) || hasCandidate(item, matching)) ? [badgeText.check] : []),
];

export const examBadges = (exam: ExamItem): string[] => exam.title.trim() ? [] : [badgeText.check];

// 한 줄 요약은 글자(코드 포인트) 단위로 줄인다. 이모지를 반으로 쪼개지 않는다.
const clip = (text: string, limit = 60) => {
  const chars = Array.from(text);
  return chars.length > limit ? `${chars.slice(0, limit).join("")}…` : text;
};

export const lectureSummary = (item: LectureItem) => clip(item.title.trim()) || "제목 없음";

export function termSummary(item: TermItem) {
  const word = item.word.trim() || "용어 없음";
  const definition = item.definition.trim();
  return clip(definition ? `${word} — ${definition}` : word);
}

export const problemSummary = (item: ProblemItem) => clip(item.problem.split("\n", 1)[0].trim()) || "내용 없음";

export const examSummary = (exam: ExamItem) => `${clip(exam.title.trim()) || "제목 없음"} · ${exam.date}`;

// ---------------------------------------------------------------------------------------------------------------------
// 다시 요청 메뉴
// ---------------------------------------------------------------------------------------------------------------------

export type MenuItem = { kind: Exclude<RequestKind, "organize">; label: string; description: string; reason: string | null };
export type Menu = { blocked: string | null; items: MenuItem[] };

// 항목은 네 개로 고정이다. 규칙 모드나 AI 꺼짐이면 메뉴 전체를 막고, 채울 빈 답이 없으면 문제 답 채우기만 막는다.
export function requestMenu({ proposal, mode, aiDown }: { proposal: Proposal; mode: Mode; aiDown: boolean }): Menu {
  return {
    blocked: !mode.ai ? ruleModeBlock : aiDown ? aiDownReason : null,
    items: [
      { kind: "terms", label: requestLabels.terms, description: "용어와 뜻만 새로 만들어요", reason: null },
      { kind: "answers", label: requestLabels.answers, description: "비어 있는 답만 채워요", reason: hasEmptyAnswers(proposal) ? null : "채울 빈 답이 없어요." },
      { kind: "lecture", label: requestLabels.lecture, description: "강의 노트만 새로 만들어요", reason: null },
      { kind: "custom", label: "직접 입력", description: "하고 싶은 일을 직접 적어요", reason: null },
    ],
  };
}

export const customRequestReason = (command: string) => command.trim() ? null : "요청 내용을 적어 주세요.";

// ---------------------------------------------------------------------------------------------------------------------
// 화면 상태
// ---------------------------------------------------------------------------------------------------------------------

export type Counts = { lecture: number; exam: number; terms: number; problems: number; found: number; selected: number; aiFilled: number };

export function countItems(proposal: Proposal): Counts {
  const lecture = proposal.lecture ? 1 : 0;
  const exam = proposal.exam ? 1 : 0;
  const terms = proposal.terms.length;
  const problems = proposal.problems.length;
  const aiFilled = proposal.terms.filter(definitionFilled).length + proposal.problems.reduce((sum, item) =>
    sum + Number(answerFilled(item)) + item.blankAnswers.filter((_, index) => blankFilled(item, index)).length, 0);
  return { lecture, exam, terms, problems, found: lecture + exam + terms + problems, selected: selectedCount(proposal), aiFilled };
}

export type ViewState = "saved" | "working" | "result" | "failed" | "aiDown" | "photoOnly" | "empty" | "input";
export type PrimaryAction = "new" | "commit" | "retry" | "recheck" | "focusSource" | "organize";
export type Primary = { action: PrimaryAction; label: string; reason: string | null };
export type Notice = { text: string; action: "retry" | "recheck"; label: string; reason: string | null };
export type View = {
  state: ViewState;
  headline: string;
  supporting: string;
  // 상태마다 하나뿐이다. 작업 중에는 없다. reason이 있으면 버튼을 막고 그 이유를 글로 보여 준다.
  primary: Primary | null;
  // 결과를 보여 주는 중에 생긴 실패나 AI 꺼짐을 알리고 다시 시도하는 길을 준다.
  notice: Notice | null;
  counts: Counts;
  // 도우미가 마지막으로 남긴 한 줄이다. 결과와 빈 결과에서만 채운다.
  note: string;
  // 원문 칸: 직접 고침 / 접어 둔 채 고칠 수 있음 / 없음.
  source: "edit" | "fold" | "none";
};

const lastReply = (messages: Draft["messages"]) => messages.findLast((item) => item.role === "assistant")?.content ?? "";

export function savedSummary(receipt: Receipt) {
  const saved = [
    receipt.lecture && "강의 노트 1개", receipt.problems > 0 && `문제 ${receipt.problems}개`, !!receipt.terms && `용어 ${receipt.terms}개`,
  ].filter(Boolean).join(", ");
  const skipped = receipt.skippedTerms ? ` 이미 있는 용어 ${receipt.skippedTerms}개는 건너뛰었어요.` : "";
  return (saved ? `${saved}를 ${receipt.exams ? "저장하고 시험에 연결했어요." : "저장했어요."}` : "새로 저장한 항목은 없어요.") + skipped;
}

export const modeLabel = (mode: Mode, aiDown: boolean) => mode.ai ? aiDown ? "AI 꺼짐" : "로컬 LLM" : "기본 정리 모드";

// @MX:NOTE: [AUTO] 여덟 상태는 위에서부터 처음 맞는 것이 이긴다: 저장함 > 작업 중 > 결과 > 실패 > AI 꺼짐 > 사진만 > 빈 결과 > 입력.
// 결과가 있으면 실패와 AI 꺼짐은 상태를 바꾸지 않고 알림(notice)으로만 남아, 찾은 항목을 잃지 않고 저장하거나 다시 요청할 수 있다.
export function assistantView({ draft, mode, aiDown, activity }: { draft: Draft; mode: Mode; aiDown: boolean; activity: Activity }): View {
  const counts = countItems(draft.proposal);
  const down = mode.ai && aiDown;
  const failed = draft.job?.state === "failed";
  const retryText = draft.job?.error || "연결 상태를 확인한 뒤 다시 시도해 주세요.";
  const noSource = !draft.source.trim() && !draft.image ? "먼저 정리할 내용을 붙여넣어 주세요." : null;
  const base = { counts, notice: null, note: "", source: "edit" } as const;

  if (draft.receipt) {
    return { ...base, state: "saved", headline: "저장했어요", supporting: savedSummary(draft.receipt), source: "none",
      primary: { action: "new", label: "새로 정리하기", reason: null } };
  }
  if (activity || isPending(draft)) {
    return { ...base, state: "working", headline: activity === "commit" ? "저장하고 있어요" : "정리하고 있어요",
      supporting: "잠시만 기다려 주세요.", source: "none", primary: null };
  }
  if (counts.found > 0) {
    const notice: Notice | null = failed
      ? { text: retryText, action: "retry", label: "다시 시도", reason: down ? aiDownReason : null }
      : down ? { text: "AI가 응답하지 않아요. 연결 상태를 확인한 뒤 다시 확인해 주세요.", action: "recheck", label: "다시 확인", reason: null } : null;
    return { ...base, state: "result", headline: `${counts.found}개를 찾았어요`,
      supporting: counts.aiFilled ? `AI가 채운 값이 ${counts.aiFilled}개 있어요. 저장하기 전에 확인해 주세요.` : "저장할 항목을 골라 주세요.",
      primary: { action: "commit", label: `선택한 ${counts.selected}개 저장하기`, reason: commitReason(draft) },
      notice, note: lastReply(draft.messages), source: "fold" };
  }
  if (failed) {
    return { ...base, state: "failed", headline: "정리하지 못했어요", supporting: retryText,
      primary: { action: "retry", label: "다시 시도", reason: down ? aiDownReason : null } };
  }
  if (down) {
    return { ...base, state: "aiDown", headline: "AI가 응답하지 않아요", supporting: "연결 상태를 확인한 뒤 다시 확인해 주세요.",
      primary: { action: "recheck", label: "다시 확인", reason: null } };
  }
  if (!draft.source.trim() && draft.image && !mode.vision) {
    return { ...base, state: "photoOnly", headline: "사진만으로는 정리할 수 없어요",
      supporting: "사진 속 글자를 읽는 모델이 연결되어 있지 않아요. 사진 속 글자를 직접 입력해 주세요.",
      primary: { action: "focusSource", label: "글자 직접 입력하기", reason: null } };
  }
  if (draft.messages.some((item) => item.role === "assistant")) {
    return { ...base, state: "empty", headline: "정리할 내용을 찾지 못했어요",
      supporting: "원문을 고쳐서 다시 정리하거나, 하고 싶은 일을 직접 적어 보세요.",
      primary: { action: "organize", label: "다시 정리하기", reason: noSource }, note: lastReply(draft.messages) };
  }
  return { ...base, state: "input", headline: "정리할 내용을 붙여넣어 주세요",
    supporting: "필기나 문제를 통째로 붙여넣고 정리하기를 누르면, 강의 노트와 용어, 문제로 나눠 드려요.",
    primary: { action: "organize", label: "정리하기", reason: noSource } };
}

// ---------------------------------------------------------------------------------------------------------------------
// 요청 본문
// ---------------------------------------------------------------------------------------------------------------------

export const draftBody = (draft: Draft, action: "save" | "send" | "commit") =>
  ({ action, id: draft.id, revision: draft.revision, source: draft.source, image: draft.image, proposal: draft.proposal });

// 버튼 종류는 항상 명시한다. 요청 문구는 직접 입력(custom)일 때만 보내고 나머지 종류에는 있어도 무시한다.
export const sendBody = (draft: Draft, kind: RequestKind, command = "") =>
  ({ ...draftBody(draft, "send"), kind, ...(kind === "custom" ? { command: command.trim() } : {}) });
