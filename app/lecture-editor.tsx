"use client";

import { ArrowRight, BookOpen, Check, ChevronDown, Pencil } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, RequestError } from "./api-client";
import InputTools from "./input-tools";
import { LinkedTerms } from "./glossary";
import { Drawing } from "./lecture-drawing";
import { blockLimit, blocksSchema, blockTextLimit, documentBytes, draftBlocks, type Block } from "./lecture-model";
import { formattedRuns, LectureRichText, listLines } from "./lecture-rich-text";
import type { Course, CourseFields } from "./study-model";

type Lecture = Course & { blocks: Block[] };
type Draft = CourseFields & { blocks: Block[] };
type StoredDraft = { id: string; revision: number | null; draftVersion?: number; draft: Draft };
const empty: Draft = { title: "", description: "", blocks: [] };

// 브라우저에 남긴 초안은 한도를 넘어도 읽는다. 버리면 쓴 글이 사라진다. 한도는 저장할 때 확인한다.
function readDraft(read: () => string | null): StoredDraft | null {
  try {
    const stored = JSON.parse(read() ?? "null");
    if (!stored || typeof stored.id !== "string" || typeof stored.draft?.title !== "string" ||
        typeof stored.draft?.description !== "string" || !draftBlocks.safeParse(stored.draft.blocks).success) return null;
    return stored;
  } catch {
    return null;
  }
}

// 블록 id는 고칠 때마다 새로 생겨서 빼고 비교한다.
const comparable = ({ title, description, blocks }: Draft) =>
  JSON.stringify([title, description, blocks.map((block) => ({ ...block, id: undefined }))]);
const sameDraft = (a: Draft, b: Draft) => comparable(a) === comparable(b);

function limitMessage(blocks: Block[]) {
  if (!blocksSchema.safeParse(blocks).success) return "필기 분량이 한도를 넘었어요. 일부를 다른 노트로 옮겨 주세요.";
  if (new TextEncoder().encode(JSON.stringify(blocks)).length > documentBytes) {
    return "강의 노트 용량이 가득 찼어요. 일부를 다른 강의 노트에 옮겨 주세요.";
  }
  return "";
}

