"use client";

import {
  BookOpen, Check, ChevronDown, ChevronUp, Code2, Heading, List, Pencil, Plus, Trash2,
  Type,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, RequestError } from "./api-client";
import InputTools from "./input-tools";
import { LinkedTerms } from "./glossary";
import { Drawing } from "./lecture-drawing";
import { blockLimit, blocksSchema, blockTextLimit, documentBytes, type Block, type BlockKind } from "./lecture-model";
import type { Course, CourseFields } from "./study-model";

type Lecture = Course & { blocks: Block[] };
type Draft = CourseFields & { blocks: Block[] };
type StoredDraft = { id: string; revision: number | null; draft: Draft };
const empty: Draft = { title: "", description: "", blocks: [] };

const tools = [
  { kind: "text", label: "본문", icon: Type },
  { kind: "heading", label: "소제목", icon: Heading },
  { kind: "list", label: "목록", icon: List },
  { kind: "code", label: "코드", icon: Code2 },
  { kind: "drawing", label: "그림", icon: Pencil },
] as const;

function readDraft(key: string): StoredDraft | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!stored || typeof stored.id !== "string" || typeof stored.draft?.title !== "string" ||
        typeof stored.draft?.description !== "string" || !blocksSchema.safeParse(stored.draft.blocks).success) return null;
    return stored;
  } catch {
    return null;
  }
}

function LectureContent({ draft }: { draft: Draft }) {
  const headings = draft.blocks.filter((block) => block.kind === "heading" && block.text.trim());
  return <>
    {draft.description && <p className="lecture-summary"><LinkedTerms text={draft.description} /></p>}
    {headings.length > 0 && <nav className="lecture-toc" aria-label="강의 목차">
      <details open><summary>강의 목차</summary><ul>{headings.map((block) => block.kind === "heading" &&
        <li key={block.id}><a href={"#heading-" + block.id}>{block.text}</a></li>)}</ul></details>
    </nav>}
    <div className="lecture-content">
      {draft.blocks.map((block) => {
        if (block.kind === "drawing") return <Drawing key={block.id} strokes={block.strokes} />;
        if (!block.text.trim()) return null;
        if (block.kind === "heading") return <h2 key={block.id} id={"heading-" + block.id} className="formatted-text"><LinkedTerms text={block.text} /></h2>;
        if (block.kind === "code") return <pre key={block.id}><code>{block.text}</code></pre>;
        if (block.kind === "list") return <ul key={block.id}>{block.text.split("\n").filter((line) => line.trim()).map((line, index) => <li key={index}><LinkedTerms text={line} /></li>)}</ul>;
        return <p key={block.id} className="formatted-text"><LinkedTerms text={block.text} /></p>;
      })}
      {!draft.blocks.length && !draft.description && <div className="empty"><BookOpen className="muted-icon" size={24} /><strong>아직 필기한 내용이 없어요</strong><p>편집에서 본문이나 그림을 추가해 보세요.</p></div>}
    </div>
  </>;
}

