import { draftAction, emptyDraft, hasEmptyAnswers, problemKey, readEditableProposal, readProposal, requestLabels, type Draft, type Proposal } from "../app/assistant-model";
import { termFields, termKey } from "../app/glossary-model";
import { idSchema } from "../app/study-model";
import { conflict, readBody, respond, unauthorized } from "./http";
import type { Store } from "./assistant-store";

type Result = { reply: string; proposal: Proposal };
type Dependencies = {
  user: () => Promise<{ userId: string } | null>;
  store: () => Store;
  generate: (draft: Draft, owner: string) => Promise<Result>;
  schedule: (task: () => Promise<void>) => Promise<void> | void;
  mode: () => { ai: boolean; vision: boolean };
  // AI 설정이 있을 때만 부른다. 로그인한 계정이 다음 작업에 쓸 모델까지 응답하는지 확인한다.
  // @MX:NOTE: [AUTO] 계정 id는 Node 런타임만 쓴다. Sites는 인자를 받지 않고 false를 돌려준다(runtime/sites/assistant.ts).
  // @MX:SPEC: SPEC-ASSIST-003
  available: (owner: string) => Promise<boolean>;
};

const invalid = (error = "입력 내용과 글자 수를 확인해 주세요.") => respond({ error }, 400);
const notFound = () => respond({ error: "대화 초안을 찾을 수 없어요." }, 404);
const isActive = (draft: Draft) => draft.job?.state === "queued" || draft.job?.state === "running";
const next = (draft: Draft, changes: Partial<Draft>): Draft => ({
  ...draft, ...changes, revision: draft.revision + 1, updatedAt: Date.now(),
});

