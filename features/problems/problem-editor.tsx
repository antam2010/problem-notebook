"use client";

import { ArrowRight, Check, ChevronDown, NotebookPen, Pencil } from "lucide-react";
import { useRef, useState, type FormEvent, type Ref } from "react";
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
  // 860px 이하에서 보여 줄 단계(1 문제, 2 답). 861px 이상에서는 CSS가 단계를 쓰지 않아 지금처럼 전부 보인다.
  step: 1 | 2;
  // 검사를 통과해 답 단계로 넘어갔으면 true. 못 넘어가면 부모가 오류를 보이고 문제 입력칸에 포커스를 준다.
  onNext: () => boolean;
  onBack: () => void;
};

export default function ProblemEditor({
  sectionRef, problemRef, editing, fields, busy, disabled, formError, reviewBlanks, exams, examSelection, metadataOpen,
  onSave, onCancel, onApplyPaste, onProblemChange, onFieldsChange, onConfirmBlanks, onMetadataToggle, onSelectExam,
  step, onNext, onBack,
}: Props) {
  // 860px 이하 문제 단계에서 입력 도구 줄과 힌트를 펼쳤는지. 처음에는 접어 둔다.
  const [toolsOpen, setToolsOpen] = useState(false);
  const stepCaption = useRef<HTMLParagraphElement>(null);
  const blanks = blankCount(fields.problem);
  const selectedExam = exams.find((exam) => exam.id === examSelection);

  // 단계를 옮긴 뒤 포커스를 단계 표시로 옮기고 패널을 맨 위까지 스크롤한다.
  // 입력칸으로 옮기면 휴대폰 자판이 올라와 아래에 붙은 저장 줄을 가린다(답은 비워 둬도 된다).
  // 단계 표시는 두 단계 모두 보이므로 바뀐 단계가 그려지기 전에 포커스를 옮겨도 된다.
  function showStep() {
    stepCaption.current?.focus({ preventScroll: true });
    stepCaption.current?.closest(".editor-panel-body")?.scrollTo({ top: 0 });
  }

  return (
    <section className="editor" ref={sectionRef} aria-labelledby="editor-title">
      <div className="editor-header">
        <span className="editor-icon">{editing ? <Pencil size={21} /> : <NotebookPen size={21} />}</span>
        <div><h2 id="editor-title">{editing ? "문제 수정" : "새 문제 기록"}</h2>
          <p>{editing ? "문제와 답을 수정할 수 있어요." : "문제를 먼저 저장하고 답은 나중에 추가할 수 있어요."}</p>
          <p className="editor-step" ref={stepCaption} tabIndex={-1}>{step === 1 ? "1/2 · 문제" : "2/2 · 답 (선택)"}</p>
        </div>
      </div>
      <form onSubmit={onSave} data-step={step}>
        <fieldset disabled={disabled}>
          <div className="capture-primary" data-group="problem" data-tools={toolsOpen ? "open" : "closed"}>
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
            <button className="editor-tools-toggle" type="button" aria-expanded={toolsOpen} aria-controls="problem-hint"
              onClick={() => setToolsOpen((open) => !open)}>도구·힌트<ChevronDown size={17} aria-hidden="true" /></button>
            <details className="blank-help" id="problem-hint"><summary>힌트 · 빈칸 문제 작성</summary><p>문장 속에 ()를 쓰면 순서대로 빈칸 답을 입력할 수 있어요.</p></details>
          </div>
          {blanks ? <div className="blank-editor" data-group="answer">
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
          </div> : <label data-group="answer">답 <small>선택</small>
            <textarea rows={4} maxLength={30000} placeholder="답을 입력하세요." value={fields.answer} onChange={(event) => onFieldsChange({ ...fields, answer: event.target.value })} />
          </label>}
          {!editing && exams.length > 0 && <details className="capture-options" data-group="answer" open={metadataOpen} onToggle={(event) => onMetadataToggle(event.currentTarget.open)}>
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
            <button className="secondary editor-back" type="button" data-group="answer" onClick={() => { onBack(); showStep(); }}>이전</button>
            {editing && <button className="secondary" type="button" data-group="problem" onClick={onCancel}>취소</button>}
            <button className="primary editor-next" type="button" data-group="problem" onClick={() => { if (onNext()) showStep(); }}>다음<ArrowRight size={18} aria-hidden="true" /></button>
            <button className="primary" type="submit" data-group="answer"><Check size={18} /> {busy ? "처리 중…" : editing ? "수정 저장" : "문제 저장"}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
