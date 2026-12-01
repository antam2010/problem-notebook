"use client";

import { CalendarDays, Check, ChevronDown, CircleHelp, Pencil, Plus, Trash2, X } from "lucide-react";
import { LinkedTerms } from "@/app/glossary";
import { blankCount, hasAnswer, titleOf, type Note } from "@/app/note";
import { examDate, type Exam } from "@/app/study-model";

export type ExamAppearance = { exam: Exam; number: number };

type Props = {
  note: Note;
  history: ExamAppearance[];
  expanded: boolean;
  busy: boolean;
  example?: boolean;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
  onHideSample: () => void;
  onOpenExam: (id: string) => void;
  onToggleAnswer: (id: string) => void;
};

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium", timeZone: "Asia/Seoul",
});

export default function ProblemCard({
  note, history, expanded, busy, example = false, onEdit, onDelete, onHideSample, onOpenExam, onToggleAnswer,
}: Props) {
  const answered = hasAnswer(note);
  return (
    <article className="note-card" id={"note-" + note.id} tabIndex={-1}>
      <div className="note-top">
        <div className="note-meta">
          {blankCount(note.problem) > 0 && <span className="subject">빈칸 문제</span>}
          <span className="note-status" data-solved={answered}>
            {answered ? <Check size={14} /> : <CircleHelp size={14} />}
            {answered ? "답 있음" : "답 없음"}
          </span>
          {example && <span className="sample-label">예시</span>}
        </div>
        <div className="note-actions">
          {example ? (
            <button type="button" className="icon-button" aria-label="예시 숨기기" title="예시 숨기기" onClick={onHideSample}><X size={16} /></button>
          ) : (
            <>
              <button type="button" className="icon-button" aria-label="문제 수정" title="문제 수정" onClick={() => onEdit(note)} disabled={busy}><Pencil size={16} /></button>
              <button type="button" className="icon-button danger" aria-label="문제 삭제" title="문제 삭제" onClick={() => onDelete(note)} disabled={busy}><Trash2 size={16} /></button>
            </>
          )}
        </div>
      </div>
      <h3><LinkedTerms text={titleOf(note)} /></h3>
      <p className="note-problem"><LinkedTerms text={note.problem} /></p>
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
      <div className="note-bottom">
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
          {blankCount(note.problem) ? <ol className="answer-list">{note.blankAnswers.map((answer, index) =>
            <li key={index}><LinkedTerms text={answer || "미입력"} /></li>)}</ol>
            : <p><LinkedTerms text={note.answer} /></p>}
        </>}
        {note.solution && <details><summary>기존 풀이</summary><p><LinkedTerms text={note.solution} /></p></details>}
      </div>}
    </article>
  );
}
