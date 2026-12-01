"use client";

import { BookOpen, Check, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { apiRequest, RequestError } from "./api-client";
import { termKey, type Term, type TermFields } from "./glossary-model";

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function useDictionary() {
  const [terms, setTerms] = useState<Term[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const version = useRef(0);

  async function refresh() {
    const requestVersion = ++version.current;
    try {
      const result = await apiRequest<{ terms: Term[] }>("glossary");
      if (version.current !== requestVersion) return;
      setTerms(result.terms);
      setError(null);
    } catch (err) {
      if (version.current !== requestVersion) return;
      setError(err instanceof Error ? err.message : "용어사전을 불러오지 못했어요.");
    } finally {
      if (version.current === requestVersion) setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 뒤 브라우저에서만 용어를 불러온다(상대 경로 fetch). setState는 await 뒤에만 있다
    void refresh();
    window.addEventListener("focus", refresh);
    // 도우미 일괄 저장으로 들어온 용어를 새로 고치지 않아도 보인다.
    window.addEventListener("assistant-committed", refresh);
    return () => {
      version.current++;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("assistant-committed", refresh);
    };
  }, []);

  const lookup = useMemo(() => {
    const byWord = new Map(terms.map((term) => [termKey(term.word), term]));
    const alternatives = [...byWord.keys()]
      .sort((a, b) => b.length - a.length)
      .map((word) => {
        const first = /^[a-z0-9_]/i.test(word) ? "(?<![a-z0-9_])" : "";
        const last = /[a-z0-9_]$/i.test(word) ? "(?![a-z0-9_])" : "";
        return first + escapeRegex(word) + last;
      });
    return { byWord, pattern: alternatives.length ? new RegExp(alternatives.join("|"), "giu") : null };
  }, [terms]);

  function update(term: Term) {
    setTerms((all) => [...all.filter((item) => item.id !== term.id), term].sort((a, b) => a.word.localeCompare(b.word, "ko")));
    void refresh();
  }

  function remove(id: string) {
    setTerms((all) => all.filter((term) => term.id !== id));
    void refresh();
  }

  return { terms, error, loading, refresh, lookup, update, remove };
}

const DictionaryContext = createContext<ReturnType<typeof useDictionary> | null>(null);

export function GlossaryProvider({ children }: { children: ReactNode }) {
  const dictionary = useDictionary();
  return <DictionaryContext.Provider value={dictionary}>{children}</DictionaryContext.Provider>;
}

function TermLink({ text, term }: { text: string; term: Term }) {
  const hintId = useId();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [position, setPosition] = useState({ left: 12, top: 0, bottom: undefined as number | undefined });
  function place(anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(300, window.innerWidth - 24);
    const above = window.innerHeight - rect.bottom < Math.min(230, window.innerHeight * .36) && rect.top > window.innerHeight / 2;
    setPosition({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      top: above ? 0 : rect.bottom,
      bottom: above ? window.innerHeight - rect.top : undefined,
    });
  }
  return <span className="term-wrap" data-open={open} data-dismissed={dismissed}
    onPointerEnter={(event) => place(event.currentTarget)}
    onPointerLeave={() => setDismissed(false)}>
    <button type="button" className="term-link" aria-describedby={hintId}
      onFocus={(event) => place(event.currentTarget)}
      onClick={(event) => { place(event.currentTarget); setOpen(!open); setDismissed(open); }}
      onBlur={() => { setOpen(false); setDismissed(false); }}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); setDismissed(true); } }}>
      {text}
    </button>
    <span className="term-tooltip" role="tooltip" id={hintId} style={{ ...position, top: position.bottom === undefined ? position.top : undefined }}>
      <strong>{term.word}</strong><span>{term.definition}</span>
    </span>
  </span>;
}

export function LinkedTerms({ text }: { text: string }) {
  const dictionary = useContext(DictionaryContext);
  if (!text || !dictionary?.lookup.pattern) return <>{text}</>;
  const { byWord, pattern } = dictionary.lookup;
  const pieces = [];
  const normalized = text.normalize("NFC");
  let cursor = 0;
  for (const match of normalized.matchAll(pattern)) {
    const term = byWord.get(termKey(match[0]));
    if (!term || match.index === undefined) continue;
    pieces.push(normalized.slice(cursor, match.index), <TermLink key={match.index} text={match[0]} term={term} />);
    cursor = match.index + match[0].length;
  }
  return <>{pieces}{normalized.slice(cursor)}</>;
}

const empty = { word: "", definition: "" };

