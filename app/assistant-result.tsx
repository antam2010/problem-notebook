"use client";

import { BookA, BookOpen, ChevronDown, ClipboardList, FileText } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { problemKey, sourceLimit, type Proposal } from "./assistant-model";
import {
  answerFilled, badgeText, blankFilled, chooseExam, definitionFilled, editBlankAnswer, editProblemAnswer, editProblemText,
  editTermDefinition, examBadges, examChoice, examSummary, lectureSummary, patchExam, patchLecture, patchProblem, patchTerm,
  problemBadges, problemSummary, termBadges, termKnown, termSummary,
} from "./assistant-view-model";
import { blankCount, titleOf, type Note } from "./note";
import type { Study } from "./study-model";

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());

// 배지는 색만으로 구분하지 않도록 항상 글자로 적는다. 색은 data-badge로 거들 뿐이다.
const badgeKind = (text: string) => text === badgeText.ai ? "ai" : text === badgeText.known ? "known" : "check";

function Badge({ text }: { text: string }) {
  return <span className="sheep-badge" data-badge={badgeKind(text)}>{text}</span>;
}

type RowProps = {
  id: string;
  open: boolean;
  toggle: () => void;
  summary: string;
  badges: string[];
  // 시험 행처럼 고를 수 없는 행에는 없다.
  check?: { selected: boolean; change: (selected: boolean) => void };
  // 고칠 칸이 없는 행에는 없다.
  children?: ReactNode;
};

function Row({ id, open, toggle, summary, badges, check, children }: RowProps) {
  const panel = `${id}-panel`;
  const text = <span className="sheep-row-text">
    <span className="sheep-summary">{summary}</span>
    {badges.length > 0 && <span className="sheep-badges">{badges.map((item) => <Badge text={item} key={item} />)}</span>}
  </span>;
  return <li className="sheep-row" data-selected={check?.selected ?? false}>
    <div className="sheep-row-head">
      {check
        ? <label className="sheep-row-label"><input type="checkbox" checked={check.selected} onChange={(event) => check.change(event.target.checked)} />{text}</label>
        : <div className="sheep-row-label">{text}</div>}
      {children && <button type="button" className="sheep-expand" data-open={open} aria-expanded={open} aria-controls={panel}
        aria-label={`${summary} ${open ? "접기" : "펼치기"}`} onClick={toggle}>
        <span>{open ? "접기" : "펼치기"}</span><ChevronDown size={16} />
      </button>}
    </div>
    {children && <div className="sheep-editor" id={panel} hidden={!open}>{children}</div>}
  </li>;
}

type Props = {
  proposal: Proposal;
  notes: Note[];
  exams: Study["exams"];
  known: ReadonlySet<string>;
  matching: ReadonlyMap<string, Note>;
  // 요청 대화에 "시험"이 나왔는지. 시험 연결을 안내하는 문구에만 쓴다.
  mentionsExam: boolean;
  locked: boolean;
  onChange: (proposal: Proposal) => void;
};

