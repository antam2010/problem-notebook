"use client";

import { Camera, Check, ClipboardPaste, ImagePlus, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";

type Mode = "paste" | "polish" | "photo";
type Insert = (text: string, replace: boolean) => string | void;

const tools = [
  { mode: "paste", label: "붙여넣기", icon: ClipboardPaste },
  { mode: "polish", label: "AI 다듬기", icon: Sparkles },
  { mode: "photo", label: "사진에서 글자", icon: Camera },
] as const;

interface Props {
  destination: string;
  limit: number;
  current?: string;
  polishOnly?: boolean;
  onApply: Insert;
}

export default function InputTools({ destination, limit, current = "", polishOnly, onApply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sourceField = useRef<HTMLTextAreaElement>(null);
  const generation = useRef(0);
  const headingId = useId();
  const [mode, setMode] = useState<Mode | null>(null);
  const [source, setSource] = useState("");
  const [manual, setManual] = useState(false);
  const [replace, setReplace] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [previewFailed, setPreviewFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [clipboardBusy, setClipboardBusy] = useState(false);

  useEffect(() => {
    if (!image) return;
    const url = URL.createObjectURL(image);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URL을 만들고 cleanup에서 revoke해야 해서 렌더 중에 계산할 수 없다
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function open(next: Mode) {
    generation.current++;
    setMode(next);
    setSource(next === "polish" ? current : "");
    setManual(false);
    setReplace(next === "polish" && Boolean(current));
    setImage(null);
    setImageUrl("");
    setPreviewFailed(false);
    setError("");
    setFeedback("");
    setClipboardBusy(false);
    dialog.current?.showModal();
    if (next !== "photo") requestAnimationFrame(() => {
      if (dialog.current?.open) sourceField.current?.focus();
    });
    if (next === "paste") void readClipboard();
  }

  async function readClipboard() {
    const token = ++generation.current;
    setFeedback("");
    setClipboardBusy(true);
    try {
      const clipboard = await navigator.clipboard.readText();
      if (token !== generation.current) return;
      if (clipboard.length > limit) {
        setFeedback("복사한 글이 너무 길어요. 나눠서 붙여넣어 주세요.");
        return;
      }
      if (!clipboard.trim()) {
        setFeedback("클립보드에 붙여넣을 글이 없어요.");
        return;
      }
      setSource(clipboard);
      sourceField.current?.focus();
    } catch {
      if (token === generation.current) {
        setFeedback("입력칸을 길게 누르거나 Ctrl/⌘+V로 붙여넣어 주세요.");
        sourceField.current?.focus();
      }
    } finally {
      if (token === generation.current) setClipboardBusy(false);
    }
  }

  function selectImage(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") && !/\.(heic|heif|jpe?g|png|webp|gif|avif|bmp|tiff?)$/i.test(file.name)) {
      setError("이미지 파일을 선택해 주세요.");
      return;
    }
    setError("");
    setPreviewFailed(false);
    setImageUrl("");
    setImage(file);
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    selectImage(event.dataTransfer.files[0]);
  }

  function apply() {
    if (!source.trim()) return;
    if (source.length > limit) {
      setError("글이 너무 길어요. 나눠서 추가해 주세요.");
      return;
    }
    const problem = onApply(source, replace);
    if (problem) setError(problem);
    else dialog.current?.close();
  }

  const active = tools.find((item) => item.mode === mode);
  const ActiveIcon = active?.icon;
  const canApply = mode === "paste" || manual;
  const photoInput = mode === "photo" && !manual;
  const inputLabel = mode === "paste" ? "붙여넣을 글" : mode === "photo" ? "사진에서 옮긴 글" : manual ? "직접 다듬은 글" : "다듬을 원문";

  return <>
    <div className={polishOnly ? "capture-inline" : "capture-tools"} role="group" aria-label={destination + " 입력 도구"}>
      {tools.filter((tool) => !polishOnly || tool.mode === "polish").map(({ mode, label, icon: Icon }) =>
        <button className={mode === "paste" ? "capture-button capture-paste" : "capture-button"} type="button" key={mode} onClick={() => open(mode)}>
          <Icon size={17} aria-hidden="true" />{label}
        </button>
      )}
    </div>
    <dialog className="capture-dialog" aria-labelledby={headingId} ref={dialog}
      onClose={() => {
        generation.current++;
        setImage(null);
        setImageUrl("");
        setMode(null);
      }}
      onPaste={(event) => {
        if (mode !== "photo") return;
        const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
        if (!file) return;
        event.preventDefault();
        selectImage(file);
      }}>
      {active && <>
        <div className="dialog-heading">
          <div className="capture-heading">
            <span className="editor-icon">{ActiveIcon && <ActiveIcon size={21} />}</span>
            <div><h2 id={headingId}>{active.label}</h2><span>{destination}에 추가</span></div>
          </div>
          <button className="icon-button" type="button" aria-label="입력 도구 닫기" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        {mode !== "paste" && <div className="capture-unavailable" role="status">
          <strong>API 연결 전</strong>
          <span>{mode === "polish" ? "지금은 원문을 직접 다듬어서 반영할 수 있어요." : "사진은 미리 볼 수 있어요. 글자는 직접 옮겨 적거나 붙여넣을 수 있어요."}</span>
        </div>}
        {mode === "photo" && <div className="capture-image" onDragOver={(event) => event.preventDefault()} onDrop={drop}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 만든 blob: 미리보기 주소라 next/image로 최적화할 수 없다 */}
          {imageUrl && !previewFailed && <img src={imageUrl} alt="선택한 사진 미리보기" onError={() => setPreviewFailed(true)} />}
          {image ? <div className="capture-image-name">
            <span>{image.name}{previewFailed && " (미리보기 지원 안 됨)"}</span>
            <button className="icon-button" type="button" aria-label="사진 제거" onClick={() => { setImage(null); setImageUrl(""); setError(""); }}><X size={17} /></button>
          </div> : <p>촬영한 사진이나 문제 스크린샷을 선택하세요.</p>}
          <div className="capture-file-actions">
            <label className="secondary capture-file"><Camera size={17} />사진 찍기
              <input type="file" aria-label="사진 찍기" accept="image/*" capture="environment" onChange={(event) => {
                selectImage(event.target.files?.[0]); event.target.value = "";
              }} />
            </label>
            <label className="secondary capture-file"><ImagePlus size={17} />이미지 선택
              <input type="file" aria-label="이미지 선택" accept="image/*,.heic,.heif" onChange={(event) => {
                selectImage(event.target.files?.[0]); event.target.value = "";
              }} />
            </label>
          </div>
        </div>}
        {!photoInput && <div className="capture-text">
          <label>
            <span>{inputLabel}</span>
            <textarea ref={sourceField} rows={6} maxLength={limit} value={source}
              placeholder={mode === "paste" ? "메모장에서 복사한 글을 붙여넣으세요." : "텍스트를 붙여넣거나 직접 입력하세요."}
              onChange={(event) => {
                generation.current++;
                setClipboardBusy(false);
                setFeedback("");
                setError("");
                setSource(event.target.value);
              }} onPaste={(event) => {
                const inserted = event.clipboardData.getData("text");
                const { selectionStart, selectionEnd } = event.currentTarget;
                if (source.length - (selectionEnd - selectionStart) + inserted.length <= limit) return;
                event.preventDefault();
                setError("복사한 글이 너무 길어요. 나눠서 붙여넣어 주세요.");
              }} />
          </label>
          {mode === "paste" && <button type="button" className="secondary" disabled={clipboardBusy}
            onClick={() => { if (!source || window.confirm("입력칸의 글을 클립보드 내용으로 바꿀까요?")) void readClipboard(); }}>
            <ClipboardPaste size={16} />클립보드에서 가져오기
          </button>}
          {feedback && <p className="capture-feedback" role="status">{feedback}</p>}
        </div>}
        {canApply && Boolean(current) && <label className="capture-replace">
          <input type="checkbox" checked={replace} onChange={(event) => { setReplace(event.target.checked); setError(""); }} />
          기존 글 바꾸기
        </label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>취소</button>
          {canApply ? <button type="button" className="primary" disabled={!source.trim()} onClick={apply}>
            <Check size={17} />{replace ? "바꾸기" : "추가"}
          </button> : <button type="button" className="primary" onClick={() => {
            setManual(true);
            requestAnimationFrame(() => sourceField.current?.focus());
          }}>{mode === "photo" ? "직접 옮겨 적기" : "직접 다듬기"}</button>}
        </div>
      </>}
    </dialog>
  </>;
}
