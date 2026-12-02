"use client";

import { FolderOpen, Search } from "lucide-react";
import { useState, type Ref } from "react";
import { hasAnswer, type Note } from "@/app/note";
import { loginLink } from "@notebook-runtime/account";
import ProblemCard, { type ExamAppearance } from "./problem-card";

export type ProblemFilter = "all" | "solved" | "pending";

export const problemFilters = [
  { id: "all", label: "전체" },
  { id: "solved", label: "답 있음" },
  { id: "pending", label: "답 없음" },
] as const satisfies ReadonlyArray<{ id: ProblemFilter; label: string }>;

const sample: Note = {
  id: "sample", title: "연속하는 세 자연수의 합", answer: "23, 24, 25", blankAnswers: [],
  problem: "연속하는 세 자연수의 합이 72일 때, 세 자연수를 구하세요.",
  solution: "가운데 수를 x라고 하면 세 수는 x−1, x, x+1입니다.\n세 수의 합은 3x = 72이므로 x = 24입니다.\n따라서 세 자연수는 23, 24, 25입니다.",
  createdAt: 0, updatedAt: 0, revision: 0,
};

type Props = {
  notes: Note[];
  sectionRef: Ref<HTMLElement>;
  examHistory: ReadonlyMap<string, ExamAppearance[]>;
  openNotes: ReadonlySet<string>;
  sampleVisible: boolean;
  query: string;
  filter: ProblemFilter;
  loading: boolean;
  loadError: string;
  loginRequired: boolean;
  busy: boolean;
  onQueryChange: (query: string) => void;
  onFilterChange: (filter: ProblemFilter) => void;
  onRetry: () => void;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
  onHideSample: () => void;
  onOpenExam: (id: string) => void;
  onToggleAnswer: (id: string) => void;
};

export default function ProblemList({
  notes, sectionRef, examHistory, openNotes, sampleVisible, query, filter, loading, loadError, loginRequired, busy,
  onQueryChange, onFilterChange, onRetry, onEdit, onDelete, onHideSample, onOpenExam, onToggleAnswer,
}: Props) {
  // ⋯ 메뉴가 열려 있는 문제의 id. 여기서 하나만 들고 있어서 메뉴는 한 번에 하나만 열린다.
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  // 저장·삭제 중(busy)이 되면 열린 메뉴를 닫는다. 끝난 뒤 다시 열리지 않도록 렌더 중에 상태를 비운다.
  if (busy && menuOpenId !== null) setMenuOpenId(null);
  const menu = (id: string) => ({ menuOpen: menuOpenId === id, onMenuOpenChange: (open: boolean) => setMenuOpenId(open ? id : null) });

  const total = notes.length;
  // 칩에 붙는 개수는 검색어·필터와 상관없는 전체 개수다.
  const solved = notes.filter(hasAnswer).length;
  const counts = { all: total, solved, pending: total - solved };
  const search = query.trim().toLocaleLowerCase("ko");
  const visibleNotes = notes.filter((note) => {
    if (filter === "solved" && !hasAnswer(note)) return false;
    if (filter === "pending" && hasAnswer(note)) return false;
    return [note.title, note.problem, note.answer, ...note.blankAnswers, note.solution]
      .some((field) => field.toLocaleLowerCase("ko").includes(search));
  });
  const showSample = !loading && !loadError && sampleVisible && !total && !search && filter === "all";

  return (
    <section className="problem-list" ref={sectionRef} aria-labelledby="problem-list-title">
      <h2 id="problem-list-title" className="problem-sr-only">문제 목록</h2>
      <div className="problem-toolbar">
        <label className="problem-search"><Search size={19} aria-hidden="true" />
          <input type="search" aria-label="문제 검색" placeholder="문제 또는 답 검색" value={query} onChange={(event) => onQueryChange(event.target.value)} />
        </label>
        <div className="problem-chips" role="group" aria-label="답 상태">
          {problemFilters.map(({ id, label }) => <button key={id} type="button" className="problem-chip" aria-pressed={filter === id}
            onClick={() => onFilterChange(id)}>{label}<span className="problem-chip-count">{counts[id]}</span></button>)}
        </div>
      </div>
      {loading ? <div className="empty" role="status">문제를 불러오는 중입니다.</div>
        : loadError ? <div className="empty" role="status">
            <p>{loadError}</p>
            {loginRequired ? <a className="secondary" href={loginLink.href} target="_top">{loginLink.label}</a>
              : <button className="secondary" type="button" onClick={onRetry}>다시 불러오기</button>}
          </div>
        : <div className="problem-grid">
          {visibleNotes.length ? visibleNotes.map((note) => (
            <ProblemCard key={note.id} note={note} history={examHistory.get(note.id) ?? []}
              expanded={openNotes.has(note.id)} busy={busy} {...menu(note.id)} onEdit={onEdit} onDelete={onDelete}
              onHideSample={onHideSample} onOpenExam={onOpenExam} onToggleAnswer={onToggleAnswer} />
          )) : <>
            <div className="empty">
              <span className="empty-icon"><FolderOpen size={23} /></span>
              <strong>{search || filter !== "all" ? "조건에 맞는 문제가 없어요" : "저장한 문제가 아직 없어요"}</strong>
              {!search && filter === "all" && <p>첫 문제를 기록해 보세요.</p>}
            </div>
            {showSample && <details><summary>힌트 · 문제 예시</summary><ProblemCard note={sample} history={[]} expanded={openNotes.has(sample.id)}
              example busy={busy} {...menu(sample.id)} onEdit={onEdit} onDelete={onDelete} onHideSample={onHideSample}
              onOpenExam={onOpenExam} onToggleAnswer={onToggleAnswer} /></details>}
          </>}
        </div>}
    </section>
  );
}