// @MX:NOTE: [AUTO] 행을 펼친 상태는 이 컴포넌트가 들고 있다. 부모가 대화(key)를 바꾸거나 작업 중 화면으로 갔다 돌아오면
// 컴포넌트가 새로 만들어져 모두 접힌 채로 시작한다. 임시 저장처럼 결과가 그대로인 갱신에서는 펼침이 유지된다.
export function AssistantResult({ proposal, notes, exams, known, matching, mentionsExam, locked, onChange }: Props) {
  const base = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) => setOpen((current) => {
    const next = new Set(current);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const row = (key: string) => ({ id: `${base}-${key}`, open: open.has(key), toggle: () => toggle(key) });
  const { lecture, exam, terms, problems } = proposal;

  const group = (key: string, icon: ReactNode, title: string, count: number, rows: ReactNode) =>
    <section className="sheep-group" aria-labelledby={`${base}-${key}-title`}>
      <h4 id={`${base}-${key}-title`}>{icon}{title}<span className="count">{count}개</span></h4>
      <ul className="sheep-rows">{rows}</ul>
    </section>;

  return <fieldset className="sheep-groups" disabled={locked}>
    {lecture && group("lecture", <BookOpen size={17} />, "강의 노트", 1,
      <Row {...row("lecture")} summary={lectureSummary(lecture)} badges={[]}
        check={{ selected: lecture.selected, change: (selected) => onChange(patchLecture(proposal, { selected })) }}>
        <label>강의 제목<input value={lecture.title} maxLength={120} onChange={(event) =>
          onChange(patchLecture(proposal, { title: event.target.value }))} /></label>
        <label>강의 소개<textarea rows={2} maxLength={2000} value={lecture.description} placeholder="강의 목록에 보일 짧은 소개" onChange={(event) =>
          onChange(patchLecture(proposal, { description: event.target.value }))} /></label>
        <label>강의 내용<textarea rows={6} maxLength={sourceLimit} value={lecture.body} onChange={(event) =>
          onChange(patchLecture(proposal, { body: event.target.value }))} /></label>
      </Row>)}

    {terms.length > 0 && group("terms", <BookA size={17} />, "용어", terms.length, terms.map((item, index) =>
      <Row key={index} {...row(`term-${index}`)} summary={termSummary(item)} badges={termBadges(item, known)}
        check={{ selected: item.selected, change: (selected) => onChange(patchTerm(proposal, index, { selected })) }}>
        <label>용어<input maxLength={80} value={item.word} onChange={(event) =>
          onChange(patchTerm(proposal, index, { word: event.target.value }))} /></label>
        <label><span className="sheep-field">뜻{definitionFilled(item) && <Badge text={badgeText.ai} />}</span>
          <textarea rows={2} maxLength={3000} value={item.definition} placeholder="뜻 확인 필요" onChange={(event) =>
            onChange(editTermDefinition(proposal, index, event.target.value))} /></label>
        {termKnown(item, known) && <small>이미 등록된 용어예요. 저장할 때 건너뛰어요.</small>}
      </Row>))}

    {problems.length > 0 && group("problems", <FileText size={17} />, "문제", problems.length, <>
      {problems.map((item, index) => {
        const count = blankCount(item.problem);
        const candidate = matching.get(problemKey(item.problem));
        const previous = notes.find((note) => note.id === item.existingId);
        return <Row key={index} {...row(`problem-${index}`)} summary={problemSummary(item)} badges={problemBadges(item, matching)}
          check={{ selected: item.selected, change: (selected) => onChange(patchProblem(proposal, index, { selected })) }}>
          {candidate && <label>기존 문제 후보<select value={item.existingId ?? ""} onChange={(event) =>
            onChange(patchProblem(proposal, index, { existingId: event.target.value || undefined }))}>
            <option value="">새 문제로 저장</option><option value={candidate.id}>기존 문제 사용 · {titleOf(candidate)}</option>
          </select></label>}
          {previous ? <p className="sheep-existing">{previous.problem}</p> : <>
            <label>문제<textarea rows={2} value={item.problem} maxLength={20000} onChange={(event) =>
              onChange(editProblemText(proposal, index, event.target.value))} /></label>
            {count ? item.blankAnswers.map((answer, i) => <label key={i}>
              <span className="sheep-field">{i + 1}번 빈칸 답{blankFilled(item, i) && <Badge text={badgeText.ai} />}</span>
              <input maxLength={1000} value={answer} placeholder="답 확인 필요" onChange={(event) =>
                onChange(editBlankAnswer(proposal, index, i, event.target.value))} /></label>)
              : <label><span className="sheep-field">답{answerFilled(item) && <Badge text={badgeText.ai} />}</span>
                <input maxLength={30000} value={item.answer} placeholder="답 확인 필요" onChange={(event) =>
                  onChange(editProblemAnswer(proposal, index, event.target.value))} /></label>}
          </>}
        </Row>;
      })}
      {/* 시험 연결 선택은 문제 묶음 끝에 둔다. 시험이 생기거나 사라져도 이 자리는 그대로라 키보드 초점을 잃지 않는다. */}
      <li className="sheep-exam-link">
        <label>시험 연결<select value={examChoice(exam)} onChange={(event) =>
          onChange({ ...proposal, exam: chooseExam(event.target.value, exams, today()) })}>
          <option value="">시험 연결 안 함</option><option value="new">새 시험 만들기</option>
          {exams.map((item) => <option key={item.id} value={item.id}>{item.date} · {item.title}</option>)}
        </select></label>
        {!exam && mentionsExam && <small>시험 연결이 필요하면 기존 시험을 선택하거나 새 시험을 추가하세요.</small>}
      </li>
    </>)}

    {exam && group("exam", <ClipboardList size={17} />, "시험", 1,
      <Row {...row("exam")} summary={examSummary(exam)} badges={examBadges(exam)}>
        {!exam.existingId && <>
          <label>시험 날짜<input type="date" value={exam.date} onChange={(event) =>
            onChange(patchExam(proposal, { date: event.target.value }))} /></label>
          <label>시험 제목<input maxLength={120} value={exam.title} onChange={(event) =>
            onChange(patchExam(proposal, { title: event.target.value }))} /></label>
        </>}
      </Row>)}
  </fieldset>;
}
