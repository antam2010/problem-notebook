"use client";

import { Brackets, CalendarDays, Check, ChevronDown, CircleHelp, FileText, Plus, X } from "lucide-react";
import { LinkedTerms } from "@/app/glossary";
import { blankCount, hasAnswer, titleOf, type Note } from "@/app/note";
import { examDate, type Exam } from "@/app/study-model";
import ProblemMenu from "./problem-menu";

export type ExamAppearance = { exam: Exam; number: number };

type Props = {
  note: Note;
  history: ExamAppearance[];
  expanded: boolean;
  busy: boolean;
  example?: boolean;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
  onHideSample: () => void;
  onOpenExam: (id: string) => void;
  onToggleAnswer: (id: string) => void;
};

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium", timeZone: "Asia/Seoul",
});

// 썸네일 색 번호(0~5, globals.css의 .problem-card[data-tone]). id만으로 정해서 같은 문제는 늘 같은 색이고,
// 서버와 브라우저에서도 같은 값이 나온다.
function toneOf(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return hash % 6;
}

export default function ProblemCard({
  note, history, expanded, busy, example = false, menuOpen, onMenuOpenChange, onEdit, onDelete, onHideSample, onOpenExam, onToggleAnswer,
}: Props) {
  const answered = hasAnswer(note);
  const blanks = blankCount(note.problem);
  const title = titleOf(note);
  return (
    <article className="problem-card" id={"note-" + note.id} tabIndex={-1} data-tone={toneOf(note.id)}>
      <header className="problem-card-head">
        <span className="problem-thumb" aria-hidden="true">{blanks > 0 ? <Brackets size={20} /> : <FileText size={20} />}</span>
        <div className="problem-card-tags">
          {blanks > 0 && <span className="subject">빈칸 문제</span>}
          <span className="note-status" data-solved={answered}>
            {answered ? <Check size={14} /> : <CircleHelp size={14} />}
            {answered ? "답 있음" : "답 없음"}
          </span>
          {example && <span className="sample-label">예시</span>}
        </div>
        {example ? (
          <button type="button" className="icon-button" aria-label="예시 숨기기" title="예시 숨기기" onClick={onHideSample}><X size={16} /></button>
        ) : (
          <ProblemMenu open={menuOpen} busy={busy} onOpenChange={onMenuOpenChange} onEdit={() => onEdit(note)} onDelete={() => onDelete(note)} />
        )}
      </header>
      <h3><LinkedTerms text={title} /></h3>
      {/* 한 줄짜리 짧은 문제는 제목과 본문이 같으므로 본문을 다시 쓰지 않는다. 본문은 자르지 않는다. */}
      {note.problem.trim() !== title.trim() && <p className="problem-card-text"><LinkedTerms text={note.problem} /></p>}
      {history.length > 0 && <details className="exam-history">
        <summary><CalendarDays size={16} /> 출제 이력 <span>{history.length}회</span><ChevronDown size={16} /></summary>
        <ul>{history.map(({ exam, number }) => <li key={exam.id}>
          <button type="button" className="text-button" onClick={() => onOpenExam(exam.id)}>
            <time dateTime={exam.date}>{examDate(exam.date)}</time>
            <span>{exam.title}</span>
            <span className="question-number">{number}번</span>
          </button>
        </li>)}</ul>
      </details>}
      <div className="problem-card-foot">
        {answered || note.solution ? (
          <button className="reveal" type="button" aria-expanded={expanded} aria-controls={'solution-' + note.id} onClick={() => onToggleAnswer(note.id)}>
            <ChevronDown size={16} className={expanded ? "rotated" : ""} />
            {answered ? (expanded ? "답 접기" : "답 보기") : (expanded ? "기존 풀이 접기" : "기존 풀이 보기")}
          </button>
        ) : (
          <button className="reveal" type="button" onClick={() => onEdit(note)} disabled={busy}><Plus size={16} /> 답 추가</button>
        )}
        {!example && <time dateTime={new Date(note.updatedAt).toISOString()}>{dateFormat.format(note.updatedAt)}</time>}
      </div>
      {(answered || note.solution) && <div className="solution" id={'solution-' + note.id} hidden={!expanded}>
        {answered && <>
          <h4>답</h4>
          {blanks ? <ol className="answer-list">{note.blankAnswers.map((answer, index) =>
            <li key={index}><LinkedTerms text={answer || "미입력"} /></li>)}</ol>
            : <p><LinkedTerms text={note.answer} /></p>}
        </>}
        {note.solution && <details><summary>기존 풀이</summary><p><LinkedTerms text={note.solution} /></p></details>}
      </div>}
    </article>
  );
}
