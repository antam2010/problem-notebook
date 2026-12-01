"use client";

import { BookA, BookOpen, Camera, Check, ClipboardList, FileText, Plus, Send, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { emptyDraft, emptyProposal, problemKey, sourceLimit, type Draft, type DraftSummary, type Proposal } from "./assistant-model";
import { apiRequest, RequestError } from "./api-client";
import { moduleIds, modules } from "./assistant-modules";
import { termKey, type Term } from "./glossary-model";
import { blankCount, titleOf, type Note } from "./note";
import type { Study } from "./study-model";

const suggestions = moduleIds.map((id) => modules[id].example);
const pending = (draft: Draft | null) => draft?.job?.state === "queued" || draft?.job?.state === "running";
const messageOf = (error: unknown) => error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.";
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());

export function AssistantResume() {
  const [draft, setDraft] = useState<DraftSummary>();
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void apiRequest<{ drafts: DraftSummary[] }>("assistant").then(({ drafts }) => {
        if (active) setDraft(drafts.find((item) => item.status !== "저장 완료"));
      }).catch(() => {});
    };
    refresh();
    window.addEventListener("assistant-updated", refresh);
    return () => { active = false; window.removeEventListener("assistant-updated", refresh); };
  }, []);
  if (!draft) return null;
  return <button type="button" className="sheep-resume" onClick={() =>
    window.dispatchEvent(new CustomEvent("assistant-open", { detail: draft.id }))}>
    <img src="/study-sheep.webp" alt="" width={35} height={35} />
    <span><strong>이어서 작업</strong><span>{draft.title}</span></span>
    <small>{draft.status}</small>
  </button>;
}

