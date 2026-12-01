"use client";

import {
  BookOpen, CalendarDays, Check, ChevronDown, ChevronUp, FileText, GraduationCap,
  Pencil, Plus, Search, Trash2, X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ExamReview from "./exam-review";
import { LinkedTerms } from "./glossary";
import { apiRequest } from "./api-client";
import { titleOf, type Note } from "./note";
import { examDate, type Course, type Exam, type ExamFields, type Study } from "./study-model";

type View = "exams" | "courses";
type Editing = { id: string; revision?: number; fields: ExamFields };

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());

interface Props {
  view: View;
  study: Study;
  notes: Note[];
  loading: boolean;
  error: string;
  retry: () => void;
  courseFilter: string;
  setCourseFilter: (id: string) => void;
  examFocus: string | null;
  setExamFocus: (id: string | null) => void;
  openCourseExams: (id: string) => void;
  openNote: (id: string) => void;
  addExamNote: (id: string) => void;
  onSaved: (type: "course" | "exam", record: Course | Exam) => void;
  onDeleted: (type: "course" | "exam", id: string) => void;
}

export default function StudyPanels({
  view, study, notes, loading, error, retry, courseFilter, setCourseFilter, examFocus, setExamFocus,
  openCourseExams, openNote, addExamNote, onSaved, onDeleted,
}: Props) {
  const [lastLecture, setLastLecture] = useState("");
  const [review, setReview] = useState<Exam | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [query, setQuery] = useState("");
  const [questionQuery, setQuestionQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ type: "course" | "exam"; record: Course | Exam } | null>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (view === "exams" && examFocus) {
      document.getElementById("exam-card-" + examFocus)?.scrollIntoView({ block: "nearest" });
    }
  }, [view, examFocus]);

  useEffect(() => {
    function loadLastLecture() {
      try { setLastLecture(localStorage.getItem("problem-notebook:last-lecture") ?? ""); }
      catch { /* Optional shortcut. */ }
    }
    loadLastLecture();
    window.addEventListener("pageshow", loadLastLecture);
    return () => window.removeEventListener("pageshow", loadLastLecture);
  }, []);

  const isExam = view === "exams";
  const itemName = isExam ? "시험" : "강의";
  const courseById = new Map(study.courses.map((course) => [course.id, course.title]));
  const noteById = new Map(notes.map((note) => [note.id, note]));
  const search = query.trim().toLocaleLowerCase("ko");
  const allItems = isExam ? study.exams : study.courses;
  const resume = study.courses.find(course => course.id === lastLecture);
  const items = allItems.filter((item) => {
    if ("courseId" in item) {
      if (courseFilter && item.courseId !== courseFilter) return false;
      return [item.title, item.date, courseById.get(item.courseId ?? "") ?? ""]
        .some((text) => text.toLocaleLowerCase("ko").includes(search));
    }
    return [item.title, item.description].some((text) => text.toLocaleLowerCase("ko").includes(search));
  });

  function start(exam?: Exam) {
    if (busy) return;
    const id = exam?.id ?? crypto.randomUUID();
    const fields = exam ? { title: exam.title, date: exam.date, courseId: exam.courseId, noteIds: [...exam.noteIds], questionNumbers: [...exam.questionNumbers] }
      : { title: "", date: today(), courseId: courseFilter || null, noteIds: [], questionNumbers: [] };
    setEditing({ id, revision: exam?.revision, fields });
    setQuestionQuery("");
    setMessage("");
    setFormError("");
    // showModal runs after React has mounted the form and its autofocus target.
    requestAnimationFrame(() => editDialog.current?.showModal());
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    setFormError("");
    try {
      const { id, revision, fields } = editing;
      const { record } = await apiRequest<{ record: Exam }>("study", revision ? "PATCH" : "POST", {
        entity: "exam", id, revision, ...fields,
      });
      onSaved("exam", record);
      setQuery("");
      setCourseFilter("");
      setExamFocus(record.id);
      editDialog.current?.close();
      setMessage("시험 기록을 저장했어요.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "저장에 실패했어요.");
      retry();
    } finally {
      setBusy(false);
    }
  }

  function askDelete(record: Course | Exam) {
    setDeleteTarget({ type: isExam ? "exam" : "course", record });
    setMessage("");
    setFormError("");
    deleteDialog.current?.showModal();
  }

  async function remove() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    setFormError("");
    try {
      const { type, record } = deleteTarget;
      await apiRequest("study", "DELETE", { entity: type, id: record.id, revision: record.revision });
      onDeleted(type, record.id);
      deleteDialog.current?.close();
      setMessage((type === "exam" ? "시험" : "강의") + " 기록을 삭제했어요.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "삭제에 실패했어요.");
      retry();
    } finally {
      setBusy(false);
    }
  }

  function updateExam(fields: Partial<ExamFields>) {
    if (editing) setEditing({ ...editing, fields: { ...editing.fields, ...fields } });
  }

  function moveQuestion(index: number, direction: number) {
    if (!editing) return;
    const noteIds = [...editing.fields.noteIds];
    const next = index + direction;
    if (next < 0 || next >= noteIds.length) return;
    [noteIds[index], noteIds[next]] = [noteIds[next], noteIds[index]];
    updateExam({ noteIds });
  }

  const chosenIds = editing?.fields.noteIds ?? [];
  const chosenNumbers = editing?.fields.questionNumbers ?? [];
  const nextNumber = (chosenNumbers.at(-1) ?? 0) + 1;
  const needle = questionQuery.trim().toLocaleLowerCase("ko");
  const unselected = notes.filter((note) => !chosenIds.includes(note.id) &&
    [note.title, note.problem, note.answer, ...note.blankAnswers].some((text) => text.toLocaleLowerCase("ko").includes(needle)));

  return (
    <section className="study-section" aria-labelledby="study-heading">
      <div className="list-toolbar">
        <div className="section-heading"><h2 id="study-heading">{itemName} 목록</h2><span className="count">{allItems.length}개</span></div>
        {isExam
          ? <button className="primary" type="button" onClick={() => start()} disabled={loading || !!error}><Plus size={19} /> 시험 기록 추가</button>
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- 새 강의 편집기를 전체 페이지 로드로 연다(옆 강의 링크 둘과 같은 방식)
          : <a className="primary" href="/lecture/new"><Plus size={19} /> 새 메모</a>}
      </div>
      {!isExam && resume && <div className="lecture-resume">
        <div><strong>마지막 강의를 이어 쓸까요?</strong><p>{resume.title}</p></div>
        <a className="secondary" href={`/lecture/${resume.id}#edit`}>이어 쓰기</a>
      </div>}
      <div className="study-filters">
        <label className="search"><Search size={19} aria-hidden="true" />
          <input type="search" aria-label={itemName + " 검색"} placeholder={isExam ? "시험명, 날짜, 강의로 검색" : "강의명, 메모 검색"} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {isExam && <select aria-label="강의별 시험 보기" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
          <option value="">모든 강의</option>
          {study.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
        </select>}
      </div>
      {loading ? <div className="empty" role="status">기록을 불러오는 중입니다.</div>
        : error ? <div className="empty"><p>{error}</p><button type="button" className="secondary" onClick={retry}>다시 불러오기</button></div>
        : !items.length ? <div className="empty study-empty">
          <span className="empty-icon">{isExam ? <CalendarDays size={23} /> : <GraduationCap size={23} />}</span>
          <strong>{search || (isExam && courseFilter) ? "조건에 맞는 기록이 없어요" : "저장한 " + itemName + " 기록이 없어요"}</strong>
          {!search && !courseFilter && <p>{isExam ? "시험 날짜와 그날 나온 문제를 한곳에 기록해 보세요." : "강의를 추가하면 시험을 강의별로 모아 볼 수 있어요."}</p>}
        </div>
        : <div className={isExam ? "exam-browser" : ""}>
          {isExam && <nav className="desktop-index" aria-label="시험 선택">{items.map(item =>
            <button key={item.id} type="button" aria-pressed={examFocus === item.id}
              onClick={() => setExamFocus(item.id)}>{item.title}</button>)}</nav>}
          <div className="study-list">
          {items.map((item) => {
            const exam = "noteIds" in item ? item : null;
            const expanded = examFocus === item.id;
            const relatedCount = exam?.noteIds.length ?? study.exams.filter((record) => record.courseId === item.id).length;
            return <article className="study-card" key={item.id} id={exam ? "exam-card-" + exam.id : undefined}>
              <div className="study-card-head">
                <span className="editor-icon">{exam ? <CalendarDays size={22} /> : <GraduationCap size={22} />}</span>
                <div className="study-card-title">
                  <h3><LinkedTerms text={item.title} /></h3>
                  <div className="study-card-meta">
                    {exam && <time dateTime={exam.date}>{examDate(exam.date)}</time>}
                    {exam?.courseId && <span className="subject"><LinkedTerms text={courseById.get(exam.courseId) ?? ""} /></span>}
                    <span>{exam ? "문제 " : "시험 "}{relatedCount}개</span>
                  </div>
                </div>
                <div className="note-actions">
                  {exam
                    ? <button type="button" className="icon-button" aria-label="시험 수정" title="시험 수정" onClick={() => start(exam)}><Pencil size={17} /></button>
                    : <a className="icon-button" aria-label="강의 수정" title="강의 수정" href={`/lecture/${item.id}#edit`}><Pencil size={17} /></a>}
                  <button type="button" className="icon-button danger" aria-label={itemName + " 삭제"} title={itemName + " 삭제"} onClick={() => askDelete(item)}><Trash2 size={17} /></button>
                </div>
              </div>
              {!exam && "description" in item && item.description && <p className="course-description"><LinkedTerms text={item.description} /></p>}
              <div className="study-card-foot">
                {exam ? <><button type="button" className="reveal" aria-controls={"exam-" + exam.id} aria-expanded={expanded}
                  onClick={() => setExamFocus(expanded ? null : exam.id)}>
                    <ChevronDown size={17} className={expanded ? "rotated" : ""} /> {expanded ? "출제 문제 접기" : "출제 문제 보기"}
                  </button>{exam.noteIds.length > 0 && <button className="reveal" type="button" onClick={() => setReview(exam)}>
                    <BookOpen size={17} /> 이 시험 다시 풀기
                  </button>}</> : <>
                    <a className="reveal lecture-open" href={`/lecture/${item.id}`}><BookOpen size={17} /> 강의 노트 열기</a>
                    <button type="button" className="reveal" onClick={() => openCourseExams(item.id)}><CalendarDays size={17} /> 관련 시험</button>
                  </>}
              </div>
              {exam && <div className="exam-questions" id={"exam-" + exam.id} hidden={!expanded}>
                {exam.noteIds.length ? <ol>{exam.noteIds.map((id, index) => {
                  const note = noteById.get(id);
                  return <li key={id} value={exam.questionNumbers[index]}><div className="exam-note-row">
                    <span><LinkedTerms text={note ? titleOf(note) : "문제 정보를 불러오는 중"} /></span>
                    {note && <button type="button" className="text-button exam-open-note" onClick={() => openNote(id)}>문제 열기</button>}
                  </div></li>;
                })}</ol> : <p>아직 연결된 문제가 없어요.</p>}
                <div className="exam-actions">
                  <button type="button" className="secondary" onClick={() => addExamNote(exam.id)}><Plus size={17} /> 이 시험에 새 문제 기록</button>
                  <button type="button" className="secondary" onClick={() => start(exam)}><Pencil size={16} /> 출제 문제 연결·순서 수정</button>
                </div>
              </div>}
            </article>;
          })}
        </div></div>}
      {review && <ExamReview exam={review} notes={noteById} close={() => setReview(null)} />}
      {message && <p className="study-message" role="status"><Check size={17} />{message}</p>}

      <dialog className="record-dialog" ref={editDialog} onClose={() => setEditing(null)}
        onCancel={(e) => { if (busy) e.preventDefault(); }} aria-labelledby="record-dialog-title">
        {editing && <form onSubmit={save}>
          <div className="dialog-heading">
            <h2 id="record-dialog-title">{itemName} {editing.revision ? "수정" : "추가"}</h2>
            <button type="button" className="icon-button" aria-label="닫기" disabled={busy} onClick={() => editDialog.current?.close()}><X size={20} /></button>
          </div>
          <fieldset disabled={busy} className="study-editor">
            <label>{itemName}명 <span className="required" aria-hidden="true">*</span>
              <input required autoFocus maxLength={120} placeholder={isExam ? "예. 2회차 모의고사" : "예. 자료구조 기초"} value={editing.fields.title}
                onChange={(e) => updateExam({ title: e.target.value })} />
            </label>
              <div className="field-pair">
                <label>시험일 <span className="required" aria-hidden="true">*</span>
                  <input type="date" required min="1900-01-01" max="9999-12-31" value={editing.fields.date} onChange={(e) => updateExam({ date: e.target.value })} />
                </label>
                <label>강의 <small>선택</small>
                  <select value={editing.fields.courseId ?? ""} onChange={(e) => updateExam({ courseId: e.target.value || null })}>
                    <option value="">강의 연결 안 함</option>
                    {study.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
                  </select>
                </label>
              </div>
              <div className="question-picker">
                <h3>출제 문제 <span className="count">{chosenIds.length}개</span></h3>
                <p>문제를 선택한 순서대로 문제 번호가 매겨져요.</p>
                {chosenIds.length > 0 && <ol className="chosen-list">{chosenIds.map((id, index) => {
                  const note = noteById.get(id);
                  return <li key={id} value={chosenNumbers[index]}>
                    <span>{note ? titleOf(note) : "목록에서 사라진 문제"}</span>
                    <div>
                      <button type="button" className="icon-button" disabled={index === 0} aria-label={chosenNumbers[index] + "번 문제 위로 이동"} onClick={() => moveQuestion(index, -1)}><ChevronUp size={18} /></button>
                      <button type="button" className="icon-button" disabled={index + 1 === chosenIds.length} aria-label={chosenNumbers[index] + "번 문제 아래로 이동"} onClick={() => moveQuestion(index, 1)}><ChevronDown size={18} /></button>
                      <button type="button" className="icon-button" aria-label={chosenNumbers[index] + "번 문제 연결 해제"} onClick={() => updateExam({ noteIds: chosenIds.filter((value) => value !== id), questionNumbers: chosenNumbers.filter((_, i) => i !== index) })}><X size={17} /></button>
                    </div>
                  </li>;
                })}</ol>}
                <label className="search picker-search"><Search size={17} />
                  <input type="search" aria-label="연결할 문제 검색" placeholder="저장한 문제에서 찾기" value={questionQuery} onChange={(e) => setQuestionQuery(e.target.value)} />
                </label>
                {unselected.length ? <ul className="pick-list">{unselected.map((note) => <li key={note.id}>
                  <button type="button" disabled={chosenIds.length >= 200 || nextNumber > 999} onClick={() => updateExam({
                    noteIds: [...chosenIds, note.id], questionNumbers: [...chosenNumbers, nextNumber],
                  })}>
                    <FileText size={16} /><span>{titleOf(note)}</span><Plus size={17} />
                  </button>
                </li>)}</ul> : <p className="picker-empty">{notes.length ? "추가할 문제가 없어요." : "문제 메뉴에서 문제를 먼저 저장해 주세요."}</p>}
              </div>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="secondary" type="button" onClick={() => editDialog.current?.close()}>취소</button>
              <button className="primary" type="submit"><Check size={18} />{busy ? "저장 중…" : "저장"}</button>
            </div>
          </fieldset>
        </form>}
      </dialog>
      <dialog ref={deleteDialog} aria-labelledby="delete-record-title" onCancel={(e) => { if (busy) e.preventDefault(); }}>
        <h2 id="delete-record-title">{itemName} 기록을 삭제할까요?</h2>
        {deleteTarget && <p>{deleteTarget.record.title}</p>}
        {isExam && <p>이 시험의 출제 이력이 삭제됩니다. 문제는 계속 볼 수 있어요.</p>}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="dialog-actions">
          <button className="secondary" type="button" autoFocus disabled={busy} onClick={() => deleteDialog.current?.close()}>취소</button>
          <button className="delete-button" type="button" disabled={busy} onClick={() => void remove()}>{busy ? "삭제 중…" : "삭제"}</button>
        </div>
      </dialog>
    </section>
  );
}