export function GlossaryPanel() {
  const dictionary = useContext(DictionaryContext)!;
  const { terms, error, loading, refresh } = dictionary;
  const [query, setQuery] = useState("");
  const [fields, setFields] = useState<TermFields>(empty);
  const [writing, setWriting] = useState(false);
  const [editing, setEditing] = useState<Term | null>(null);
  const [target, setTarget] = useState<Term | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [message, setMessage] = useState("");
  const wordInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const createId = useRef("");
  const inFlight = useRef(false);
  const needle = termKey(query.trim());
  const visible = terms.filter((term) => termKey(term.word).includes(needle) || termKey(term.definition).includes(needle));

  function reset() {
    setWriting(false);
    setFields(empty);
    setEditing(null);
    setFormError("");
    createId.current = "";
  }

  function edit(term: Term) {
    const initial = editing ?? empty;
    if ((fields.word !== initial.word || fields.definition !== initial.definition) &&
        !window.confirm("작성 중인 내용을 닫고 이 용어를 수정할까요?")) return;
    setWriting(true);
    setEditing(term);
    setFields({ word: term.word, definition: term.definition });
    setFormError("");
    setMessage("");
    requestAnimationFrame(() => wordInput.current?.focus());
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFormError("");
    setMessage("");
    try {
      if (!editing && !createId.current) createId.current = crypto.randomUUID();
      const { term } = await apiRequest<{ term: Term }>("glossary", editing ? "PATCH" : "POST", {
        ...fields,
        ...(editing ? { id: editing.id, revision: editing.revision } : { id: createId.current }),
      });
      dictionary.update(term);
      setQuery("");
      reset();
      setMessage("용어를 저장했어요.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "용어를 저장하지 못했어요.");
      if (err instanceof RequestError && err.status === 409) void refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (!target || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setDeleteError("");
    setMessage("");
    try {
      await apiRequest("glossary", "DELETE", { id: target.id, revision: target.revision });
      dictionary.remove(target.id);
      if (editing?.id === target.id) reset();
      dialog.current?.close();
      setMessage("용어를 삭제했어요.");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "용어를 삭제하지 못했어요.");
      void refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <div className={"columns glossary-workspace" + (writing ? " mobile-writing" : "")}>
    <button type="button" className="mobile-back secondary" onClick={() => setWriting(!writing)}>
      {writing ? "용어 목록으로" : editing ? "용어 수정 이어 쓰기" : "용어 작성"}
    </button>
    <section className="collection" aria-labelledby="glossary-list">
      <div className="section-heading"><h2 id="glossary-list">등록한 용어</h2><span className="count">{terms.length}개</span></div>
      <label className="search"><Search size={19} /><input type="search" aria-label="용어 검색" placeholder="용어 또는 뜻 검색" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="glossary-list">
        {loading ? <div className="empty" role="status">용어를 불러오는 중입니다.</div>
        : error ? <div className="empty"><p>{error}</p><button className="secondary" onClick={() => void refresh()}>다시 불러오기</button></div>
        : !visible.length ? <div className="empty">
          <span className="empty-icon"><BookOpen size={22} /></span>
          <strong>{needle ? "검색 결과가 없어요" : "등록한 용어가 없어요"}</strong>
          {!needle && <details><summary>힌트 · 용어 예시</summary><p>예를 들어 ‘사과’를 ‘빨갛고 단 과일’로 등록할 수 있어요.</p></details>}
        </div> : visible.map((term) => <article className="note-card glossary-card" key={term.id}>
          <div className="note-top"><h3>{term.word}</h3><div className="note-actions">
            <button className="icon-button" type="button" disabled={busy} aria-label={term.word + " 수정"} onClick={() => edit(term)}><Pencil size={17} /></button>
            <button className="icon-button danger" type="button" disabled={busy} aria-label={term.word + " 삭제"} onClick={() => { setTarget(term); setDeleteError(""); dialog.current?.showModal(); }}><Trash2 size={17} /></button>
          </div></div>
          <p>{term.definition}</p>
        </article>)}
      </div>
    </section>
    <section className="editor" aria-labelledby="term-editor-title">
      <div className="editor-header"><span className="editor-icon">{editing ? <Pencil size={20} /> : <Plus size={22} />}</span>
        <div><h2 id="term-editor-title">{editing ? "용어 수정" : "새 용어"}</h2><p>등록한 용어에는 필기와 시험 문제에서 뜻이 표시돼요.</p></div>
      </div>
      <form onSubmit={save}><fieldset disabled={busy || loading || !!error}>
        <label>용어<input ref={wordInput} required maxLength={80} placeholder="용어 입력" value={fields.word} onChange={(event) => setFields({ ...fields, word: event.target.value })} /></label>
        <label>뜻<textarea required rows={5} maxLength={3000} placeholder="뜻 입력" value={fields.definition} onChange={(event) => setFields({ ...fields, definition: event.target.value })} /></label>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="form-actions">
          {editing && <button className="secondary" type="button" onClick={reset}>취소</button>}
          <button className="primary" type="submit"><Check size={18} />{busy ? "처리 중…" : "용어 저장"}</button>
        </div>
      </fieldset></form>
      {message && <p className="study-message" role="status">{message}</p>}
    </section>
    <dialog ref={dialog} aria-labelledby="delete-term-title" onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <h2 id="delete-term-title">용어를 삭제할까요?</h2>
      <p>{target?.word}</p>
      {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
      <div className="dialog-actions">
        <button className="secondary" type="button" disabled={busy} autoFocus onClick={() => dialog.current?.close()}>취소</button>
        <button className="delete-button" type="button" disabled={busy} onClick={() => void remove()}>삭제</button>
      </div>
    </dialog>
  </div>;
}
