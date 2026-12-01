"use client";

import { Trash2, Undo2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { penColors, pointLimit, strokeLimit, type Stroke } from "./lecture-model";

const colorLabels = ["검정", "주황", "파랑", "초록"];
const widths = [3, 6, 10] as const;

function pathFor(points: number[]) {
  const [x, y] = points;
  if (points.length === 2) return `M${x} ${y} l0.01 0`;
  return "M" + points.join(" ");
}

export function Drawing({ strokes, edit }: { strokes: Stroke[]; edit?: (strokes: Stroke[]) => void }) {
  const [color, setColor] = useState<Stroke["color"]>(penColors[0]);
  const [width, setWidth] = useState<Stroke["width"]>(3);
  const [active, setActive] = useState<Stroke | null>(null);
  const stroke = useRef<Stroke | null>(null);
  const pointer = useRef<number | null>(null);

  function point(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round((event.clientX - rect.left) * 640 / rect.width);
    const y = Math.round((event.clientY - rect.top) * 320 / rect.height);
    return [Math.max(0, Math.min(640, x)), Math.max(0, Math.min(320, y))];
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (!edit || pointer.current !== null || event.button !== 0 || strokes.length >= strokeLimit) return;
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = { color, width, points: point(event) };
    setActive(stroke.current);
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    if (!stroke.current || pointer.current !== event.pointerId) return;
    const [x, y] = point(event);
    const points = stroke.current.points;
    if (Math.hypot(x - points[points.length - 2], y - points[points.length - 1]) < 2) return;
    // Keep the end of long strokes while thinning the points already recorded.
    const kept = points.length >= pointLimit * 2 ? points.filter((_, i) => Math.floor(i / 2) % 2 === 0) : points;
    stroke.current = { ...stroke.current, points: [...kept, x, y] };
    setActive(stroke.current);
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    if (!stroke.current || pointer.current !== event.pointerId) return;
    if (event.type === "pointerup") move(event);
    const finished = stroke.current;
    pointer.current = null;
    stroke.current = null;
    setActive(null);
    edit?.([...strokes, finished]);
  }

  return <div className="drawing">
    {edit && <div className="drawing-tools">
      <div className="pen-palette" role="group" aria-label="펜 색상">
        {penColors.map((item, index) => <button key={item} type="button" className="pen-color"
          title={colorLabels[index]} aria-label={colorLabels[index]} aria-pressed={item === color}
          style={{ color: item }} onClick={() => setColor(item)}><span /></button>)}
      </div>
      <label className="pen-width">굵기
        <select value={width} onChange={(event) => setWidth(Number(event.target.value) as Stroke["width"])}>
          {widths.map((item, index) => <option key={item} value={item}>{["얇게", "보통", "굵게"][index]}</option>)}
        </select>
      </label>
      <button className="icon-button" type="button" title="마지막 획 취소" aria-label="마지막 획 취소" disabled={!strokes.length} onClick={() => edit(strokes.slice(0, -1))}><Undo2 size={19} /></button>
      <button className="icon-button danger" type="button" title="그림 지우기" aria-label="그림 지우기" disabled={!strokes.length}
        onClick={() => { if (window.confirm("이 그림의 모든 획을 지울까요?")) edit([]); }}><Trash2 size={17} /></button>
    </div>}
    <svg viewBox="0 0 640 320" role="img" aria-label={edit ? "그림 그리기 영역" : "강의 노트 그림"}
      className={edit ? "drawing-surface editable" : "drawing-surface"}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      {[...strokes, ...(active ? [active] : [])].map((line, index) => <path key={index}
        d={pathFor(line.points)} fill="none" stroke={line.color} strokeWidth={line.width} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
    {edit && <p className="drawing-help">{strokes.length >= strokeLimit ? "그림 영역이 가득 찼어요. 새 그림 블록을 추가해 주세요." : "마우스, 손가락 또는 펜으로 그릴 수 있어요."}</p>}
  </div>;
}