export default function StudyAssistant() {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const operation = useRef(false);
  const [opened, setOpened] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [exams, setExams] = useState<Study["exams"]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [mode, setMode] = useState({ ai: false, vision: false });
  const [aiDown, setAiDown] = useState(false);
  const [command, setCommand] = useState("");
  const [tab, setTab] = useState<"chat" | "draft">("chat");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [exampleOpen, setExampleOpen] = useState(false);
  const headingId = useId();
  const sourceId = useId();
  const commandId = useId();

  function show() {
    if (!dialog.current?.open) dialog.current?.showModal();
    setOpened(true);
  }

  function accept(value: Draft) {
    setDraft(value);
    setDirty(false);
  }

  function announceUpdate() {
    window.dispatchEvent(new Event("assistant-updated"));
  }

  async function resources() {
    const [saved, savedNotes, study, glossary] = await Promise.all([
      apiRequest<{ drafts: DraftSummary[]; ai: boolean; vision: boolean }>("assistant"),
      apiRequest<{ notes: Note[] }>("notes"),
      apiRequest<Study>("study"),
      apiRequest<{ terms: Term[] }>("glossary"),
    ]);
    setDrafts(saved.drafts);
    setMode({ ai: saved.ai, vision: saved.vision });
    setNotes(savedNotes.notes);
    setExams(study.exams);
    setTerms(glossary.terms);
    return saved.drafts;
  }

  async function open(id?: string) {
    show();
    const version = ++request.current;
    setBusy(true);
    setError("");
    try {
      if (id && draft?.id === id) return;
      if (dirty && draft) {
        const { draft: saved } = await apiRequest<{ draft: Draft }>("assistant", "POST", {
          action: "save", id: draft.id, revision: draft.revision, source: draft.source, image: draft.image, proposal: draft.proposal,
        });
        accept(saved);
        announceUpdate();
      }
      const list = await resources();
      const selected = id || draft?.id || list.find((item) => item.status !== "저장 완료")?.id;
      if (!selected || (selected === draft?.id && !draft.revision)) {
        if (!draft) accept(emptyDraft(crypto.randomUUID()));
        return;
      }
      const result = await apiRequest<{ draft: Draft }>(`assistant?id=${selected}`);
      if (version !== request.current) return;
      accept(result.draft);
      if (id) { setCommand(""); setStatus(""); setTab("chat"); }
    } catch (err) {
      if (version === request.current) setError(messageOf(err));
    } finally {
      if (version === request.current) setBusy(false);
    }
  }

  useEffect(() => {
    const listener = (event: Event) => { if (!busy) void open((event as CustomEvent<string>).detail); };
    window.addEventListener("assistant-open", listener);
    return () => window.removeEventListener("assistant-open", listener);
  });

  useEffect(() => {
    if (!opened || !draft || !pending(draft)) return;
    let current = true;
    let running = false;
    const poll = async () => {
      if (running) return;
      running = true;
      try {
        let result = await apiRequest<{ draft: Draft }>(`assistant?id=${draft.id}`);
        const job = result.draft.job;
        if (job && pending(result.draft) && job.lease <= Date.now()) {
          result = await apiRequest<{ draft: Draft }>("assistant", "POST", { action: "resume", id: draft.id });
        }
        if (current && result.draft.revision !== draft.revision) {
          accept(result.draft);
          setError("");
          if (!pending(result.draft)) {
            const { lecture, problems, terms: drafted } = result.draft.proposal;
            if (!result.draft.job && (problems.length || lecture || drafted.length)) setTab("draft");
            announceUpdate();
          }
        }
      } catch (err) {
        if (current) setError(messageOf(err));
      } finally {
        running = false;
      }
    };
    const timer = window.setInterval(() => void poll(), 2300);
    return () => { current = false; window.clearInterval(timer); };
  }, [opened, draft]);

  // AI 서버에 연결할 수 없으면 AI 요청만 막는다. 원문 저장과 초안 수정·저장은 그대로 된다.
  useEffect(() => {
    if (!opened) return;
    let current = true;
    const check = () => void apiRequest<{ ai: boolean; up: boolean }>("assistant?status")
      .then(({ ai, up }) => { if (current) setAiDown(ai && !up); })
      .catch(() => {});
    check();
    const timer = window.setInterval(check, 60_000);
    return () => { current = false; window.clearInterval(timer); };
  }, [opened]);

  function edit(patch: Partial<Draft>) {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
    setDirty(true);
    setError("");
    setStatus("");
  }

  function editProposal(proposal: Proposal) { edit({ proposal }); }

  async function submit(action: "save" | "send" | "commit" | "resume", snapshot = draft) {
    if (!snapshot || operation.current) return false;
    operation.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const data = action === "resume" ? { action, id: snapshot.id } : {
        action, id: snapshot.id, revision: snapshot.revision, source: snapshot.source, image: snapshot.image,
        proposal: snapshot.proposal, ...(action === "send" && { command: command.trim() }),
      };
      const { draft: result } = await apiRequest<{ draft: Draft }>("assistant", "POST", data);
      accept(result);
      announceUpdate();
      if (action === "send") {
        setCommand("");
        if (!pending(result) && !result.job) setTab("draft");
      }
      if (action === "save") setStatus("초안을 서버에 저장했어요. 다른 기기에서 이어서 열 수 있어요.");
      if (action === "commit") {
        window.dispatchEvent(new Event("assistant-committed"));
        setStatus("선택한 항목을 저장했어요.");
      }
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function startNew() {
    if (draft && dirty && !await submit("save", draft)) return;
    accept(emptyDraft(crypto.randomUUID()));
    setCommand("");
    setError("");
    setStatus("");
    setTab("chat");
    void resources().catch((err) => setError(messageOf(err)));
  }

  // 대화와 등록 초안만 지운다. 일괄 저장으로 이미 만든 문제·강의·시험·용어는 그대로 남는다.
  async function removeDraft() {
    if (!draft || operation.current) return;
    const saved = draft.revision > 0;
    const message = saved
      ? `${pending(draft) ? "초안을 만드는 중이에요. " : ""}이 대화를 삭제할까요? 대화와 등록 초안만 지워지고, 이미 저장한 문제·강의·시험·용어는 그대로 있어요.`
      : "작성 중인 내용을 지울까요? 아직 저장하지 않은 대화예요.";
    if (!window.confirm(message)) return;
    operation.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      try {
        if (saved) await apiRequest("assistant", "POST", { action: "delete", id: draft.id });
      } catch (err) {
        // 다른 화면에서 이미 지웠다면 같은 결과다.
        if (!(err instanceof RequestError && err.status === 404)) throw err;
      }
      accept(emptyDraft(crypto.randomUUID()));
      setCommand("");
      setTab("chat");
      announceUpdate();
      await resources().catch(() => {});
      setStatus("대화를 삭제했어요.");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  async function attach(file?: File) {
    if (!file || !draft) return;
    if (!/^image\/(?:jpeg|png|webp)$/.test(file.type) || file.size > 20000000) {
      setError("20MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.");
      return;
    }
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      const bitmap = await createImageBitmap(file);
      let image = "";
      try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("사진을 열 수 없어요.");
        for (const maxSize of [1800, 1300, 1000]) {
          const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          context.fillStyle = "#fff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          image = canvas.toDataURL("image/jpeg", 0.85);
          if (image.length <= 1200000) break;
        }
      } finally { bitmap.close(); }
      if (image.length > 1200000) throw new Error("사진 용량을 줄일 수 없어요.");
      edit({ image });
    } catch (err) { setError(messageOf(err)); }
    finally { operation.current = false; setBusy(false); }
  }

  function close() {
    if (busy || operation.current) return;
    dialog.current?.close();
    if (dirty && draft && !pending(draft) && !draft.receipt) {
      void submit("save").then((saved) => { if (!saved) show(); });
    }
  }

  const proposal = draft?.proposal ?? emptyProposal;
  const locked = busy || pending(draft) || !!draft?.receipt;
  const selectedTerms = proposal.terms.filter((item) => item.selected);
  const selectedCount = proposal.problems.filter((item) => item.selected).length + Number(!!proposal.lecture?.selected) + selectedTerms.length;
  const knownWords = new Set(terms.map((term) => termKey(term.word)));
  const knownTerms = selectedTerms.filter((item) => knownWords.has(termKey(item.word.trim()))).length;
  const blankTerms = selectedTerms.filter((item) => !item.definition.trim()).length;
  const hasItems = !!(proposal.lecture || proposal.problems.length || proposal.terms.length);
  const matchingNotes = new Map<string, Note>();
  for (const note of notes) {
    const key = problemKey(note.problem);
    if (!matchingNotes.has(key)) matchingNotes.set(key, note);
  }
  const uncertain = proposal.problems.filter((item) => item.selected && !item.existingId &&
    (blankCount(item.problem) ? !item.blankAnswers.every(Boolean) : !item.answer)).length;
  const possibleMatches = proposal.problems.filter((item) => item.selected && !item.existingId && matchingNotes.has(problemKey(item.problem))).length;

  return <>
    <button type="button" className="sheep-launcher" aria-haspopup="dialog" onClick={() => { if (!busy) void open(); }}>
      <img src="/study-sheep.webp" alt="" width={50} height={50} /><span>도움받기</span>
    </button>
    <dialog ref={dialog} className="sheep-drawer" aria-labelledby={headingId}
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClose={() => setOpened(false)}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="sheep-panel">
        <header className="sheep-header">
          <div className="sheep-header-title">
            <img src="/study-sheep.webp" alt="" width={42} height={42} />
            <div><h2 id={headingId}>AI 학습 도우미</h2><small>{mode.ai ? aiDown ? "AI 꺼짐" : "로컬 LLM" : "기본 정리 모드"}</small></div>
          </div>
          <div className="sheep-header-actions">
            <button type="button" className="secondary" disabled={busy} onClick={() => void startNew()}><Plus size={16} />새 대화</button>
            <button type="button" className="icon-button" autoFocus aria-label="도우미 닫기" disabled={busy} onClick={close}><X size={21} /></button>
          </div>
        </header>
        <div className="sheep-toolbar">
          <div className="sheep-pick">
            <label>대화 <select value={draft?.revision ? draft.id : ""} disabled={busy} onChange={(event) => { if (event.target.value) void open(event.target.value); }}>
              <option value="">새 대화 선택</option>
              {draft?.revision && !drafts.some((item) => item.id === draft.id) && <option value={draft.id}>현재 대화</option>}
              {drafts.map((item) => <option value={item.id} key={item.id}>{item.title} · {item.status}</option>)}
            </select></label>
            <button type="button" className="icon-button danger" aria-label="이 대화 삭제" title="이 대화 삭제"
              disabled={busy || !draft || (!draft.revision && !dirty && !draft.source && !draft.messages.length)}
              onClick={() => void removeDraft()}><Trash2 size={18} /></button>
          </div>
          <div className="sheep-tabs" role="group" aria-label="도우미 화면">
            <button className="secondary" type="button" aria-pressed={tab === "chat"} onClick={() => setTab("chat")}>채팅</button>
            <button className="secondary" type="button" aria-pressed={tab === "draft"} onClick={() => setTab("draft")}>등록 초안</button>
          </div>
        </div>
        {(status || error || draft?.job?.error || pending(draft)) && <div className="sheep-status" role={error ? "alert" : "status"}>
          {error || draft?.job?.error || (pending(draft) ? "초안 만드는 중이에요. 패널을 닫아도 작업을 이어갈 수 있어요." : status)}
          {draft?.job?.state === "failed" && <button className="secondary" type="button" disabled={busy || aiDown}
            onClick={() => void submit("resume")}>다시 시도</button>}
        </div>}
        {aiDown && <div className="sheep-status" role="status">AI 서버에 연결할 수 없어 AI 요청을 막았어요. 원문 저장과 초안 수정·저장은 할 수 있고, 1분마다 다시 확인해요.</div>}
        {!draft && !busy && error && <button className="secondary sheep-retry" type="button" onClick={() => void open()}>다시 불러오기</button>}
        {draft && <div className="sheep-columns" data-tab={tab}>
          <section className="sheep-body sheep-chat" aria-label="원문과 대화">
            <fieldset disabled={locked}>
              <label htmlFor={sourceId}>원문</label>
              <textarea id={sourceId} rows={5} value={draft.source} maxLength={sourceLimit}
                placeholder="메모나 시험 문제를 한 번에 붙여넣으세요." onChange={(event) => edit({ source: event.target.value })} />
              <div className="sheep-inline">
                <label className="secondary sheep-file"><Camera size={16} />사진 첨부
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                    void attach(event.target.files?.[0]); event.target.value = "";
                  }} /></label>
                <label className="secondary sheep-file sheep-camera"><Camera size={16} />촬영
                  <input type="file" accept="image/*" capture="environment" onChange={(event) => {
                    void attach(event.target.files?.[0]); event.target.value = "";
                  }} /></label>
                <button className="secondary" type="button" disabled={!dirty && !!draft.revision || !draft.source.trim() && !draft.image}
                  onClick={() => void submit("save")}>{hasItems ? "초안 저장" : "원문만 저장"}</button>
              </div>
              {!mode.vision && draft.image && <small>사진을 보관하고, 글자는 원문에 직접 입력할 수 있어요.</small>}
              {/* eslint-disable-next-line @next/next/no-img-element -- canvas가 만든 data: 주소라 next/image로 최적화할 수 없다 */}
              {draft.image && <div className="sheep-picture"><img src={draft.image} alt="첨부한 원문 사진" />
                <button className="icon-button" type="button" aria-label="사진 빼기" onClick={() => edit({ image: null })}><X size={17} /></button></div>}
            </fieldset>
            <div className="sheep-messages" role="log" aria-label="대화 내용">
              {draft.messages.length === 0 && <div className="sheep-greeting">
                <div><h3>무엇을 도와드릴까요?</h3><p>원문은 그대로 두고, 원하는 작업을 말해 주세요.</p></div>
                <img src="/study-sheep.webp" width={78} height={78} alt="" />
              </div>}
              {draft.messages.map((item, i) => <div className="sheep-message" data-role={item.role} key={i}>
                <span>{item.role === "user" ? "나" : "양 도우미"}</span><p>{item.content}</p>
              </div>)}
            </div>
            <form onSubmit={(event: FormEvent) => { event.preventDefault(); if (!locked && !aiDown && command.trim()) void submit("send"); }}>
              <fieldset disabled={locked || aiDown}>
                <label htmlFor={commandId}>요청</label>
                <div className="sheep-examples">{suggestions.map((item) => <button type="button" key={item} onClick={() => setCommand(item)}>{item}</button>)}
                  {!mode.ai && <button type="button" onClick={() => setExampleOpen(!exampleOpen)}>예시</button>}</div>
                {exampleOpen && !mode.ai && <button type="button" className="secondary" disabled={!!draft.source}
                  onClick={() => { edit({ source: "1. 빨갛고 단 과일은? / 사과\n2. ()는 빨갛고 (). / 사과, 맛있다" }); setCommand("문제와 답 나누기"); }}>예시 원문 넣기</button>}
                <textarea id={commandId} rows={2} value={command} maxLength={4000} placeholder="예. 3번 답을 사과로 바꿔 줘"
                  onChange={(event) => setCommand(event.target.value)} />
                <button className="primary" disabled={!command.trim()} type="submit"><Send size={16} /> 보내기</button>
              </fieldset>
            </form>
          </section>

          <section className="sheep-body sheep-results" aria-label="등록 초안">
            <div className="sheep-results-title"><h3><ClipboardList size={19} /> 등록 초안</h3><span>{selectedCount}개 선택</span></div>
            {draft.receipt ? <p className="sheep-greeting">{[
              "저장 완료",
              `강의 ${Number(draft.receipt.lecture)}건`,
              `문제 ${draft.receipt.problems}건`,
              draft.receipt.terms !== undefined && `용어 ${draft.receipt.terms}건`,
              draft.receipt.exams && "시험 연결 완료",
              !!draft.receipt.skippedTerms && `이미 있던 용어 ${draft.receipt.skippedTerms}건은 그대로 두었어요`,
            ].filter(Boolean).join(" · ")}</p> : <>
              {!hasItems && <p className="sheep-mode">원문을 붙여넣고 요청을 보내면 여기서 확인할 수 있어요.</p>}
              {(uncertain > 0 || possibleMatches > 0 || knownTerms > 0 || blankTerms > 0) && <p className="sheep-mode">{[
                possibleMatches > 0 && `기존 문제 후보 ${possibleMatches}개`,
                uncertain > 0 && `답 확인 필요 ${uncertain}개`,
                knownTerms > 0 && `이미 있는 용어 ${knownTerms}개`,
                blankTerms > 0 && `뜻 확인 필요 ${blankTerms}개`,
              ].filter(Boolean).join(" · ")}</p>}
              <fieldset disabled={locked}>
                {proposal.lecture && <div className="sheep-result">
                  <label className="sheep-check"><input type="checkbox" checked={proposal.lecture.selected} onChange={(event) =>
                    editProposal({ ...proposal, lecture: { ...proposal.lecture!, selected: event.target.checked } })} /><BookOpen size={16} />강의노트</label>
                  <label>강의 제목<input value={proposal.lecture.title} maxLength={120} onChange={(event) =>
                    editProposal({ ...proposal, lecture: { ...proposal.lecture!, title: event.target.value } })} /></label>
                  <label>강의 소개<textarea rows={2} maxLength={2000} value={proposal.lecture.description} placeholder="강의 목록에 보일 짧은 소개" onChange={(event) =>
                    editProposal({ ...proposal, lecture: { ...proposal.lecture!, description: event.target.value } })} /></label>
                  <label>강의 내용<textarea rows={6} maxLength={sourceLimit} value={proposal.lecture.body} onChange={(event) =>
                    editProposal({ ...proposal, lecture: { ...proposal.lecture!, body: event.target.value } })} /></label>
                </div>}
                {proposal.problems.length > 0 && <div className="sheep-result">
                  <label>시험 연결 <select value={proposal.exam?.existingId ?? (proposal.exam ? "new" : "")} onChange={(event) => {
                    const id = event.target.value;
                    const exam = exams.find((item) => item.id === id);
                    editProposal({ ...proposal, exam: exam ? { existingId: exam.id, title: exam.title, date: exam.date }
                      : id === "new" ? { title: "", date: today() } : null });
                  }}>
                    <option value="">시험 연결 안 함</option><option value="new">새 시험 만들기</option>
                    {exams.map((item) => <option key={item.id} value={item.id}>{item.date} · {item.title}</option>)}
                  </select></label>
                  {!proposal.exam && draft.messages.some((item) => item.role === "user" && item.content.includes("시험")) && <small>시험 연결이 필요하면 기존 시험을 선택하거나 새 시험을 추가하세요.</small>}
                  {proposal.exam && !proposal.exam.existingId && <>
                    <label>시험 날짜<input type="date" value={proposal.exam.date} onChange={(event) =>
                      editProposal({ ...proposal, exam: { ...proposal.exam!, date: event.target.value } })} /></label>
                    <label>시험 제목<input maxLength={120} value={proposal.exam.title} onChange={(event) =>
                      editProposal({ ...proposal, exam: { ...proposal.exam!, title: event.target.value } })} /></label>
                  </>}
                </div>}
                {proposal.problems.map((item, index) => {
                  const count = blankCount(item.problem);
                  const candidate = matchingNotes.get(problemKey(item.problem));
                  const previous = notes.find((note) => note.id === item.existingId);
                  function change(fields: Partial<typeof item>) {
                    editProposal({ ...proposal, problems: proposal.problems.map((problem, i) => i === index ? { ...problem, ...fields } : problem) });
                  }
                  return <div className="sheep-result" key={index}>
                    <label className="sheep-check"><input type="checkbox" checked={item.selected} onChange={(event) =>
                      change({ selected: event.target.checked })} /><FileText size={16} />문제 {index + 1}</label>
                    {candidate && <label>기존 문제 후보<select value={item.existingId ?? ""} onChange={(event) =>
                      change({ existingId: event.target.value || undefined })}>
                      <option value="">새 문제로 저장</option><option value={candidate.id}>기존 문제 사용 · {titleOf(candidate)}</option>
                    </select></label>}
                    {previous ? <p className="sheep-existing">{previous.problem}</p> : <>
                      <label>문제<textarea rows={2} value={item.problem} maxLength={20000} onChange={(event) => {
                        const problem = event.target.value;
                        const blanks = Math.min(100, blankCount(problem));
                        change({ problem, answer: blanks ? "" : item.answer, blankAnswers: Array.from(
                          { length: blanks }, (_, i) => blankCount(item.problem) === blanks ? item.blankAnswers[i] ?? "" : "",
                        ) });
                      }} /></label>
                      {count ? item.blankAnswers.map((answer, i) => <label key={i}>{i + 1}번 빈칸 답
                        <input maxLength={1000} value={answer} placeholder="답 확인 필요" onChange={(event) =>
                          change({ blankAnswers: item.blankAnswers.map((value, n) => n === i ? event.target.value : value) })} /></label>)
                        : <label>답<input maxLength={30000} value={item.answer} placeholder="답 확인 필요" onChange={(event) => change({ answer: event.target.value })} /></label>}
                    </>}
                  </div>;
                })}
                {proposal.terms.map((item, index) => {
                  function change(fields: Partial<typeof item>) {
                    editProposal({ ...proposal, terms: proposal.terms.map((term, i) => i === index ? { ...term, ...fields } : term) });
                  }
                  return <div className="sheep-result" key={index}>
                    <label className="sheep-check"><input type="checkbox" checked={item.selected} onChange={(event) =>
                      change({ selected: event.target.checked })} /><BookA size={16} />용어 {index + 1}</label>
                    <label>용어<input maxLength={80} value={item.word} onChange={(event) => change({ word: event.target.value })} /></label>
                    <label>뜻<textarea rows={2} maxLength={3000} value={item.definition} placeholder="뜻 확인 필요"
                      onChange={(event) => change({ definition: event.target.value })} /></label>
                    {knownWords.has(termKey(item.word.trim())) && <small>이미 등록된 용어예요. 저장할 때 건너뛰어요.</small>}
                  </div>;
                })}
                {!!selectedCount && <button className="primary" type="button" disabled={!draft.revision || !!proposal.exam && !proposal.exam.title.trim()}
                  onClick={() => void submit("commit")}><Check size={17} />선택 항목 일괄 저장</button>}
              </fieldset>
            </>}
          </section>
        </div>}
      </div>
    </dialog>
  </>;
}
