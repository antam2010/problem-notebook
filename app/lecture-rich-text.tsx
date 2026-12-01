"use client";

import { Node, type JSONContent } from "@tiptap/core";
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type NodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading, Plus, Underline } from "lucide-react";
import { useEffect, useState } from "react";
import { Drawing } from "./lecture-drawing";
import type { Block, Stroke } from "./lecture-model";

type TextBlock = Exclude<Block, { kind: "drawing" }>;

export function formattedRuns(block: TextBlock, from = 0, to = block.text.length) {
  const marks = block.marks ?? [];
  const boundaries = [...new Set([from, to, ...marks.flatMap(mark => [mark.from, mark.to])
    .filter(offset => offset > from && offset < to)])].sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, index) => ({
    text: block.text.slice(start, boundaries[index + 1]),
    marks: (["bold", "underline"] as const).filter(kind =>
      marks.some(mark => mark.kind === kind && mark.from <= start && mark.to > start)),
  }));
}

// 목록은 한 블록에 줄바꿈으로 담긴다. 줄마다 글자 위치를 알아야 굵게·밑줄을 나눠 보여 줄 수 있다.
export function listLines(text: string) {
  let offset = 0;
  return text.split("\n").map(line => {
    const from = offset;
    offset += line.length + 1;
    return { line, from, to: from + line.length };
  });
}

function inline(block: TextBlock, from = 0, to = block.text.length): JSONContent[] {
  return formattedRuns(block, from, to).flatMap(run => run.text.split("\n").flatMap((line, index) => [
    ...(index ? [{ type: "hardBreak", marks: run.marks.map(type => ({ type })) }] : []),
    ...(line ? [{ type: "text", text: line, marks: run.marks.map(type => ({ type })) }] : []),
  ]));
}

function toDocument(blocks: Block[]): JSONContent {
  return { type: "doc", content: blocks.map(block => {
    if (block.kind === "drawing") return { type: "drawing", attrs: { strokes: block.strokes } };
    if (block.kind === "heading") return { type: "heading", attrs: { level: 2 }, content: inline(block) };
    if (block.kind === "code") return { type: "codeBlock", content: block.text ? [{ type: "text", text: block.text }] : [] };
    if (block.kind === "list") return { type: "bulletList", content: listLines(block.text).map(({ from, to }) =>
      ({ type: "listItem", content: [{ type: "paragraph", content: inline(block, from, to) }] })) };
    return { type: "paragraph", content: inline(block) };
  }) };
}

function fromDocument(document: JSONContent): Block[] {
  return (document.content ?? []).flatMap((node): Block[] => {
    const id = crypto.randomUUID();
    if (node.type === "drawing") return [{ id, kind: "drawing", strokes: node.attrs?.strokes ?? [] }];
    const kind = node.type === "heading" ? "heading" : node.type === "codeBlock" ? "code"
      : node.type === "bulletList" ? "list" : "text";
    let text = "";
    const marks: NonNullable<TextBlock["marks"]> = [];
    function append(child: JSONContent) {
      if (child.type === "hardBreak" || child.text) {
        const from = text.length;
        text += child.text ?? "\n";
        for (const { type } of child.marks ?? []) {
          if (type === "bold" || type === "underline") marks.push({ from, to: text.length, kind: type });
        }
        return;
      }
      child.content?.forEach((item, index) => {
        if (index && (child.type === "bulletList" || child.type === "listItem")) text += "\n";
        append(item);
      });
    }
    append(node);
    return [{ id, kind, text, ...(marks.length ? { marks } : {}) }];
  });
}

function DrawingNode({ node, updateAttributes, getPos, editor }: NodeViewProps) {
  const [editing, setEditing] = useState(node.attrs.strokes.length === 0);
  return <NodeViewWrapper contentEditable={false} className="lecture-drawing-node">
    <button type="button" className="secondary" onClick={() => {
      if (editing) {
        const position = getPos();
        if (typeof position === "number") {
          const after = position + node.nodeSize;
          if (after === editor.state.doc.content.size) editor.chain().insertContentAt(after, { type: "paragraph" }).run();
          editor.commands.focus(after + 1);
        }
      }
      setEditing(!editing);
    }}>{editing ? "그림 편집 완료" : "손그림 편집"}</button>
    <Drawing strokes={node.attrs.strokes} edit={editing ? (strokes: Stroke[]) => updateAttributes({ strokes }) : undefined} />
  </NodeViewWrapper>;
}

const drawing = Node.create({
  name: "drawing",
  group: "block",
  atom: true,
  addAttributes: () => ({ strokes: { default: [], rendered: false } }),
  renderHTML: () => ["div", { "data-drawing": "" }],
  addNodeView: () => ReactNodeViewRenderer(DrawingNode),
});

export function LectureRichText({ blocks, disabled, onChange, onCursor }: {
  blocks: Block[]; disabled: boolean; onChange: (blocks: Block[]) => void; onCursor: (index: number) => void;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({
      heading: { levels: [2] }, orderedList: false, blockquote: false, horizontalRule: false,
      italic: false, strike: false, link: false, code: false,
    }), drawing],
    editorProps: { attributes: { "aria-label": "강의 필기", role: "textbox", "aria-multiline": "true" } },
    content: toDocument(blocks),
    onUpdate: ({ editor }) => onChange(fromDocument(editor.getJSON())),
    // 커서가 있는 문단의 순서. 블록 순서와 문서의 최상위 노드 순서가 같다.
    onSelectionUpdate: ({ editor }) => onCursor(editor.state.selection.$from.index(0)),
    onFocus: ({ editor }) => onCursor(editor.state.selection.$from.index(0)),
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  const state = useEditorState({ editor, selector: ({ editor }) => ({
    bold: editor?.isActive("bold") ?? false,
    underline: editor?.isActive("underline") ?? false,
    heading: editor?.isActive("heading") ?? false,
  }) });
  const headings = blocks.flatMap((block, index) => block.kind === "heading" && block.text.trim() ? [{ index, text: block.text }] : []);
  if (!editor) return null;

  return <div className="lecture-writing">
    <details className="lecture-writing-toc" open>
      <summary>목차</summary>
      {headings.map(({ index, text }) => <button type="button" key={index} onClick={() => {
        editor.view.dom.children[index]?.scrollIntoView({ block: "center" });
      }}>{text}</button>)}
    </details>
    <div className="lecture-writing-main">
      <div className="lecture-format" role="group" aria-label="필기 도구">
        <button type="button" aria-label="굵게" aria-pressed={state?.bold} onMouseDown={event => event.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={18} /></button>
        <button type="button" aria-label="밑줄" aria-pressed={state?.underline} onMouseDown={event => event.preventDefault()} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={18} /></button>
        <button type="button" aria-label="소제목" aria-pressed={state?.heading} onMouseDown={event => event.preventDefault()} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading size={18} /></button>
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={() => {
          editor.chain().command(({ tr }) => {
            const { $from } = tr.selection;
            if (!$from.depth) {
              tr.insert($from.pos, editor.schema.nodes.drawing.create());
              return true;
            }
            let position = $from.after(1);
            if ($from.depth === 1 && $from.parent.isTextblock) {
              if ($from.parentOffset === 0) position = $from.before(1);
              else if ($from.parentOffset < $from.parent.content.size) {
                tr.split($from.pos);
                position = $from.pos + 1;
              }
            }
            tr.insert(position, editor.schema.nodes.drawing.create());
            return true;
          }).run();
        }}><Plus size={18} /> 손그림</button>
      </div>
      <EditorContent editor={editor} />
    </div>
  </div>;
}
