"use client";

import { BookOpen, Check, Pencil } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, RequestError } from "./api-client";
import InputTools from "./input-tools";
import { LinkedTerms } from "./glossary";
import { Drawing } from "./lecture-drawing";
import { blockLimit, blocksSchema, blockTextLimit, documentBytes, type Block } from "./lecture-model";
import { formattedRuns, LectureRichText } from "./lecture-rich-text";
import type { Course, CourseFields } from "./study-model";

type Lecture = Course & { blocks: Block[] };
type Draft = CourseFields & { blocks: Block[] };
type StoredDraft = { id: string; revision: number | null; draftVersion?: number; draft: Draft };
const empty: Draft = { title: "", description: "", blocks: [] };

function readDraft(key: string): StoredDraft | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? "null");
    if (!stored || typeof stored.id !== "string" || typeof stored.draft?.title !== "string" ||
        typeof stored.draft?.description !== "string" || !blocksSchema.safeParse(stored.draft.blocks).success) return null;
    return stored;
  } catch {
    return null;
  }
}

function FormattedBlock({ block }: { block: Exclude<Block, { kind: "drawing" }> }) {
  return formattedRuns(block).map(({ text, marks }, index) => {
    const content = <LinkedTerms text={text} />;
    return <span key={index} style={{ fontWeight: marks.includes("bold") ? 700 : undefined,
      textDecoration: marks.includes("underline") ? "underline" : undefined }}>{content}</span>;
  });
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
        if (block.kind === "heading") return <h2 key={block.id} id={"heading-" + block.id} className="formatted-text"><FormattedBlock block={block} /></h2>;
        if (block.kind === "code") return <pre key={block.id}><code>{block.text}</code></pre>;
        if (block.kind === "list") return <ul key={block.id}>{block.text.split("\n").filter((line) => line.trim()).map((line, index) => <li key={index}><LinkedTerms text={line} /></li>)}</ul>;
        return <p key={block.id} className="formatted-text"><FormattedBlock block={block} /></p>;
      })}
      {!draft.blocks.length && !draft.description && <div className="empty"><BookOpen className="muted-icon" size={24} /><strong>아직 필기한 내용이 없어요</strong><p>편집에서 본문이나 그림을 추가해 보세요.</p></div>}
    </div>
  </>;
}

