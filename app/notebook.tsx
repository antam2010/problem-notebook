"use client";
import MobileStart from "./mobile-start";

import {
  BookA, BookOpen, CalendarDays, FileText, GraduationCap, Plus, SlidersHorizontal, UserCog, X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { blankCount, blankLimit, fieldsSchema, parseProblemPaste, titleOf, validAnswers, type Fields, type Note } from "./note";
import { apiRequest, RequestError } from "./api-client";
import ProblemEditor from "@/features/problems/problem-editor";
import EditorPanel from "@/features/problems/editor-panel";
import ProblemList, { type ProblemFilter } from "@/features/problems/problem-list";
import type { ExamAppearance } from "@/features/problems/problem-card";
import MobileTabBar from "@/features/shell/mobile-tab-bar";
import { AssistantResume } from "./study-assistant";
import { GlossaryPanel } from "./glossary";
import StudyPanels from "./study-panels";
import PromptSettings from "./prompt-settings";
import AdminModels from "./admin-models";
import { adminPageId, isAdminSession, menuPages } from "./admin-models-model";
import type { Course, Exam, Study } from "./study-model";
import { canSignOut, hasPromptSettings } from "@notebook-runtime/account";

const emptyFields: Fields = { problem: "", answer: "", blankAnswers: [] };
const navigation = [
  { id: "notes", label: "문제", title: "문제 노트", icon: FileText, description: "문제를 기록하고, 답과 출제 이력을 다시 펼쳐 보세요." },
  { id: "exams", label: "시험 기록", title: "시험 기록", icon: CalendarDays, description: "시험 날짜와 그날 나온 문제를 출제 순서대로 모아 보세요." },
  { id: "courses", label: "강의", title: "강의", icon: GraduationCap, description: "강의를 기록하고 관련 시험을 한곳에서 확인하세요." },
  { id: "glossary", label: "용어사전", title: "용어사전", icon: BookA, description: "용어와 뜻을 등록하고, 강의와 시험에서 바로 확인하세요." },
  { id: "prompts", label: "AI 지시문", title: "AI 지시문", icon: SlidersHorizontal, description: "AI 도우미가 따르는 지시문을 고치고, 언제든 기본값으로 되돌리세요." },
  { id: adminPageId, label: "계정 AI 모델", title: "계정 AI 모델", icon: UserCog, description: "계정마다 쓸 수 있는 AI 모델과 기본 모델을 정하세요." },
] as const;
// Sites 판은 AI가 늘 꺼져 있어 지시문 메뉴를 보여 주지 않는다.
// 관리자 메뉴는 세션 확인 뒤에 menuPages로 거른다.
const runtimePages = navigation.filter((page) => hasPromptSettings || page.id !== "prompts");

type View = (typeof navigation)[number]["id"];
const emptyStudy: Study = { courses: [], exams: [] };

export default function Notebook() {
  const router = useRouter();
  async function signOut() {
    await fetch("/api/session", { method: "DELETE" }).catch(() => null);
    router.replace("/login");
  }
  const [notes, setNotes] = useState<Note[]>([]);
  // 문제 편집 패널이 열려 있는지. 작성 중인 내용(fields, editing 등)은 따로 있어서 패널을 닫아도 남는다.
  const [editorOpen, setEditorOpen] = useState(false);
  // 860px 이하에서 편집 패널이 보여 주는 단계(1 문제, 2 답). 패널을 닫아도 그대로 두고,
  // 새로 작성을 시작할 때(resetEditor·editNote) 1로 돌린다.
  const [phoneStep, setPhoneStep] = useState<1 | 2>(1);
  const [requestedView, setView] = useState<View>("notes");
  // 세션 확인이 관리자라고 답하기 전에는 관리자 메뉴와 화면을 보이지 않는다.
  const [admin, setAdmin] = useState(false);
  const pages = menuPages(runtimePages, admin);
  // 주소에 #accounts가 있어도 관리자가 아니면 문제 화면이다.
  const view: View = requestedView === adminPageId && !admin ? "notes" : requestedView;
  // 앱 안에서 화면을 옮긴 뒤에는 모바일 첫 화면이 새 메모로 넘기지 않는다.
  const [movedInApp, setMovedInApp] = useState(false);
  const [study, setStudy] = useState<Study>(emptyStudy);
  const [studyLoading, setStudyLoading] = useState(true);
  const [studyError, setStudyError] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [examFocus, setExamFocus] = useState<string | null>(null);
  const [noteFocus, setNoteFocus] = useState<string | null>(null);
  const [examSelection, setExamSelection] = useState("");
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [reviewBlanks, setReviewBlanks] = useState(false);
  const [focusNewNote, setFocusNewNote] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);
  const [fields, setFields] = useState<Fields>(emptyFields);
  const [editing, setEditing] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [filter, setFilter] = useState<ProblemFilter>("all");
  const [query, setQuery] = useState("");
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const [sampleVisible, setSampleVisible] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<Note | null>(null);
  const problemField = useRef<HTMLTextAreaElement>(null);
  const listSection = useRef<HTMLElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const pendingRequest = useRef(false);
  const requestVersion = useRef(0);
  const studyVersion = useRef(0);
  const createId = useRef("");
  const initialFields = editing ?? emptyFields;
  const isDirty = fields.problem !== initialFields.problem || fields.answer !== initialFields.answer ||
    JSON.stringify(fields.blankAnswers) !== JSON.stringify(initialFields.blankAnswers);
  const blanks = blankCount(fields.problem);

  function changeProblem(problem: string, pasted?: Fields) {
    setFormError("");
    if (pasted) {
      if (fields.blankAnswers.some(Boolean) && pasted.problem !== fields.problem) setReviewBlanks(true);
      setFields(pasted);
      return;
    }
    const count = blankCount(problem);
    if ((blanks || count) && fields.blankAnswers.some(Boolean) && problem !== fields.problem) setReviewBlanks(true);
    if (!count) setReviewBlanks(false);
    setFields({
      problem,
      answer: fields.answer,
      blankAnswers: fields.blankAnswers,
    });
  }

  function applyProblemPaste(text: string, replace: boolean) {
    const whole = replace || !fields.problem;
    const parsed = whole ? parseProblemPaste(text) : null;
    if (parsed && !fieldsSchema.safeParse(parsed).success) return "문제 또는 답이 너무 길어요.";
    const problem = parsed?.problem ?? (whole ? text : fields.problem + "\n\n" + text);
    if (problem.length > 20000) return "문제 본문은 최대 20,000자예요.";
    changeProblem(problem, parsed ?? undefined);
  }

  function goHome(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMovedInApp(true);
    setView("notes");
    setFilter("all");
    setQuery("");
    if (window.location.hash) window.history.pushState(null, "", "/");
    window.scrollTo({ top: 0 });
  }

  async function refresh() {
    if (pendingRequest.current) return;
    const version = ++requestVersion.current;
    try {
      const result = await apiRequest<{ notes: Note[] }>("notes");
      if (version !== requestVersion.current) return;
      setNotes(result.notes);
      setLoadError("");
      setLoginRequired(false);
    } catch (error) {
      if (version !== requestVersion.current) return;
      setLoadError(error instanceof Error ? error.message : "문제를 불러오지 못했습니다.");
      setLoginRequired(error instanceof RequestError && error.status === 401);
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }

  async function refreshStudy() {
    const version = ++studyVersion.current;
    try {
      const result = await apiRequest<Study>("study");
      if (version !== studyVersion.current) return;
      setStudy(result);
      setStudyError("");
    } catch (error) {
      if (version !== studyVersion.current) return;
      setStudyError(error instanceof Error ? error.message : "시험과 강의 기록을 불러오지 못했어요.");
    } finally {
      if (version === studyVersion.current) setStudyLoading(false);
    }
  }

  useEffect(() => {
    function syncView() {
      const location = window.location.hash.slice(1);
      setView(runtimePages.find((page) => page.id === location)?.id ?? "notes");
    }
    syncView();
    function moveView() {
      setMovedInApp(true);
      syncView();
    }
    window.addEventListener("hashchange", moveView);
    window.addEventListener("popstate", moveView);
    const refreshAfterAssistant = () => { void refresh(); void refreshStudy(); };
    window.addEventListener("assistant-committed", refreshAfterAssistant);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 해시로 화면을 맞추고 문제·학습 목록을 처음 불러온다. setState는 await 뒤에만 있다
    void refresh();
    void refreshStudy();
    void isAdminSession(() => apiRequest("session")).then(setAdmin);
    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refresh();
        void refreshStudy();
      }
    }
    window.addEventListener("focus", onVisibilityChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      requestVersion.current++;
      studyVersion.current++;
      window.removeEventListener("hashchange", moveView);
      window.removeEventListener("popstate", moveView);
      window.removeEventListener("assistant-committed", refreshAfterAssistant);
      window.removeEventListener("focus", onVisibilityChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (view === "notes" && noteFocus) {
      const card = document.getElementById("note-" + noteFocus);
      if (card) {
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: "nearest" });
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 카드가 생긴 뒤 포커스 요청을 한 번 처리하고 지운다
        setNoteFocus(null);
      }
    }
  }, [view, noteFocus, notes]);

  function navigate(next: View) {
    if (view === next) return;
    window.history.pushState(null, "", "#" + next);
    setMovedInApp(true);
    setView(next);
    window.scrollTo({ top: 0 });
  }

  function openExam(id: string) {
    setCourseFilter("");
    setExamFocus(id);
    navigate("exams");
  }

  function openNote(id: string) {
    setFilter("all");
    setQuery("");
    setEditorOpen(false);
    setNoteFocus(id);
    navigate("notes");
  }

  function addExamNote(id: string) {
    if (busy || (isDirty && !window.confirm("작성 중인 내용을 닫고 이 시험에 새 문제를 기록할까요?"))) return;
    resetEditor();
    setMessage("");
    setExamSelection(id);
    setMetadataOpen(true);
    setFocusNewNote(true);
    navigate("notes");
  }

  useEffect(() => {
    if (view === "notes" && focusNewNote && !loading && !loginRequired) {
      focusEditor();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 편집기를 쓸 수 있을 때 포커스 요청을 한 번 처리하고 지운다
      setFocusNewNote(false);
    }
  }, [view, focusNewNote, loading, loginRequired]);

  function openCourseExams(id: string) {
    setCourseFilter(id);
    setExamFocus(null);
    navigate("exams");
  }

  function onStudySaved(type: "course" | "exam", record: Course | Exam) {
    setStudy((previous) => type === "course" && "description" in record
      ? { ...previous, courses: [...previous.courses.filter((item) => item.id !== record.id), record].sort((a, b) => a.title.localeCompare(b.title, "ko")) }
      : type === "exam" && "noteIds" in record
        ? { ...previous, exams: [...previous.exams.filter((item) => item.id !== record.id), record].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "ko")) }
        : previous);
    void refreshStudy();
  }

  function onStudyDeleted(type: "course" | "exam", id: string) {
    setStudy((previous) => type === "course"
      ? { ...previous, courses: previous.courses.filter((item) => item.id !== id) }
      : { ...previous, exams: previous.exams.filter((item) => item.id !== id) });
    if (type === "course" && id === courseFilter) setCourseFilter("");
    if (type === "exam" && id === examFocus) setExamFocus(null);
    void refreshStudy();
  }

  const examHistory = new Map<string, ExamAppearance[]>();
  for (const exam of study.exams) {
    exam.noteIds.forEach((id, index) => {
      const history = examHistory.get(id) ?? [];
      history.push({ exam, number: exam.questionNumbers[index] });
      examHistory.set(id, history);
    });
  }

  // 편집 패널을 연다. 패널이 열린 뒤 문제 입력칸에 포커스를 주는 것은 EditorPanel이 맡는다.
  function focusEditor() {
    setEditorOpen(true);
  }

  // 작성 중인 내용을 모두 비우고 편집 패널도 닫는다.
  function resetEditor() {
    setEditorOpen(false);
    setFields(emptyFields);
    setEditing(null);
    setMetadataOpen(false);
    setReviewBlanks(false);
    setFormError("");
    setPhoneStep(1);
    createId.current = "";
  }

  function newNote() {
    if (busy) return;
    if (editing) {
      if (isDirty && !window.confirm("작성 중인 수정 내용을 닫고 새 문제를 기록할까요?")) return;
      resetEditor();
      setMessage("");
    }
    focusEditor();
  }

  function editNote(note: Note) {
    if (busy || (editing?.id === note.id && editing.revision === note.revision)) {
      focusEditor();
      return;
    }
    if (isDirty && !window.confirm("작성 중인 내용을 닫고 선택한 문제를 수정할까요?")) return;
    setFields({ problem: note.problem, answer: note.answer, blankAnswers: note.blankAnswers });
    setReviewBlanks(false);
    setEditing(note);
    setMetadataOpen(false);
    setFormError("");
    setPhoneStep(1);
    setMessage("");
    createId.current = "";
    focusEditor();
  }

  // 860px 이하 문제 단계의 [다음]. save()와 같은 검사·문구로 문제를 확인하고 답 단계로 넘긴다.
  // 못 넘기면 오류를 보이고 문제 입력칸에 포커스를 준다. 넘겼으면 true를 돌려준다.
  function nextStep() {
    if (!fields.problem.trim()) {
      setFormError("문제 내용을 입력해 주세요.");
      problemField.current?.focus();
      return false;
    }
    if (blanks > blankLimit) {
      setFormError("빈칸은 한 문제에 100개까지 입력할 수 있어요.");
      problemField.current?.focus();
      return false;
    }
    setFormError("");
    setPhoneStep(2);
    return true;
  }

  // 답 단계의 [이전]. 문제 단계로 돌아가며 오류 문구를 지운다.
  function previousStep() {
    setFormError("");
    setPhoneStep(1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRequest.current) return;
    if (!fields.problem.trim()) {
      setFormError("문제 내용을 입력해 주세요.");
      problemField.current?.focus();
      return;
    }
    if (blanks > blankLimit) {
      setFormError("빈칸은 한 문제에 100개까지 입력할 수 있어요.");
      return;
    }
    if (reviewBlanks && blanks) {
      setFormError("빈칸과 답이 맞게 연결됐는지 확인해 주세요.");
      return;
    }
    const payload = {
      ...fields,
      answer: blanks ? "" : fields.answer,
      blankAnswers: Array.from({ length: blanks }, (_, index) => fields.blankAnswers[index] ?? ""),
    };
    if (!fieldsSchema.safeParse(payload).success || !validAnswers(payload)) {
      setFormError("문제와 답의 길이를 확인해 주세요.");
      return;
    }
    pendingRequest.current = true;
    requestVersion.current++;
    setBusy(true);
    setFormError("");
    setMessage("");
    try {
      const existing = editing && { id: editing.id, revision: editing.revision };
      if (!existing && !createId.current) createId.current = crypto.randomUUID();
      const examId = !existing && examSelection ? examSelection : undefined;
      const { note } = await apiRequest<{ note: Note }>(
        "notes", existing ? "PATCH" : "POST", { ...payload, ...(existing || { id: createId.current, examId }) },
      );
      if (examId) void refreshStudy();
      setNotes((previous) => [note, ...previous.filter((item) => item.id !== note.id)]);
      resetEditor();
      if (!existing) {
        setFilter("all");
        setQuery("");
        if (!examId && window.matchMedia("(max-width: 640px)").matches) {
          listSection.current?.scrollIntoView({ block: "start" });
        }
      }
      setMessage(existing ? "수정 내용을 저장했습니다." : examId ? "문제를 저장하고 시험에 연결했습니다." : "문제를 저장했습니다.");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "저장에 실패했습니다.");
    } finally {
      pendingRequest.current = false;
      setBusy(false);
      void refresh();
    }
  }

  async function removeNote() {
    if (!confirmDelete || pendingRequest.current) return;
    pendingRequest.current = true;
    requestVersion.current++;
    setBusy(true);
    setMessage("");
    try {
      await apiRequest("notes", "DELETE", { id: confirmDelete.id, revision: confirmDelete.revision });
      void refreshStudy();
      setNotes((previous) => previous.filter((item) => item.id !== confirmDelete.id));
      if (editing?.id === confirmDelete.id) resetEditor();
      setMessage("문제를 삭제했습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "삭제에 실패했습니다.");
    } finally {
      deleteDialog.current?.close();
      pendingRequest.current = false;
      setBusy(false);
      void refresh();
    }
  }

  function confirmProblemDeletion(note: Note) {
    setConfirmDelete(note);
    deleteDialog.current?.showModal();
  }

  function toggleSolution(id: string) {
    setOpenNotes((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const currentPage = navigation.find((page) => page.id === view)!;

  function menu(className: string) {
    return <nav className={className} aria-label="메인 메뉴">
      {pages.map(({ id, label, icon: Icon }) => (
        <a key={id} href={"#" + id} aria-current={view === id ? "page" : undefined}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate(id);
          }}><Icon size={19} /><span>{label}</span></a>
      ))}
    </nav>;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- goHome이 일반 클릭을 그 자리에서 처리하고 수정키 클릭은 브라우저에 맡긴다 */}
        <a aria-label="문제노트 메인" className="brand" href="/" onClick={goHome}><span className="brand-icon"><BookOpen size={23} /></span><span>문제노트</span></a>
        {menu("side-nav")}
        {view === "notes" && <button className="side-new" type="button" onClick={newNote} disabled={busy}><Plus size={19} /> 새 문제</button>}
        <div className="side-foot">
          <span className="side-label">개인 노트</span>
          {canSignOut && <button className="side-sign-out" type="button" onClick={() => void signOut()}>로그아웃</button>}
        </div>
      </aside>
      <main>
        <div className="workspace">
          {view === "notes" && !editorOpen && <MobileStart autoOpen={!movedInApp} />}
          {/* 설명 문단은 860px 이하에서 CSS로 숨긴다. */}
          <header className="page-header">
            <h1>{currentPage.title}</h1>
            <p>{currentPage.description}</p>
          </header>
          {view === "notes" && <AssistantResume />}
          {view === adminPageId ? <AdminModels /> : view === "prompts" ? <PromptSettings /> : view === "glossary" ? <GlossaryPanel /> : view !== "notes" ? <StudyPanels key={view} view={view} study={study} notes={notes}
            loading={studyLoading} error={studyError} retry={() => { void refreshStudy(); void refresh(); }}
            courseFilter={courseFilter} setCourseFilter={setCourseFilter} examFocus={examFocus} setExamFocus={setExamFocus}
            openCourseExams={openCourseExams} openNote={openNote} addExamNote={addExamNote} onSaved={onStudySaved} onDeleted={onStudyDeleted} />
          : <div className="note-workspace">
            <ProblemList notes={notes} sectionRef={listSection} examHistory={examHistory} openNotes={openNotes}
              sampleVisible={sampleVisible} query={query} filter={filter} loading={loading} loadError={loadError}
              loginRequired={loginRequired} busy={busy} onQueryChange={setQuery} onFilterChange={setFilter}
              onRetry={() => void refresh()} onEdit={editNote} onDelete={confirmProblemDeletion}
              onHideSample={() => setSampleVisible(false)} onOpenExam={openExam} onToggleAnswer={toggleSolution} />
          </div>}
        </div>
      </main>
      {/* 편집 패널은 화면을 옮겨도 그려 둔 채로 두고 문제 화면에서만 연다. 다른 화면으로 가면 닫히지만 작성 중인 내용은 남는다. */}
      <EditorPanel open={editorOpen && view === "notes"} busy={busy} initialFocus={problemField} onClose={() => setEditorOpen(false)}>
        <ProblemEditor sectionRef={null} problemRef={problemField} editing={!!editing} fields={fields}
          busy={busy} disabled={busy || loading || loginRequired} formError={formError} reviewBlanks={reviewBlanks}
          exams={study.exams} examSelection={examSelection} metadataOpen={metadataOpen}
          onSave={save} onCancel={resetEditor} onApplyPaste={applyProblemPaste}
          onProblemChange={changeProblem} onFieldsChange={setFields}
          onConfirmBlanks={() => { setReviewBlanks(false); setFormError(""); }}
          onMetadataToggle={setMetadataOpen}
          onSelectExam={(id) => { setExamSelection(id); createId.current = ""; }}
          step={phoneStep} onNext={nextStep} onBack={previousStep} />
      </EditorPanel>
      {/* 새 문제 기록은 문제 화면으로 옮긴 뒤 위쪽 막대에 있던 '새 문제' 버튼처럼 newNote로 시작한다. */}
      <MobileTabBar pages={pages} view={view} busy={busy} canSignOut={canSignOut} onNavigate={navigate}
        onNewNote={() => { navigate("notes"); newNote(); }} onSignOut={() => void signOut()} />
      {message && <div className="toast" role="status"><FileText size={17} />{message}<button type="button" className="icon-button" aria-label="알림 닫기" onClick={() => setMessage("")}><X size={16} /></button></div>}
      <dialog ref={deleteDialog} onClose={() => setConfirmDelete(null)} onCancel={(event) => { if (busy) event.preventDefault(); }} aria-labelledby="delete-title">
        <h2 id="delete-title">문제를 삭제할까요?</h2>
        {confirmDelete && <p>{titleOf(confirmDelete)}</p>}
        {confirmDelete && (examHistory.get(confirmDelete.id)?.length ?? 0) > 0 && <p>이 문제의 시험 출제 이력도 함께 삭제됩니다.</p>}
        <div className="dialog-actions">
          <button className="secondary" type="button" autoFocus disabled={busy} onClick={() => deleteDialog.current?.close()}>취소</button>
          <button className="delete-button" type="button" disabled={busy} onClick={() => void removeNote()}>{busy ? "삭제 중…" : "삭제"}</button>
        </div>
      </dialog>
    </div>
  );
}
