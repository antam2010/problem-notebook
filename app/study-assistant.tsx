"use client";

import { Camera, ChevronDown, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { emptyDraft, sourceLimit, type Draft, type DraftSummary, type Proposal, type RequestKind } from "./assistant-model";
import { apiRequest, RequestError } from "./api-client";
import { AssistantResult } from "./assistant-result";
import {
  assistantView, canDelete, canSave, customRequestReason, draftBody, isLocked, isPending, knownWordSet, matchingNotes, modeLabel,
  requestMenu, sendBody, type Activity, type Mode, type PrimaryAction,
} from "./assistant-view-model";
import type { Term } from "./glossary-model";
import type { Note } from "./note";
import type { Study } from "./study-model";

const messageOf = (error: unknown) => error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.";
const aiIsDown = () => apiRequest<{ ai: boolean; up: boolean }>("assistant?status").then(({ ai, up }) => ai && !up);
type Job = { action: "save" | "commit" | "resume" } | { action: "send"; kind: RequestKind; command?: string };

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
  const lead = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const requestArea = useRef<HTMLDivElement>(null);
  const requestButton = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const operation = useRef(false);
  const [opened, setOpened] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [exams, setExams] = useState<Study["exams"]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [mode, setMode] = useState<Mode>({ ai: false, vision: false });
  const [aiDown, setAiDown] = useState(false);
  const [command, setCommand] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activity, setActivity] = useState<Activity>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const headingId = useId();
  const sourceId = useId();
  const commandId = useId();
  const menuId = useId();
  const blockedId = useId();
  const reasonId = useId();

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

  // 다시 요청 목록과 직접 입력 칸을 접는다. 새 대화로 옮기거나 창을 닫을 때는 초점을 옮기지 않는다.
  function closeRequest(returnFocus = true) {
    setMenuOpen(false);
    setCustomOpen(false);
    if (returnFocus) requestButton.current?.focus();
  }

  function resetRequest() {
    setCommand("");
    closeRequest(false);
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
        const { draft: saved } = await apiRequest<{ draft: Draft }>("assistant", "POST", draftBody(draft, "save"));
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
      if (id) { resetRequest(); setStatus(""); }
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
    if (!opened || !draft || !isPending(draft)) return;
    let current = true;
    let running = false;
    const poll = async () => {
      if (running) return;
      running = true;
      try {
        let result = await apiRequest<{ draft: Draft }>(`assistant?id=${draft.id}`);
        const job = result.draft.job;
        if (job && isPending(result.draft) && job.lease <= Date.now()) {
          result = await apiRequest<{ draft: Draft }>("assistant", "POST", { action: "resume", id: draft.id });
        }
        if (current && result.draft.revision !== draft.revision) {
          accept(result.draft);
          setError("");
          if (!isPending(result.draft)) announceUpdate();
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
    const check = () => void aiIsDown().then((down) => { if (current) setAiDown(down); }).catch(() => {});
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

  async function submit(job: Job, snapshot = draft) {
    if (!snapshot || operation.current) return false;
    operation.current = true;
    setBusy(true);
    // 정리나 저장 요청이 오가는 동안에만 작업 중 화면을 보인다. 임시 저장·사진·삭제는 입력만 잠근다.
    setActivity(job.action === "commit" ? "commit" : job.action === "save" ? null : "organize");
    setError("");
    setStatus("");
    try {
      const data = job.action === "resume" ? { action: job.action, id: snapshot.id }
        : job.action === "send" ? sendBody(snapshot, job.kind, job.command) : draftBody(snapshot, job.action);
      const { draft: result } = await apiRequest<{ draft: Draft }>("assistant", "POST", data);
      accept(result);
      announceUpdate();
      if (job.action === "send") resetRequest();
      if (job.action === "save") setStatus("초안을 서버에 저장했어요. 다른 기기에서 이어서 열 수 있어요.");
      if (job.action === "commit") {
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
      setActivity(null);
    }
  }

  // 다시 시도는 서버에 저장된 초안으로 이어 간다. 고친 내용이 있으면 먼저 저장해 서버 초안과 맞춘다.
  async function retry() {
    if (!draft) return;
    if (dirty && !await submit({ action: "save" }, draft)) return;
    await submit({ action: "resume" }, draft);
  }

  async function recheck() {
    setError("");
    setStatus("");
    try {
      const down = await aiIsDown();
      setAiDown(down);
      setStatus(down ? "아직 연결되지 않았어요." : "연결됐어요.");
    } catch (err) {
      setError(messageOf(err));
    }
  }

  async function startNew() {
    if (draft && dirty && !await submit({ action: "save" }, draft)) return;
    accept(emptyDraft(crypto.randomUUID()));
    resetRequest();
    setError("");
    setStatus("");
    void resources().catch((err) => setError(messageOf(err)));
  }

  // 대화와 등록 초안만 지운다. 일괄 저장으로 이미 만든 문제·강의·시험·용어는 그대로 남는다.
  async function removeDraft() {
    if (!draft || operation.current) return;
    const saved = draft.revision > 0;
    const message = saved
      ? `${isPending(draft) ? "초안을 만드는 중이에요. " : ""}이 대화를 삭제할까요? 대화와 등록 초안만 지워지고, 이미 저장한 문제·강의·시험·용어는 그대로 있어요.`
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
      resetRequest();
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
    if (dirty && draft && !isPending(draft) && !draft.receipt) {
      void submit({ action: "save" }).then((saved) => { if (!saved) show(); });
    }
  }

  function runPrimary(action: PrimaryAction) {
    if (action === "new") void startNew();
    else if (action === "commit") void submit({ action: "commit" });
    else if (action === "retry") void retry();
    else if (action === "recheck") void recheck();
    else if (action === "focusSource") source.current?.focus();
    else void submit({ action: "send", kind: "organize" });
  }

  // @MX:NOTE: [AUTO] Esc는 다시 요청 목록(또는 직접 입력 칸)이 열려 있으면 그것만 닫고 "다시 요청" 단추로 초점을 돌려준다.
  // 창 전체를 닫는 cancel은 keydown에서 먼저 막고, 브라우저마다 cancel 경로가 달라 onCancel에서도 같은 분기를 한 번 더 탄다.
  // 한글 조합 중인 Esc는 조합 취소이므로 건드리지 않는다.
  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || !(menuOpen || customOpen)) return;
    event.preventDefault();
    event.stopPropagation();
    closeRequest();
  }

  // 목록 밖을 누르면 목록만 닫는다. 누른 곳으로 가야 할 초점을 빼앗지 않는다.
  function onPanelPointerDown(event: PointerEvent<HTMLDivElement>) {
    if ((menuOpen || customOpen) && !requestArea.current?.contains(event.target as Node)) closeRequest(false);
  }

  const locked = isLocked(draft, busy);
  const view = draft ? assistantView({ draft, mode, aiDown, activity }) : null;
  const state = view?.state;
  const primary = view?.primary;
  const notice = view?.notice;
  const menu = draft ? requestMenu({ proposal: draft.proposal, mode, aiDown }) : null;
  const customReason = customRequestReason(command);
  // 첫 초안을 불러오는 동안에는 view가 없어 이 문구만 보인다.
  const headline = view?.headline ?? (busy ? "불러오고 있어요" : "");

  // 누른 단추가 사라지는 화면 전환(예: 결과 → 작업 중)에서 초점이 문서 맨 위로 날아가지 않게 제목 쪽으로 옮긴다.
  useEffect(() => {
    if (!opened) return;
    const active = document.activeElement;
    if (active && active !== document.body && dialog.current?.contains(active)) return;
    lead.current?.focus();
  }, [opened, state]);

  // 다시 요청 목록이나 직접 입력 칸을 열면 방금 연 부분(직접 입력 칸이 열렸으면 그 칸, 아니면 목록)이 창 안에 보이게 스크롤한다.
  // 영역 전체를 맞추면 좁은 화면에서 영역이 스크롤 상자보다 길 때 위쪽에 맞춰져 "요청 보내기"가 가려지므로 연 부분만 맞춘다.
  // 초점은 옮기지 않는다(목록을 열면 "다시 요청" 단추에 그대로 있고, 직접 입력 칸은 autoFocus가 입력 칸으로 옮긴다). 닫을 때는 스크롤하지 않는다.
  useEffect(() => {
    if (!menuOpen && !customOpen) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    requestArea.current?.querySelector(customOpen ? ".sheep-custom" : ".sheep-menu")?.scrollIntoView({ block: "nearest", behavior });
  }, [menuOpen, customOpen]);

  const sourceFields = (item: Draft, fold: boolean) => <fieldset disabled={locked} className="sheep-source">
    <label htmlFor={sourceId} className={fold ? "sheep-sr-only" : undefined}>원문</label>
    <textarea id={sourceId} ref={source} rows={fold ? 5 : 8} value={item.source} maxLength={sourceLimit}
      placeholder="여기에 필기나 문제를 통째로 붙여넣어 주세요" onChange={(event) => edit({ source: event.target.value })} />
    <div className="sheep-inline">
      <label className="secondary sheep-file"><Camera size={16} />사진 첨부
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          void attach(event.target.files?.[0]); event.target.value = "";
        }} /></label>
      <label className="secondary sheep-file sheep-camera"><Camera size={16} />촬영
        <input type="file" accept="image/*" capture="environment" onChange={(event) => {
          void attach(event.target.files?.[0]); event.target.value = "";
        }} /></label>
      <button className="sheep-quiet" type="button" disabled={!canSave(item, dirty)} onClick={() => void submit({ action: "save" })}>임시 저장</button>
    </div>
    {!mode.vision && item.image && <small>사진을 보관하고, 글자는 원문에 직접 입력할 수 있어요.</small>}
    {/* eslint-disable-next-line @next/next/no-img-element -- canvas가 만든 data: 주소라 next/image로 최적화할 수 없다 */}
    {item.image && <div className="sheep-picture"><img src={item.image} alt="첨부한 원문 사진" />
      <button className="icon-button" type="button" aria-label="사진 빼기" onClick={() => edit({ image: null })}><X size={17} /></button></div>}
  </fieldset>;

  const customForm = customOpen && <form className="sheep-custom" onSubmit={(event) => {
    event.preventDefault();
    if (!customReason && !busy) void submit({ action: "send", kind: "custom", command });
  }}>
    <label htmlFor={commandId}>하고 싶은 일</label>
    <textarea id={commandId} autoFocus rows={3} maxLength={4000} value={command} placeholder="예) 용어를 10개만 추려 줘"
      onChange={(event) => setCommand(event.target.value)} />
    {customReason && <p className="sheep-reason">{customReason}</p>}
    <button type="submit" className="secondary sheep-send" disabled={busy || !!customReason}>요청 보내기</button>
  </form>;

  const showSwitcher = !!draft && drafts.some((item) => item.id !== draft.id);

  return <>
    <button type="button" className="sheep-launcher" aria-haspopup="dialog" onClick={() => { if (!busy) void open(); }}>
      <img src="/study-sheep.webp" alt="" width={50} height={50} /><span>도움받기</span>
    </button>
    <dialog ref={dialog} className="sheep-drawer" aria-labelledby={headingId}
      onCancel={(event) => { event.preventDefault(); if (menuOpen || customOpen) closeRequest(); else close(); }}
      onClose={() => { setOpened(false); closeRequest(false); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        if (menuOpen || customOpen) closeRequest(false); else close();
      }}>
      <div className="sheep-panel" onKeyDown={onPanelKeyDown} onPointerDown={onPanelPointerDown}>
        <header className="sheep-header">
          <div className="sheep-header-title">
            <img src="/study-sheep.webp" alt="" width={36} height={36} />
            <h2 id={headingId}>AI 학습 도우미</h2>
            <span className="sheep-chip">{modeLabel(mode, aiDown)}</span>
          </div>
          <div className="sheep-header-actions">
            <button type="button" className="secondary" disabled={busy} onClick={() => void startNew()}><Plus size={16} />새 대화</button>
            <button type="button" className="icon-button" autoFocus aria-label="도우미 닫기" disabled={busy} onClick={close}><X size={21} /></button>
          </div>
        </header>
        {showSwitcher && draft && <div className="sheep-switch">
          <label>다른 대화 <select value={draft.revision ? draft.id : ""} disabled={busy} onChange={(event) => { if (event.target.value) void open(event.target.value); }}>
            <option value="">새 대화 선택</option>
            {draft.revision > 0 && !drafts.some((item) => item.id === draft.id) && <option value={draft.id}>현재 대화</option>}
            {drafts.map((item) => <option value={item.id} key={item.id}>{item.title} · {item.status}</option>)}
          </select></label>
        </div>}
        <div className="sheep-body">
          <div className="sheep-lead" ref={lead} tabIndex={-1} aria-live="polite" aria-atomic="true">
            {headline && <h3>{headline}</h3>}
            {view && <p>{view.supporting}</p>}
          </div>
          {error && <p className="sheep-alert" role="alert">{error}</p>}
          {status && state !== "saved" && <p className="sheep-status" role="status">{status}</p>}
          {notice && <div className="sheep-alert" role="alert">
            <p>{notice.text}</p>
            {notice.reason && <p className="sheep-reason">{notice.reason}</p>}
            <button type="button" className="secondary" disabled={busy || !!notice.reason}
              onClick={() => void (notice.action === "retry" ? retry() : recheck())}>{notice.label}</button>
          </div>}
          {!draft && !busy && error && <button className="secondary" type="button" onClick={() => void open()}>다시 불러오기</button>}
          {draft && view && <>
            {view.note && <p className="sheep-note">{view.note}</p>}
            {view.source === "edit" && sourceFields(draft, false)}
            {state === "empty" && mode.ai && <div className="sheep-request" ref={requestArea}>
              <button type="button" ref={requestButton} className="sheep-quiet" aria-expanded={customOpen} disabled={busy}
                onClick={() => setCustomOpen(!customOpen)}>직접 입력</button>
              {customForm}
            </div>}
            {state === "result" && <AssistantResult key={draft.id} proposal={draft.proposal} notes={notes} exams={exams}
              known={knownWordSet(terms)} matching={matchingNotes(notes)} locked={locked} onChange={editProposal}
              mentionsExam={draft.messages.some((item) => item.role === "user" && item.content.includes("시험"))} />}
            {state === "result" && menu && <div className="sheep-request" ref={requestArea}>
              <button type="button" ref={requestButton} className="secondary sheep-request-button" aria-expanded={menuOpen}
                aria-controls={menuId} aria-describedby={menu.blocked ? blockedId : undefined} disabled={busy || !!menu.blocked}
                onClick={() => { setMenuOpen(!menuOpen); setCustomOpen(false); }}>
                <RotateCcw size={16} />다시 요청<ChevronDown size={16} className="sheep-chevron" data-open={menuOpen} />
              </button>
              {menu.blocked && <p className="sheep-reason" id={blockedId}>{menu.blocked}</p>}
              <div className="sheep-menu" id={menuId} hidden={!menuOpen || !!menu.blocked}>
                <ul>
                  {menu.items.map((item) => <li key={item.kind}>
                    <button type="button" disabled={busy || !!item.reason} onClick={() => {
                      if (item.kind === "custom") { setCustomOpen(true); return; }
                      closeRequest(false);
                      void submit({ action: "send", kind: item.kind });
                    }}>
                      <span className="sheep-menu-label">{item.label}</span>
                      <span className="sheep-menu-hint">{item.reason ?? item.description}</span>
                    </button>
                  </li>)}
                </ul>
                {customForm}
              </div>
            </div>}
            {/* 원문 줄 오른쪽의 펼치기/접기 표시는 화면에만 보인다(aria-hidden). 펼침/접힘은 summary가 스스로 알려 준다. */}
            {view.source === "fold" && <details className="sheep-fold"><summary>원문<span className="sheep-fold-hint" aria-hidden="true">
              <span className="sheep-fold-more">펼치기</span><span className="sheep-fold-less">접기</span><ChevronDown size={16} /></span></summary>
              {sourceFields(draft, true)}</details>}
            {canDelete(draft, dirty) && <button type="button" className="sheep-quiet sheep-delete" disabled={busy} onClick={() => void removeDraft()}>
              <Trash2 size={16} />이 대화 삭제</button>}
          </>}
        </div>
        {primary && <footer className="sheep-foot">
          {primary.reason && <p className="sheep-reason" id={reasonId}>{primary.reason}</p>}
          <button type="button" className="primary sheep-primary" disabled={busy || !!primary.reason}
            aria-describedby={primary.reason ? reasonId : undefined} onClick={() => runPrimary(primary.action)}>{primary.label}</button>
        </footer>}
      </div>
    </dialog>
  </>;
}
