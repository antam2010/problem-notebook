"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type MouseEvent, type ReactNode, type RefObject, type SyntheticEvent } from "react";

type Props = {
  open: boolean;
  busy: boolean;
  // 패널이 열린 뒤 포커스를 줄 입력칸
  initialFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
};

// 안쪽 입력 도구 dialog(app/input-tools.tsx)의 close·cancel 이벤트는 브라우저에서는 위로 올라가지 않지만,
// React는 바깥 dialog의 onClose·onCancel까지 올려 보낸다(click은 원래 올라간다).
// 그래서 대상이 패널 dialog 자신인 이벤트만 패널 일로 처리한다.
function targetsPanel(event: SyntheticEvent<HTMLDialogElement>) {
  return event.target === event.currentTarget;
}

// 문제 편집기를 담는 dialog. 861px 이상에서는 오른쪽에 붙는 패널, 860px 이하에서는 전체 화면이다(globals.css의 .editor-panel).
// 닫혀 있어도 그려 둔 채로 둔다. 작성 중인 내용은 부모 상태에 있어서 X·Esc·배경 클릭으로 닫아도 그대로 남고,
// 저장 중(busy)에는 셋 다 막는다.
export default function EditorPanel({ open, busy, initialFocus, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // 배경에서 누르기 시작한 클릭만 배경 클릭으로 본다. 입력칸에서 글자를 고르다 패널 밖에서 손을 떼도
  // dialog 자신이 클릭 대상이 되기 때문이다.
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open === open) return;
    if (open) {
      // showModal이 첫 버튼(X)에 준 포커스를 문제 입력칸으로 옮긴다.
      element.showModal();
      initialFocus.current?.focus();
      return;
    }
    // 패널 안에서 연 입력 도구 창도 먼저 닫는다. 남겨 두면 닫힌 패널 속에서 보이지 않는 채로 다른 화면을 계속 막을 수 있다.
    element.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((nested) => nested.close());
    element.close();
  }, [open, initialFocus]);

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (!busy && pressedBackdrop.current && targetsPanel(event)) event.currentTarget.close();
  }

  return <dialog ref={dialog} className="editor-panel" aria-labelledby="editor-title"
    onClose={(event) => { if (targetsPanel(event)) onClose(); }}
    onCancel={(event) => { if (busy && targetsPanel(event)) event.preventDefault(); }}
    onPointerDown={(event) => { pressedBackdrop.current = targetsPanel(event); }}
    onClick={closeOnBackdrop}>
    <button type="button" className="editor-panel-close" aria-label="닫기" disabled={busy}
      onClick={() => dialog.current?.close()}><X size={22} /></button>
    <div className="editor-panel-body">{children}</div>
  </dialog>;
}
