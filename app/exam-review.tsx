"use client";

import { BookOpen, ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { LinkedTerms } from "./glossary";
import { blankCount, hasAnswer, type Note } from "./note";
import type { Exam } from "./study-model";

export default function ExamReview({ exam, notes, close }: { exam: Exam; notes: Map<string, Note>; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const note = notes.get(exam.noteIds[index]);
  const total = exam.noteIds.length;

  useEffect(() => { dialog.current?.showModal(); }, []);

  function move(next: number) {
    setIndex(next);
    setRevealed(false);
    setFinished(false);
  }

  return <dialog className="exam-review" ref={dialog} onClose={close} aria-labelledby={heading}>
    <header>
      <span className="editor-icon"><BookOpen size={19} /></span>
      <div><h2 id={heading}>{exam.title}</h2><span>{exam.date} 시험 복습</span></div>
      <button className="icon-button" type="button" autoFocus aria-label="복습 닫기" onClick={() => dialog.current?.close()}><X size={20} /></button>
    </header>
    {finished ? <div className="exam-review-main">
      <h3>{total}문제 복습 완료</h3>
      <button className="secondary" type="button" onClick={() => move(0)}>처음부터 다시 보기</button>
    </div> : <>
      <div className="exam-review-main" aria-live="polite">
        <div className="exam-review-position"><strong>출제 {exam.questionNumbers[index]}번</strong><span>{index + 1} / {total}</span></div>
        {note ? <>
          <div className="note-problem"><LinkedTerms text={note.problem} /></div>
          {revealed ? <div className="solution">
            {hasAnswer(note) ? blankCount(note.problem) ? <ol>{note.blankAnswers.map((answer, i) =>
              <li key={i}><LinkedTerms text={answer || "답을 기록하지 않았어요."} /></li>)}</ol>
              : <p><LinkedTerms text={note.answer} /></p> : <p>아직 기록된 답이 없어요.</p>}
            {!!note.solution && <details><summary>기존 풀이</summary><p><LinkedTerms text={note.solution} /></p></details>}
          </div> : <button type="button" className="secondary" onClick={() => setRevealed(true)}><Eye size={17} /> 답 보기</button>}
        </> : <p>문제 내용을 불러올 수 없어요.</p>}
      </div>
      <footer>
        <button className="secondary" type="button" disabled={!index} onClick={() => move(index - 1)}><ChevronLeft size={17} />이전 문제</button>
        <button className="primary" type="button" onClick={() => index + 1 < total ? move(index + 1) : setFinished(true)}>
          {index + 1 < total ? "다음 문제" : "복습 끝내기"}<ChevronRight size={17} />
        </button>
      </footer>
    </>}
  </dialog>;
}
