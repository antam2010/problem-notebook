"use client";

import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { flushSync } from "react-dom";

type Props = {
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
};

// 메뉴 상자 높이(항목 44px 두 개 + 위아래 안쪽 여백 6px씩 + 테두리 1px씩)에 버튼과 띄우는 4px를 더한 값.
// globals.css의 .problem-menu 값과 맞춘다. 버튼 아래 공간이 이보다 좁으면 메뉴를 버튼 위로 연다.
const menuSpace = 44 * 2 + 6 * 2 + 2 + 4;

// 문제 카드의 ⋯ 메뉴(수정·삭제). 열림 상태는 ProblemList가 들고 있어서 한 번에 하나만 열린다.
export default function ProblemMenu({ open, busy, onOpenChange, onEdit, onDelete }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<"up" | "down">("down");

  // 메뉴가 열리면 첫 항목에 포커스를 준다.
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [open]);

  // 열려 있는 동안 버튼과 메뉴 밖을 누르면 닫는다. 누른 곳으로 가는 포커스는 건드리지 않는다.
  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) onOpenChange(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open, onOpenChange]);

  // 열 때 위아래 자리를 정한다. 아래 공간은 화면 아래 끝까지로 치되,
  // 860px 이하에서 하단 탭 막대가 보이면 막대 위쪽 끝(아래쪽 안전 영역 포함)까지로 친다.
  function toggle(event: MouseEvent<HTMLButtonElement>) {
    if (open) {
      onOpenChange(false);
      return;
    }
    const button = event.currentTarget.getBoundingClientRect();
    const tabBar = document.querySelector(".tab-bar");
    const limit = tabBar?.getClientRects().length ? tabBar.getBoundingClientRect().top : document.documentElement.clientHeight;
    const below = limit - button.bottom;
    setPlacement(below < menuSpace && button.top > below ? "up" : "down");
    onOpenChange(true);
  }

  // 항목을 고르면 메뉴를 바로 닫아 화면에서 치우고(수정 전 확인 창이 메뉴 위에 뜨지 않게) 버튼으로 포커스를 돌려놓은 뒤에 동작한다.
  // 그래야 편집 패널이나 삭제 확인 창이 닫힐 때 포커스가 이 버튼으로 돌아온다.
  function choose(action: () => void) {
    flushSync(() => onOpenChange(false));
    trigger.current?.focus();
    action();
  }

  // 위아래 화살표는 끝에서 처음으로 돌고 Home·End는 처음·끝으로 간다.
  // Esc는 닫고 버튼으로 돌아가며, Tab은 닫기만 하고 포커스는 원래대로 다음 칸으로 간다.
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const current = items.findIndex((item) => item === document.activeElement);
    const last = items.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = current >= last ? 0 : current + 1; break;
      case "ArrowUp": next = current <= 0 ? last : current - 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      case "Escape":
        event.preventDefault();
        onOpenChange(false);
        trigger.current?.focus();
        return;
      case "Tab":
        onOpenChange(false);
        return;
      default:
        return;
    }
    event.preventDefault();
    items[next]?.focus();
  }

  return <>
    <button ref={trigger} type="button" id={id + "-button"} className="problem-menu-trigger" aria-label="문제 메뉴"
      aria-haspopup="menu" aria-expanded={open} aria-controls={id + "-menu"} disabled={busy} onClick={toggle}>
      <Ellipsis size={20} />
    </button>
    {/* 메뉴 안쪽 여백(6px)을 눌러도 포커스가 카드(tabIndex -1)로 넘어가 키보드 조작이 끊기지 않게 mousedown 기본 동작을 막는다. 항목의 click은 그대로 일어난다. */}
    <div ref={menu} id={id + "-menu"} className="problem-menu" role="menu" aria-labelledby={id + "-button"}
      data-placement={placement} hidden={!open} onKeyDown={moveFocus} onMouseDown={(event) => event.preventDefault()}>
      <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onEdit)}><Pencil size={18} /> 수정</button>
      <button type="button" role="menuitem" tabIndex={-1} data-danger onClick={() => choose(onDelete)}><Trash2 size={18} /> 삭제</button>
    </div>
  </>;
}