export default function LectureEditor({ id }: { id: string }) {
  const isNew = id === "new";
  const storageKey = "problem-notebook:lecture:" + id;
  const [draft, setDraft] = useState<Draft>(empty);
  const [original, setOriginal] = useState<Draft>(empty);
  const [revision, setRevision] = useState<number | null>(null);
  const [availableDraft, setAvailableDraft] = useState<StoredDraft | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("read");
  const [loadingError, setLoadingError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [focusId, setFocusId] = useState("");
  const courseId = useRef(id);
  const savingRef = useRef(false);
  const attempt = useRef(0);
  const shouldSaveDraft = ready && draft !== original;
  const restoreOnRefresh = useRef<(() => void) | null>(null);

  async function load() {
    const myAttempt = ++attempt.current;
    setLoadingError("");
    try {
      const record = isNew ? null : (await apiRequest<{ record: Lecture }>(`study?lecture=${encodeURIComponent(id)}`)).record;
      if (myAttempt !== attempt.current) return;
      const server: Draft = record ? { title: record.title, description: record.description, blocks: record.blocks } : empty;
      const serverRevision = record?.revision ?? null;
      const local = readDraft(storageKey);
      courseId.current = record?.id || local?.id || crypto.randomUUID();
      setOriginal(server);
      setRevision(serverRevision);
      if (local && local.revision === serverRevision) {
        setDraft(local.draft);
        setMode("edit");
      } else {
        setDraft(server);
        setAvailableDraft(local);
        setMode(isNew || window.location.hash === "#edit" ? "edit" : "read");
      }
      setReady(true);
    } catch (error) {
      if (myAttempt === attempt.current) setLoadingError(error instanceof Error ? error.message : "강의를 불러오지 못했어요.");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage 초안과 URL 해시는 hydration 뒤에만 읽을 수 있다
    void load();
    return () => { attempt.current++; };
  }, [id]);

  useEffect(() => {
    if (!shouldSaveDraft) {
      restoreOnRefresh.current = null;
      return;
    }
    const store = () => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ id: courseId.current, revision, draft }));
      } catch {
        // The editor can still save to the server when browser storage is unavailable.
      }
    };
    restoreOnRefresh.current = store;
    const timeout = window.setTimeout(store, 350);
    return () => { window.clearTimeout(timeout); };
  }, [draft, shouldSaveDraft, revision, storageKey]);

  useEffect(() => {
    const keepDraft = () => restoreOnRefresh.current?.();
    const warnOnExit = (event: BeforeUnloadEvent) => {
      if (!restoreOnRefresh.current) return;
      keepDraft();
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("pagehide", keepDraft);
    window.addEventListener("beforeunload", warnOnExit);
    return () => {
      window.removeEventListener("pagehide", keepDraft);
      window.removeEventListener("beforeunload", warnOnExit);
    };
  }, []);

  useEffect(() => {
    if (!focusId) return;
    const block = document.getElementById("block-" + focusId);
    block?.scrollIntoView({ block: "nearest" });
    block?.querySelector("textarea")?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 새 블록 포커스 요청을 렌더 뒤 한 번 처리하고 지운다
    setFocusId("");
  }, [focusId]);

  function editDraft(next: Draft) {
    setDraft(next);
    setSaved(false);
  }

  function add(kind: BlockKind, after?: string, text = "") {
    if (draft.blocks.length >= blockLimit) return;
    const id = crypto.randomUUID();
    const block: Block = kind === "drawing" ? { id, kind, strokes: [] } : { id, kind, text };
    const next = [...draft.blocks];
    const index = after ? next.findIndex((item) => item.id === after) + 1 : next.length;
    next.splice(index, 0, block);
    editDraft({ ...draft, blocks: next });
    setFocusId(id);
  }

  function update(block: Block) {
    editDraft({ ...draft, blocks: draft.blocks.map((item) => item.id === block.id ? block : item) });
  }

  function move(index: number, direction: number) {
    const next = [...draft.blocks];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    editDraft({ ...draft, blocks: next });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || !ready) return;
    if (!draft.title.trim()) {
      setFormError("강의 제목을 입력해 주세요.");
      setMode("edit");
      return;
    }
    if (new TextEncoder().encode(JSON.stringify(draft.blocks)).length > documentBytes) {
      setFormError("강의 노트 용량이 가득 찼어요. 일부를 다른 강의 노트에 옮겨 주세요.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setFormError("");
    setSaved(false);
    try {
      const isCreating = revision === null;
      const { record } = await apiRequest<{ record: Course }>("study", isCreating ? "POST" : "PATCH", {
        entity: "course", id: courseId.current, revision: revision ?? undefined, ...draft,
      });
      const stored = { ...draft, title: record.title, description: record.description };
      restoreOnRefresh.current = null;
      try { sessionStorage.removeItem(storageKey); } catch { /* Optional browser draft. */ }
      setDraft(stored);
      setOriginal(stored);
      setRevision(record.revision);
      setAvailableDraft(null);
      setSaved(true);
      if (isCreating) window.location.replace("/lecture/" + record.id);
    } catch (error) {
      setFormError(error instanceof RequestError && error.status === 409
        ? "다른 화면에서 강의가 수정됐어요. 새로고침한 뒤 최신 내용과 임시 초안을 확인해 주세요."
        : error instanceof Error ? error.message : "강의 노트를 저장하지 못했어요.");
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }

  function addTools(after?: string) {
    return <div className="block-tools" role="group" aria-label="필기 블록 추가">
      {tools.map(({ kind, label, icon: Icon }) => <button type="button" className="secondary" key={kind}
        disabled={draft.blocks.length >= blockLimit} onClick={() => add(kind, after)}><Icon size={17} />{label}</button>)}
    </div>;
  }

  return <main className="lecture-page">
    <form onSubmit={save} noValidate>
      <header className="lecture-header">
        <div className="lecture-bar">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 전체 페이지 이동이어야 beforeunload 경고와 pagehide 초안 저장이 동작한다 */}
          <a className="lecture-back" href="/#courses"><BookOpen size={19} />강의 목록</a>
          {ready && <div className="lecture-actions">
            {saved && <span className="saved-indicator" role="status"><Check size={15} /> 저장됨</span>}
            {mode === "read" ? <button type="button" className="primary" onClick={() => setMode("edit")}><Pencil size={17} /> 편집</button>
              : <>
                <button className="secondary" type="button" disabled={saving} onClick={() => setMode(mode === "preview" ? "edit" : "preview")}>{mode === "preview" ? "편집으로" : "미리보기"}</button>
                <button className="primary" type="submit" disabled={saving}><Check size={17} />{saving ? "저장 중…" : "저장"}</button>
              </>}
          </div>}
        </div>
      </header>
      <div className="lecture-sheet">
        {!ready ? <div className="empty" role="status">
          {loadingError ? <><p>{loadingError}</p><button className="secondary" type="button" onClick={() => void load()}>다시 불러오기</button></> : "강의를 불러오는 중입니다."}
        </div> : <>
          {availableDraft && <div className="draft-banner">
            <p>다른 화면에서 저장한 최신 내용과 이 탭의 임시 초안이 있어요.</p>
            <button className="secondary" type="button" onClick={() => {
              setDraft(availableDraft.draft);
              setAvailableDraft(null);
              setMode("edit");
            }}>임시 초안 불러오기</button>
          </div>}
          {formError && <p className="form-error lecture-error" role="alert">{formError}</p>}
          {mode === "edit" ? <fieldset className="lecture-editor-fields" disabled={saving}>
            <label className="lecture-title-label">강의 제목<input className="lecture-title-input" maxLength={120} required placeholder="강의 제목" value={draft.title} onChange={(event) => editDraft({ ...draft, title: event.target.value })} /></label>
            <label className="lecture-summary-label">강의 소개 <small>선택</small><textarea rows={2} maxLength={2000} placeholder="강의 목록에서 볼 짧은 메모" value={draft.description} onChange={(event) => editDraft({ ...draft, description: event.target.value })} /></label>
            <div className="lecture-section-title"><h2>강의 필기</h2>{shouldSaveDraft && <span>저장할 변경 내용이 있어요</span>}</div>
            <div className="lecture-capture">
              <InputTools destination="강의 필기" limit={blockTextLimit} onApply={(text) => {
                if (draft.blocks.length >= blockLimit) return "필기 블록이 가득 찼어요.";
                add("text", undefined, text);
              }} />
              {!draft.blocks.length && <p>복사한 필기를 붙여넣거나 아래에서 본문 블록을 추가하세요.</p>}
            </div>
            {draft.blocks.map((block, index) => <div className="lecture-block" key={block.id} id={"block-" + block.id}>
              <div className="block-head">
                <span>{tools.find((tool) => tool.kind === block.kind)?.label}</span>
                <div className="block-actions">
                  <button className="icon-button" type="button" disabled={index === 0} title="위로 이동" aria-label="블록 위로 이동" onClick={() => move(index, -1)}><ChevronUp size={18} /></button>
                  <button className="icon-button" type="button" disabled={index === draft.blocks.length - 1} title="아래로 이동" aria-label="블록 아래로 이동" onClick={() => move(index, 1)}><ChevronDown size={18} /></button>
                  <button className="icon-button danger" type="button" title="블록 삭제" aria-label="블록 삭제" onClick={() => {
                    if ((block.kind === "drawing" ? block.strokes.length : block.text.trim()) && !window.confirm("이 필기 블록을 삭제할까요?")) return;
                    editDraft({ ...draft, blocks: draft.blocks.filter((item) => item.id !== block.id) });
                  }}><Trash2 size={17} /></button>
                </div>
              </div>
              {block.kind !== "drawing" && block.kind !== "code" && block.text.trim() && <InputTools polishOnly
                destination={tools.find((tool) => tool.kind === block.kind)?.label ?? "필기"} current={block.text}
                limit={blockTextLimit} onApply={(text, replace) => {
                  const next = replace ? text : block.text + "\n\n" + text;
                  if (next.length > blockTextLimit) return "블록이 너무 길어요. 새 본문 블록에 나누어 추가해 주세요.";
                  update({ ...block, text: next });
                }} />}
              {block.kind === "drawing" ? <Drawing strokes={block.strokes} edit={(strokes) => update({ ...block, strokes })} />
                : <textarea aria-label={tools.find((tool) => tool.kind === block.kind)?.label} className={"lecture-textarea " + block.kind}
                    placeholder={block.kind === "list" ? "한 줄에 한 항목씩 입력하세요." : block.kind === "heading" ? "소제목 입력" : "필기 내용을 입력하거나 붙여 넣으세요."}
                    rows={block.kind === "heading" ? 1 : 4} maxLength={blockTextLimit} value={block.text}
                    onChange={(event) => update({ ...block, text: event.target.value })} />}
              {index < draft.blocks.length - 1 && <details className="insert-block"><summary><Plus size={15} /> 여기서 블록 추가</summary>{addTools(block.id)}</details>}
            </div>)}
            {addTools()}
          </fieldset> : <>
            <h1 className="lecture-title"><LinkedTerms text={draft.title || "제목 없는 강의"} /></h1>
            <LectureContent draft={draft} />
          </>}
        </>}
      </div>
    </form>
  </main>;
}