function FormattedBlock({ block, from, to }: { block: Exclude<Block, { kind: "drawing" }>; from?: number; to?: number }) {
  return formattedRuns(block, from, to).map(({ text, marks }, index) => {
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
        if (block.kind === "list") return <ul key={block.id}>{listLines(block.text).filter(({ line }) => line.trim())
          .map(({ from, to }) => <li key={from}><FormattedBlock block={block} from={from} to={to} /></li>)}</ul>;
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
  // 이 기기에만 있는, 서버와 다른 초안. 고르기 전에는 편집도 자동 저장도 하지 않아 덮어쓰지 않는다.
  const [conflict, setConflict] = useState<StoredDraft | null>(null);
  // 예전 편집기가 계정 구분 없이 이 탭에 남긴 초안.
  const [availableDraft, setAvailableDraft] = useState<StoredDraft | null>(null);
  // 이 화면에서 고쳤거나 이어 쓰는 중이라 아직 강의에 저장하지 않은 상태.
  const [edited, setEdited] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("read");
  const [loadingError, setLoadingError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const [versions, setVersions] = useState<{ time: number; draft: Draft }[]>([]);
  // 860px 이하 편집 화면이 보여 주는 단계(1 제목, 2 본문). 861px 이상에서는 CSS가 단계를 쓰지 않아 지금처럼 전부 보인다.
  // 불러올 때 초안에 제목이 있으면 2, 없으면 1로 정하고, 그 뒤로는 [다음]·[이전]과 제목 없이 저장할 때만 바꾼다.
  const [phoneStep, setPhoneStep] = useState<1 | 2>(1);
  // 860px 이하 제목 단계에서 강의 소개 입력칸을 펼쳤는지. 소개가 있는 초안을 열거나 불러오면 펼치고, 저절로 접지는 않는다.
  const [introOpen, setIntroOpen] = useState(false);
  const stepCaption = useRef<HTMLParagraphElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const courseId = useRef(id);
  const savingRef = useRef(false);
  const attempt = useRef(0);
  const shouldSaveDraft = ready && edited && !conflict;
  const restoreOnRefresh = useRef<(() => void) | null>(null);
  const unsynced = useRef<() => boolean>(() => false);
  const legacyKey = "problem-notebook:lecture:" + id;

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
      const local = readDraft(() => localStorage.getItem(storage.current));
      const remote = cloud.revision === serverRevision ? cloud.draft : null;
      const base = remote ?? server;
      // 마지막 동기화 뒤에 이 기기에서만 더 쓴 초안은 그대로 이어 쓴다.
      const resumed = local && local.revision === serverRevision && local.draftVersion === cloud.version ? local : null;
      const other = local && !resumed && !sameDraft(local.draft, base) ? local : null;
      const start = resumed?.draft ?? base;
      synced.current = resumed && sameDraft(resumed.draft, base) ? resumed.draft : base;
      cloudVersion.current = cloud.version;
      setOriginal(server);
      setVersions(cloud.versions);
      setRevision(serverRevision);
      setDraft(start);
      // 860px 이하에서는 제목이 있는 강의를 본문 단계부터, 제목이 빈 새 강의를 제목 단계부터 연다. 소개가 있으면 펼쳐 둔다.
      setPhoneStep(start.title.trim() ? 2 : 1);
      setIntroOpen(Boolean(start.description));
      setEdited(Boolean(resumed));
      setConflict(other);
      setAvailableDraft(other ? null : readDraft(() => sessionStorage.getItem(legacyKey)));
      setMode(resumed || isNew || window.location.hash === "#edit" ? "edit" : "read");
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
    unsynced.current = () => synced.current !== draft;
  }, [draft, shouldSaveDraft, revision]);

  useEffect(() => {
    const keepDraft = () => restoreOnRefresh.current?.();
    const warnOnExit = (event: BeforeUnloadEvent) => {
      if (!restoreOnRefresh.current) return;
      keepDraft();
      // 서버에 동기화한 초안은 다시 열면 이어 쓸 수 있어서 경고하지 않는다.
      if (!unsynced.current()) return;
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
    setEdited(true);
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
      if (!shouldSaveDraft || syncing.current || savingRef.current || blocked.current || synced.current === draft) return;
      if (limitMessage(draft.blocks)) {
        setSyncMessage("분량이 한도를 넘어 이 기기에만 저장해요. 일부를 다른 노트로 옮겨 주세요.");
        return;
      }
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
      setSyncMessage("다른 기기의 수정본이 있어요. 새로고침하면 이어 쓸 초안을 고를 수 있어요.");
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

  // 860px 이하에서 단계를 옮긴 뒤 포커스를 단계 표시로 옮기고 맨 위로 스크롤한다. 861px 이상에서는 아무것도 하지 않는다.
  // 입력칸이나 편집기로 옮기면 휴대폰 자판이 올라와 아래에 붙은 버튼 줄을 가린다.
  // 단계 표시는 두 단계 모두 보이므로 바뀐 단계가 그려지기 전에 포커스를 옮겨도 된다.
  // 미리보기에서 저장해 편집으로 돌아올 때는 단계 표시가 아직 없어서, 다시 그린 뒤에 옮긴다.
  function showStep() {
    if (!window.matchMedia("(max-width: 860px)").matches) return;
    const focusCaption = () => stepCaption.current?.focus({ preventScroll: true });
    if (stepCaption.current) focusCaption();
    else requestAnimationFrame(focusCaption);
    window.scrollTo({ top: 0 });
  }

  // 제목 단계의 [다음]과 제목 칸의 Enter. save()와 같은 문구로 제목을 확인하고 본문 단계로 넘긴다.
  // 제목이 비었으면 오류를 보이고 제목 칸에 포커스를 준 채 제목 단계에 남는다.
  function goNext() {
    if (!draft.title.trim()) {
      setFormError("강의 제목을 입력해 주세요.");
      titleInput.current?.focus();
      return;
    }
    setFormError("");
    setPhoneStep(2);
    showStep();
  }

  // 본문 단계의 [이전]. 제목 단계로 돌아가며 오류 문구를 지운다.
  function goBack() {
    setFormError("");
    setPhoneStep(1);
    showStep();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || !ready || conflict) return;
    if (syncing.current || blocked.current) {
      setFormError(blocked.current ? "새로고침 후 이어 쓸 초안을 선택하세요." : "동기화가 끝난 뒤 저장해 주세요.");
      return;
    }
    if (!draft.title.trim()) {
      setFormError("강의 제목을 입력해 주세요.");
      setMode("edit");
      // 860px 이하에서는 제목 단계로 돌아가 오류와 제목 칸을 함께 보인다.
      setPhoneStep(1);
      showStep();
      return;
    }
    const limit = limitMessage(draft.blocks);
    if (limit) {
      setFormError(limit);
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
      try { localStorage.removeItem(storage.current); } catch { /* Optional browser draft. */ }
      setDraft(stored);
      setEdited(false);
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

  // 읽기 화면은 저장한 강의를 보여 준다. 저장하지 않은 초안은 편집과 미리보기에서만 보인다.
  const shown = mode === "read" && !isNew ? original : draft;
  const current = cursor === null ? undefined : draft.blocks[cursor];

  return <main className={"lecture-page" + (mode === "edit" ? " lecture-page-edit" : "")}>
    <form onSubmit={save} noValidate>
      <header className="lecture-header">
        <div className="lecture-bar">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 전체 페이지 이동이어야 beforeunload 경고와 pagehide 초안 저장이 동작한다 */}
          <a className="lecture-back" href="/#courses"><BookOpen size={19} />강의 목록</a>
          {ready && <div className="lecture-actions">
            {saved && <span className="saved-indicator" role="status"><Check size={15} /> 저장됨</span>}
            {mode === "read" ? <button type="button" className="primary" disabled={!!conflict} onClick={() => setMode("edit")}><Pencil size={17} /> 편집</button>
              : <>
                <button className="secondary" type="button" disabled={saving} onClick={() => setMode(mode === "preview" ? "edit" : "preview")}>{mode === "preview" ? "편집으로" : "미리보기"}</button>
                <button className="primary" type="submit" disabled={saving || !!conflict}><Check size={17} />{saving ? "저장 중…" : "저장"}</button>
              </>}
          </div>}
        </div>
      </header>
      <div className="lecture-sheet">
        {!ready ? <div className="empty" role="status">
          {loadingError ? <><p>{loadingError}</p><button className="secondary" type="button" onClick={() => void load()}>다시 불러오기</button></> : "강의를 불러오는 중입니다."}
        </div> : <>
          {conflict && <div className="draft-banner" role="alert">
            <p>이 기기에 서버와 다른 초안이 있어요. 이어 쓸 내용을 골라 주세요. 고르기 전에는 덮어쓰지 않아요.</p>
            <button className="primary" type="button" onClick={() => {
              setConflict(null);
              editDraft(conflict.draft);
              if (conflict.draft.description) setIntroOpen(true);
              setEditorVersion(version => version + 1);
              setMode("edit");
            }}>이 기기의 초안 이어 쓰기</button>
            <button className="secondary" type="button" onClick={() => {
              if (!window.confirm("이 기기의 초안을 지우고 서버의 내용을 쓸까요?")) return;
              try { localStorage.removeItem(storage.current); } catch { /* Optional browser draft. */ }
              setConflict(null);
            }}>서버의 내용 쓰기</button>
          </div>}
          {availableDraft && <div className="draft-banner">
            <p>이 탭에 전에 쓰던 임시 초안이 있어요.</p>
            <button className="secondary" type="button" onClick={() => {
              editDraft(availableDraft.draft);
              if (availableDraft.draft.description) setIntroOpen(true);
              setAvailableDraft(null);
              try { sessionStorage.removeItem(legacyKey); } catch { /* Optional browser draft. */ }
              setEditorVersion(version => version + 1);
              setMode("edit");
            }}>임시 초안 불러오기</button>
          </div>}
          {mode === "read" && !conflict && !sameDraft(draft, original) && <div className="draft-banner" role="status">
            <p>저장하지 않은 초안이 있어요. ‘편집’을 누르면 이어 쓸 수 있어요.</p>
          </div>}
          {formError && <p className="form-error lecture-error" role="alert">{formError}</p>}
          {mode === "edit" ? <fieldset className="lecture-editor-fields" data-step={phoneStep} disabled={saving || !!conflict}>
            <p className="lecture-step" ref={stepCaption} tabIndex={-1}>{phoneStep === 1 ? "1/2 · 제목" : "2/2 · 본문"}</p>
            <label className="lecture-title-label" data-group="title">강의 제목<input ref={titleInput} className="lecture-title-input" maxLength={120} required placeholder="강의 제목" value={draft.title}
              onChange={(event) => editDraft({ ...draft, title: event.target.value })}
              onKeyDown={(event) => {
                // 860px 이하에서는 Enter가 저장 대신 [다음]처럼 본문 단계로 넘긴다. 861px 이상에서는 지금처럼 폼을 제출해 저장한다.
                // 한글 조합 중인 Enter(isComposing)와 조합을 끝내는 Enter(Safari는 keyCode 229로 알린다)로는 넘어가지 않는다.
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229 ||
                  !window.matchMedia("(max-width: 860px)").matches) return;
                event.preventDefault();
                goNext();
              }} /></label>
            <button className="lecture-intro-toggle" type="button" data-group="title" aria-expanded={introOpen} aria-controls="lecture-intro"
              onClick={() => setIntroOpen((open) => !open)}>강의 소개 (선택)<ChevronDown size={17} aria-hidden="true" /></button>
            <label className="lecture-summary-label" id="lecture-intro" data-group="title">강의 소개 <small>선택</small><textarea rows={2} maxLength={2000} placeholder="강의 목록에서 볼 짧은 메모" value={draft.description} onChange={(event) => editDraft({ ...draft, description: event.target.value })} /></label>
            {draftSaved && shouldSaveDraft && <span className="lecture-draft-status" role="status">{syncMessage || "이 기기에 임시저장됨"}</span>}
            <details className="lecture-capture" data-group="body">
              <summary>힌트 · 붙여넣기 및 AI 도구</summary>
              <p>필기는 본문에 바로 붙여넣을 수 있어요. 손그림은 필요한 줄에서 추가하세요. 다듬을 문단에 커서를 두면 그 문단만 고칠 수 있어요.</p>
              <InputTools destination="강의 필기" limit={blockTextLimit} onApply={(text) => {
                if (draft.blocks.length >= blockLimit) return "필기 분량이 한도를 넘었어요.";
                editDraft({ ...draft, blocks: [...draft.blocks, { id: crypto.randomUUID(), kind: "text", text }] });
                setEditorVersion(version => version + 1);
              }} />
              {current && current.kind !== "drawing" && current.kind !== "code" && current.text.trim() &&
                <InputTools key={cursor} polishOnly destination="커서가 있는 문단" current={current.text} limit={blockTextLimit} onApply={(text, replace) => {
                  const next = replace ? text : current.text + "\n\n" + text;
                  if (next.length > blockTextLimit) return "문단이 너무 길어요. 새 문단에 나누어 추가해 주세요.";
                  // 글을 바꾸면 굵게·밑줄 위치가 맞지 않아 지운다.
                  const changed = { ...current, text: next, ...(replace && { marks: undefined }) };
                  editDraft({ ...draft, blocks: draft.blocks.map((block, index) => index === cursor ? changed : block) });
                  setEditorVersion(version => version + 1);
                }} />}
            </details>
            {versions.length > 0 && <details className="lecture-versions" data-group="body">
              <summary>복원 기록</summary>
              {versions.map(({ time, draft: previous }) => <button key={time} type="button" className="secondary" onClick={() => {
                if (!window.confirm("이 시점의 강의 내용으로 복원할까요?")) return;
                editDraft(previous);
                if (previous.description) setIntroOpen(true);
                setEditorVersion(version => version + 1);
              }}>{new Date(time).toLocaleString("ko-KR")} 복원</button>)}
            </details>}
            <LectureRichText key={editorVersion} blocks={draft.blocks} disabled={saving || !!conflict}
              onChange={blocks => editDraft({ ...draft, blocks })} onCursor={setCursor} />
            <div className="lecture-step-actions">
              <button className="secondary" type="button" data-group="body" onClick={goBack}>이전</button>
              <button className="primary" type="button" data-group="title" onClick={goNext}>다음<ArrowRight size={17} aria-hidden="true" /></button>
              <button className="primary" type="submit" data-group="body"><Check size={17} />{saving ? "저장 중…" : "저장"}</button>
            </div>
          </fieldset> : <>
            <h1 className="lecture-title"><LinkedTerms text={shown.title || "제목 없는 강의"} /></h1>
            <LectureContent draft={shown} />
          </>}
        </>}
      </div>
    </form>
  </main>;
}
