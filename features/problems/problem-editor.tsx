"use client";

import { Check, NotebookPen, Pencil } from "lucide-react";
import type { FormEvent, Ref } from "react";
import InputTools from "@/app/input-tools";
import { blankCount, blankLimit, fieldsSchema, parseProblemPaste, type Fields } from "@/app/note";
import { examDate, type Exam } from "@/app/study-model";

type Props = {
  sectionRef: Ref<HTMLElement>;
  problemRef: Ref<HTMLTextAreaElement>;
  editing: boolean;
  fields: Fields;
  busy: boolean;
  disabled: boolean;
  formError: string;
  reviewBlanks: boolean;
  exams: Exam[];
  examSelection: string;
  metadataOpen: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  onApplyPaste: (text: string, replace: boolean) => string | void;
  onProblemChange: (problem: string, parsed?: Fields) => void;
  onFieldsChange: (fields: Fields) => void;
  onConfirmBlanks: () => void;
  onMetadataToggle: (open: boolean) => void;
  onSelectExam: (id: string) => void;
};

export default function ProblemEditor({
  sectionRef, problemRef, editing, fields, busy, disabled, formError, reviewBlanks, exams, examSelection, metadataOpen,
  onSave, onCancel, onApplyPaste, onProblemChange, onFieldsChange, onConfirmBlanks, onMetadataToggle, onSelectExam,
}: Props) {
  const blanks = blankCount(fields.problem);
  const selectedExam = exams.find((exam) => exam.id === examSelection);

  return (
    <section className="editor" ref={sectionRef} aria-labelledby="editor-title">
      <div className="editor-header">
        <span className="editor-icon">{editing ? <Pencil size={21} /> : <NotebookPen size={21} />}</span>
        <div><h2 id="editor-title">{editing ? "문제 수정" : "새 문제 기록"}</h2>
          <p>{editing ? "문제와 답을 수정할 수 있어요." : "문제를 먼저 저장하고 답은 나중에 추가할 수 있어요."}</p>
        </div>
      </div>
      <form onSubmit={onSave}>
        <fieldset disabled={disabled}>
          <div className="capture-primary">
            <label className="capture-field" htmlFor="problem-input">문제 <span className="required" aria-hidden="true">*</span></label>
            <InputTools destination="문제 본문" current={fields.problem} limit={20000} onApply={onApplyPaste} />
            <textarea id="problem-input" ref={problemRef} rows={6} maxLength={20000} required
              placeholder="문제를 붙여넣거나 직접 입력하세요." value={fields.problem}
              onChange={(event) => onProblemChange(event.target.value)}
              onPaste={(event) => {
                const input = event.currentTarget;
                if (input.selectionStart !== 0 || input.selectionEnd !== fields.problem.length) return;
                const parsed = parseProblemPaste(event.clipboardData.getData("text/plain"));
                if (!parsed || !fieldsSchema.safeParse(parsed).success) return;
                event.preventDefault();
                onProblemChange(parsed.problem, parsed);
              }} />
            <details className="blank-help"><summary>힌트 · 빈칸 문제 작성</summary><p>문장 속에 ()를 쓰면 순서대로 빈칸 답을 입력할 수 있어요.</p></details>
          </div>
          {blanks ? <div className="blank-editor">
            <h3>빈칸별 답</h3>
            {fields.problem.split("()").slice(0, Math.min(blanks, blankLimit)).map((part, index) => (
              <label key={index}>{index + 1}번 빈칸 {part.trim() && <small>앞 문장 {part.trim().slice(-32)}</small>}
                <input value={fields.blankAnswers[index] ?? ""} maxLength={1000}
                  onChange={(event) => {
                    const answers = [...fields.blankAnswers];
                    answers[index] = event.target.value;
                    onFieldsChange({ ...fields, blankAnswers: answers });
                  }} />
              </label>
            ))}
            {reviewBlanks && <button type="button" className="secondary" onClick={onConfirmBlanks}>빈칸과 답 연결 확인</button>}
          </div> : <label>답 <small>선택</small>
            <textarea rows={4} maxLength={30000} placeholder="답을 입력하세요." value={fields.answer} onChange={(event) => onFieldsChange({ ...fields, answer: event.target.value })} />
          </label>}
          {!editing && exams.length > 0 && <details className="capture-options" open={metadataOpen} onToggle={(event) => onMetadataToggle(event.currentTarget.open)}>
            <summary>출제 시험 <small>{selectedExam?.title ?? "선택"}</small></summary>
            <div className="capture-options-fields">
              <label>시험 선택
                <select value={examSelection} onChange={(event) => onSelectExam(event.target.value)}>
                  <option value="">시험 연결 안 함</option>
                  {examSelection && !selectedExam &&
                    <option value={examSelection}>더 이상 볼 수 없는 시험</option>}
                  {exams.map((exam) => <option key={exam.id} value={exam.id}>{examDate(exam.date)} {exam.title}</option>)}
                </select>
              </label>
            </div>
          </details>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions">
            {editing && <button className="secondary" type="button" onClick={onCancel}>취소</button>}
            <button className="primary" type="submit"><Check size={18} /> {busy ? "처리 중…" : editing ? "수정 저장" : "문제 저장"}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