export default function LectureEditor({ id }: { id: string }) {
  const isNew = id === "new";
  const storage = useRef("");
  const cloudVersion = useRef(0);
  const synced = useRef<Draft | null>(null);
  const syncing = useRef(false);
  const blocked = useRef(false);
  const [syncMessage, setSyncMessage] = useState("");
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
  const [draftSaved, setDraftSaved] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const [versions, setVersions] = useState<{ time: number; draft: Draft }[]>([]);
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
      const query = new URL(window.location.href);
      courseId.current = record?.id || query.searchParams.get("draft") || crypto.randomUUID();
      if (isNew && !query.searchParams.has("draft")) {
        query.searchParams.set("draft", courseId.current);
        window.history.replaceState(null, "", query);
      }
      const cloud = await apiRequest<{ owner: string; version: number; revision: number | null; draft: Draft | null;
        versions: typeof versions }>(`lecture-drafts?id=${courseId.current}`);
      if (myAttempt !== attempt.current) return;
      storage.current = "problem-notebook:lecture:" + cloud.owner + ":" + courseId.current;
      const local = readDraft(storage.current);
      const previous = readDraft("problem-notebook:lecture:" + id);
      const remote = cloud.revision === serverRevision ? cloud.draft : null;
      const base = remote ?? server;
      synced.current = base;
      cloudVersion.current = cloud.version;
      setOriginal(server);
      setVersions(cloud.versions);
      setRevision(serverRevision);
      if (local && local.revision === serverRevision && local.draftVersion === cloud.version) {
        setDraft(local.draft);
        setMode("edit");
      } else {
        setDraft(base);
        setAvailableDraft(local ?? previous);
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
        localStorage.setItem(storage.current, JSON.stringify({ id: courseId.current, revision, draftVersion: cloudVersion.current, draft }));
        setDraftSaved(true);
      } catch {
        // The editor can still save to the server when browser storage is unavailable.
      }
    };
    restoreOnRefresh.current = store;
  }, [draft, shouldSaveDraft, revision]);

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

  function editDraft(next: Draft) {
    setDraft(next);
    setSaved(false);
    setDraftSaved(false);
    setSyncMessage("");
    if (id !== "new") {
      try { localStorage.setItem("problem-notebook:last-lecture", id); } catch { /* Optional shortcut. */ }
    }
  }

  const tick = useRef<() => void>(() => {});
  useEffect(() => {
    tick.current = () => {
      restoreOnRefresh.current?.();
      if (!ready || mode === "read" || !blocksSchema.safeParse(draft.blocks).success ||
        new TextEncoder().encode(JSON.stringify(draft.blocks)).length > documentBytes) return;
      if (!shouldSaveDraft || syncing.current || savingRef.current || blocked.current || synced.current === draft) return;
      syncing.current = true;
      void syncDraft(draft).catch(reportSyncError).finally(() => { syncing.current = false; });
    };
  });
  useEffect(() => {
    const timer = window.setInterval(() => tick.current(), 10_000);
    const storeWhenHidden = () => {
      if (document.visibilityState === "hidden") restoreOnRefresh.current?.();
    };
    document.addEventListener("visibilitychange", storeWhenHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", storeWhenHidden);
    };
  }, []);

  function reportSyncError(error: unknown) {
    if (error instanceof RequestError && error.status === 409) {
      blocked.current = true;
      setSyncMessage("다른 기기의 수정본이 있어요. 새로고침 후 이어 쓸 초안을 선택하세요.");
    } else setSyncMessage("동기화 대기 중 · 연결되면 다시 시도해요.");
  }

  async function syncDraft(snapshot: Draft) {
    const result = await apiRequest<{ version: number }>("lecture-drafts", "PUT", {
      id: courseId.current, version: cloudVersion.current, revision, draft: snapshot,
    });
    cloudVersion.current = result.version;
    synced.current = snapshot;
    restoreOnRefresh.current?.();
    setSyncMessage("다른 기기에서도 이어 쓸 수 있어요");
    if (versions[0] && Date.now() - versions[0].time < 300_000) return;
    const history = await apiRequest<{ versions: typeof versions }>(`lecture-drafts?id=${courseId.current}`);
    setVersions(history.versions);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || !ready) return;
    if (syncing.current || blocked.current) {
      setFormError(blocked.current ? "새로고침 후 이어 쓸 초안을 선택하세요." : "동기화가 끝난 뒤 저장해 주세요.");
      return;
    }
    if (!draft.title.trim()) {
      setFormError("강의 제목을 입력해 주세요.");
      setMode("edit");
      return;
    }
    if (!blocksSchema.safeParse(draft.blocks).success) {
      setFormError("필기 분량이 한도를 넘었어요. 일부를 다른 노트로 옮겨 주세요.");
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
      if (synced.current !== draft) await syncDraft(draft);
      const isCreating = revision === null;
      const { record } = await apiRequest<{ record: Course }>("study", isCreating ? "POST" : "PATCH", {
        entity: "course", id: courseId.current, revision: revision ?? undefined, ...draft,
      });
      const stored = { ...draft, title: record.title, description: record.description };
      restoreOnRefresh.current = null;
      try { localStorage.removeItem(storage.current); sessionStorage.removeItem(storage.current); } catch { /* Optional browser draft. */ }
      setDraft(stored);
      setOriginal(stored);
      setRevision(record.revision);
      setAvailableDraft(null);
      setSaved(true);
      if (isCreating) {
        try { localStorage.setItem("problem-notebook:last-lecture", record.id); } catch { /* Optional shortcut. */ }
        window.location.replace("/lecture/" + record.id + "#edit");
      }
    } catch (error) {
      setFormError(error instanceof RequestError && error.status === 409
        ? "다른 화면에서 강의가 수정됐어요. 새로고침한 뒤 최신 내용과 임시 초안을 확인해 주세요."
        : error instanceof Error ? error.message : "강의 노트를 저장하지 못했어요.");
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }

  return <main className={"lecture-page" + (mode === "edit" ? " lecture-page-edit" : "")}>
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
              editDraft(availableDraft.draft);
              setAvailableDraft(null);
              setEditorVersion(version => version + 1);
              setMode("edit");
            }}>임시 초안 불러오기</button>
          </div>}
          {formError && <p className="form-error lecture-error" role="alert">{formError}</p>}
          {mode === "edit" ? <fieldset className="lecture-editor-fields" disabled={saving}>
            <label className="lecture-title-label">강의 제목<input className="lecture-title-input" maxLength={120} required placeholder="강의 제목" value={draft.title} onChange={(event) => editDraft({ ...draft, title: event.target.value })} /></label>
            <label className="lecture-summary-label">강의 소개 <small>선택</small><textarea rows={2} maxLength={2000} placeholder="강의 목록에서 볼 짧은 메모" value={draft.description} onChange={(event) => editDraft({ ...draft, description: event.target.value })} /></label>
            {draftSaved && shouldSaveDraft && <span className="lecture-draft-status" role="status">{syncMessage || "이 기기에 임시저장됨"}</span>}
            <details className="lecture-capture">
              <summary>힌트 · 붙여넣기 및 AI 도구</summary>
              <p>필기는 본문에 바로 붙여넣을 수 있어요. 손그림은 필요한 줄에서 추가하세요.</p>
              <InputTools destination="강의 필기" limit={blockTextLimit} onApply={(text) => {
                if (draft.blocks.length >= blockLimit) return "필기 분량이 한도를 넘었어요.";
                editDraft({ ...draft, blocks: [...draft.blocks, { id: crypto.randomUUID(), kind: "text", text }] });
                setEditorVersion(version => version + 1);
              }} />
            </details>
            {versions.length > 0 && <details className="lecture-versions">
              <summary>복원 기록</summary>
              {versions.map(({ time, draft: previous }) => <button key={time} type="button" className="secondary" onClick={() => {
                if (!window.confirm("이 시점의 강의 내용으로 복원할까요?")) return;
                editDraft(previous);
                setEditorVersion(version => version + 1);
              }}>{new Date(time).toLocaleString("ko-KR")} 복원</button>)}
            </details>}
            <LectureRichText key={editorVersion} blocks={draft.blocks} disabled={saving} onChange={blocks => editDraft({ ...draft, blocks })} />
          </fieldset> : <>
            <h1 className="lecture-title"><LinkedTerms text={draft.title || "제목 없는 강의"} /></h1>
            <LectureContent draft={draft} />
          </>}
        </>}
      </div>
    </form>
  </main>;
}
