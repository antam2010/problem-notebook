"use client";

import { Ellipsis, GraduationCap, LogOut, NotebookPen, Plus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRef, type MouseEvent } from "react";

type Page<Id extends string> = { id: Id; label: string; title: string; description: string; icon: LucideIcon };

type Props<Id extends string> = {
  pages: readonly Page<Id>[];
  view: Id;
  busy: boolean;
  canSignOut: boolean;
  onNavigate: (id: Id) => void;
  onNewNote: () => void;
  onSignOut: () => void;
};

// 탭에 바로 두는 화면이다. 나머지 화면(용어사전, AI 지시문)은 더보기 시트에 모은다.
const tabIds: readonly string[] = ["notes", "exams", "courses"];

// 시트 바깥(배경)을 누르면 닫는다. 안쪽 여백은 .sheet-body가 맡아서 dialog 자신이 눌리는 곳은 배경뿐이다.
function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target === event.currentTarget) event.currentTarget.close();
}

// 860px 이하에서 보이는 하단 탭 막대와, 거기서 여는 새로 만들기·더보기 시트
export default function MobileTabBar<Id extends string>({
  pages, view, busy, canSignOut, onNavigate, onNewNote, onSignOut,
}: Props<Id>) {
  const createSheet = useRef<HTMLDialogElement>(null);
  const moreSheet = useRef<HTMLDialogElement>(null);
  const tabs = pages.filter((page) => tabIds.includes(page.id));
  const more = pages.filter((page) => !tabIds.includes(page.id));

  // 수정키 클릭(새 탭 열기 등)은 브라우저에 맡긴다. 더보기 시트에서 고른 경우 시트를 먼저 닫는다(닫혀 있으면 그대로다).
  function go(event: MouseEvent<HTMLAnchorElement>, id: Id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    moreSheet.current?.close();
    onNavigate(id);
  }

  function tab({ id, label, icon: Icon }: Page<Id>) {
    return <a key={id} className="tab-item" href={"#" + id} aria-current={view === id ? "page" : undefined}
      onClick={(event) => go(event, id)}><Icon size={24} /><span>{label}</span></a>;
  }

  return <>
    <nav className="tab-bar" aria-label="하단 메뉴">
      {tabs.slice(0, 2).map(tab)}
      {/* ＋ 버튼은 가운데(두 번째 탭 다음)에 둔다. */}
      <button type="button" className="tab-plus" aria-label="새로 만들기" aria-haspopup="dialog"
        onClick={() => createSheet.current?.showModal()}><Plus size={28} /></button>
      {tabs.slice(2).map(tab)}
      <button type="button" className="tab-item" aria-haspopup="dialog" data-active={more.some((page) => page.id === view)}
        onClick={() => moreSheet.current?.showModal()}><Ellipsis size={24} /><span>더보기</span></button>
    </nav>
    <dialog ref={createSheet} className="sheet" aria-labelledby="create-sheet-title" onClick={closeOnBackdrop}>
      <div className="sheet-body">
        <h2 id="create-sheet-title">새로 만들기</h2>
        <button type="button" className="sheet-row" disabled={busy} onClick={() => { createSheet.current?.close(); onNewNote(); }}>
          <span className="sheet-icon"><NotebookPen size={20} /></span>
          <span><strong>새 문제 기록</strong><small>문제와 답을 적고 저장해요</small></span>
        </button>
        <Link className="sheet-row" href="/lecture/new" onClick={() => createSheet.current?.close()}>
          <span className="sheet-icon"><GraduationCap size={20} /></span>
          <span><strong>새 강의 노트</strong><small>강의 필기를 새로 시작해요</small></span>
        </Link>
      </div>
    </dialog>
    <dialog ref={moreSheet} className="sheet" aria-labelledby="more-sheet-title" onClick={closeOnBackdrop}>
      <div className="sheet-body">
        <h2 id="more-sheet-title">더보기</h2>
        {more.map(({ id, title, description, icon: Icon }) => <a key={id} className="sheet-row" href={"#" + id}
          aria-current={view === id ? "page" : undefined} onClick={(event) => go(event, id)}>
          <span className="sheet-icon"><Icon size={20} /></span>
          <span><strong>{title}</strong><small>{description}</small></span>
        </a>)}
        {canSignOut && <button type="button" className="sheet-row" onClick={() => { moreSheet.current?.close(); onSignOut(); }}>
          <span className="sheet-icon"><LogOut size={20} /></span>
          <span><strong>로그아웃</strong></span>
        </button>}
      </div>
    </dialog>
  </>;
}