export function assistantHandlers(deps: Dependencies) {
  async function run(store: Store, owner: string, id: string) {
    const current = await store.get(owner, id);
    if (!current?.job || !isActive(current) || current.job.lease > Date.now()) return;
    const active = next(current, { job: { ...current.job, state: "running", lease: Date.now() + 4 * 60_000 } });
    if (!await store.save(owner, active)) return;
    try {
      const result = await deps.generate(active, owner);
      // 모델이 새로 만든 칸은 generate가 이미 엄격하게 확인했다. 손대지 않은 편집 중 칸 때문에 실패하지 않게 저장 기준으로 확인한다.
      const proposal = readEditableProposal(result.proposal);
      const messages: Draft["messages"] = [...active.messages, { role: "assistant", content: result.reply.slice(0, 4000) }];
      await store.save(owner, next(active, { proposal, messages, job: null }));
    } catch (error) {
      console.error("Notebook assistant generation failed", error instanceof Error ? error.name : "UnknownError");
      await store.save(owner, next(active, { job: { ...active.job!, state: "failed", lease: 0,
        error: "초안을 만들지 못했어요. 연결 상태를 확인한 뒤 다시 시도해 주세요." } }));
    }
  }

  async function GET(request: Request) {
    const user = await deps.user();
    if (!user) return unauthorized();
    const { searchParams } = new URL(request.url);
    if (searchParams.has("status")) {
      const { ai } = deps.mode();
      return respond({ ai, up: ai && await deps.available(user.userId) });
    }
    const store = deps.store();
    const id = searchParams.get("id");
    if (!id) return respond({ drafts: await store.list(user.userId), ...deps.mode() });
    if (!idSchema.safeParse(id).success) return invalid();
    const draft = await store.get(user.userId, id);
    return draft ? respond({ draft }) : notFound();
  }

  async function POST(request: Request) {
    const user = await deps.user();
    if (!user) return unauthorized();
    const parsed = draftAction.safeParse(await readBody(request, 1600000));
    if (!parsed.success) return invalid();
    const item = parsed.data;
    const store = deps.store();
    const owner = user.userId;
    // owner 범위의 삭제라 다른 계정의 대화는 지울 수 없다. 진행 중인 작업이 있어도 지울 수 있고, 뒤늦게 끝난 작업은 저장 단계에서 버려진다.
    if (item.action === "delete") return await store.remove(owner, item.id) ? respond({ ok: true }) : notFound();
    const draft = await store.get(owner, item.id) ?? emptyDraft(item.id);

    if (item.action === "resume") {
      if (!draft.revision) return notFound();
      let current = draft;
      if (draft.job?.state === "failed") {
        current = next(draft, { job: { ...draft.job, state: "queued", lease: 0, error: undefined } });
        if (!await store.save(owner, current)) return conflict();
      }
      if (isActive(current) && current.job && current.job.lease <= Date.now()) {
        await deps.schedule(() => run(store, owner, current.id));
      }
      return respond({ draft: await store.get(owner, current.id) ?? current });
    }

    if (draft.receipt) return item.action === "commit" ? respond({ draft }) : invalid("저장한 대화예요. 새 대화를 시작해 주세요.");
    if (draft.revision !== item.revision || isActive(draft)) return conflict();
    const source = item.source;
    const image = item.image;
    const proposal = item.proposal;
    const changed = next(draft, { source, image, proposal });
    if (item.action === "commit") {
      if (!draft.revision) return notFound();
      const selected = proposal.problems.filter((problem) => problem.selected);
      const terms = proposal.terms.filter((term) => term.selected);
      let checked: Proposal;
      try {
        checked = readProposal({ ...proposal, problems: selected, lecture: proposal.lecture?.selected ? proposal.lecture : null, terms });
        // 용어사전에 넣으려면 뜻까지 있어야 한다.
        terms.forEach((term) => termFields.parse(term));
      } catch {
        return invalid("문제 본문과 빈칸별 답, 강의 제목, 시험 이름과 날짜, 용어와 뜻을 확인해 주세요.");
      }
      if (!selected.length && !proposal.lecture?.selected && !terms.length) return invalid("저장할 항목을 선택해 주세요.");
      if (proposal.exam && !selected.length) return invalid("시험에 연결할 문제를 선택해 주세요.");
      if (!proposal.exam && selected.some((problem) => problem.existingId)) {
        return invalid("기존 문제를 다시 사용하려면 연결할 시험을 선택해 주세요.");
      }
      if (new Set(selected.map((problem) => problem.existingId ?? problemKey(problem.problem))).size !== selected.length) {
        return invalid("같은 문제가 두 번 선택됐어요. 항목을 확인해 주세요.");
      }
      if (new Set(checked.terms.map((term) => termKey(term.word))).size !== checked.terms.length) {
        return invalid("같은 용어가 두 번 선택됐어요. 항목을 확인해 주세요.");
      }
      try {
        return respond({ draft: await store.commit(owner, { ...changed, proposal: checked, job: null }) });
      } catch (error) {
        console.error("Notebook assistant commit failed", error instanceof Error ? error.name : "UnknownError");
        const updated = await store.get(owner, item.id);
        if (updated?.receipt) return respond({ draft: updated });
        return respond({ error: "일괄 저장에 실패했어요. 시험 문제 수, 기존 문제 연결, 이미 있는 용어 또는 최신 초안을 확인해 주세요." }, 409);
      }
    }

    if (item.action === "send") {
      // 종류가 없으면 요청 문구로 만드는 직접 입력이다. 버튼 종류는 문구를 쓰지 않아 있어도 무시한다.
      const kind = item.kind ?? "custom";
      const command = item.command ?? "";
      if (kind === "custom" && !command) return invalid("요청 내용을 적어 주세요.");
      if (kind === "answers" && !hasEmptyAnswers(proposal)) return invalid("채울 빈 답이 없어요.");
      if (image && !source.trim() && !deps.mode().vision) return invalid("이 환경에서는 사진의 글자를 직접 옮겨 원문에 넣어 주세요.");
      if (!source.trim() && !image && !draft.messages.length) return invalid("원문이나 사진을 먼저 추가해 주세요.");
      if (draft.messages.length >= 60) return invalid("대화가 길어졌어요. 초안을 저장하거나 새 대화를 시작해 주세요.");
      // 대화 기록에는 누른 버튼 이름이나 직접 쓴 문구가 남고, 종류는 작업과 함께 저장해 이어서 시도할 때도 같은 종류로 만든다.
      changed.messages = [...draft.messages, { role: "user", content: kind === "custom" ? command : requestLabels[kind] }];
      changed.job = { token: crypto.randomUUID(), state: "queued", lease: 0, kind };
    }
    if (!await store.save(owner, changed)) return conflict();
    if (item.action === "send") await deps.schedule(() => run(store, owner, changed.id));
    return respond({ draft: await store.get(owner, changed.id) ?? changed });
  }

  return { GET, POST };
}
