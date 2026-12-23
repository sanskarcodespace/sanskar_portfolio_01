'use client';
import { useEffect, useState, useRef, type RefObject } from 'react';
import { Node, Extension, mergeAttributes, type JSONContent, type Editor } from '@tiptap/core';
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  type NodeViewProps,
} from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Undo2,
  Redo2,
  Heading2,
  Heading3,
  Heading4,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Lightbulb,
  CodeXml,
  Table2,
  Minus,
  ImagePlus,
  Link2,
  Trash2,
  Type,
  Columns2,
  Rows2,
  type LucideIcon,
} from 'lucide-react';
import { TextBlock } from '@/components/journal/Manuscript';
import { syntax } from '@/lib/journal/highlight';
import { validUrl } from '@/lib/journal/document';

function Photo({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { id, caption, alt } = node.attrs;
  return (
    <NodeViewWrapper className="wr-photo" contentEditable={false}>
      <img alt={alt} src={'/api/admin/media/' + id} />
      <button aria-label="Remove image" onClick={deleteNode}>
        <Trash2 />
      </button>
      <input
        aria-label="Image caption"
        maxLength={600}
        placeholder="Write a caption…"
        value={caption}
        onChange={(e) => updateAttributes({ caption: e.target.value })}
      />
      <input
        aria-label="Image alternative text"
        maxLength={240}
        placeholder="Describe the image for screen readers"
        value={alt}
        onChange={(e) => updateAttributes({ alt: e.target.value })}
      />
    </NodeViewWrapper>
  );
}
const picture = Node.create({
  name: 'picture',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({ id: {}, alt: { default: '' }, caption: { default: '' } }),
  renderHTML: () => ['figure', { 'data-picture': 'true' }],
  addNodeView: () => ReactNodeViewRenderer(Photo),
});
const plate = Node.create({
  name: 'plate',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({ block: {} }),
  renderHTML: () => ['div', { 'data-plate': 'original' }],
  addNodeView: () =>
    ReactNodeViewRenderer(({ node }: NodeViewProps) => (
      <NodeViewWrapper className="wr-original" contentEditable={false}>
        <TextBlock block={node.attrs.block} />
      </NodeViewWrapper>
    )),
});
const callout = Node.create({
  name: 'callout',
  content: 'block+',
  group: 'block',
  defining: true,
  addAttributes: () => ({ styleName: { default: 'note' } }),
  parseHTML: () => [{ tag: 'aside[data-note]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'aside',
    mergeAttributes(HTMLAttributes, { 'data-note': 'true' }),
    0,
  ],
});
const anchor = Extension.create({
  name: 'chapterAnchor',
  addGlobalAttributes: () => [
    {
      types: ['heading'],
      attributes: { anchor: { default: null, rendered: false, parseHTML: () => null } },
    },
  ],
});
const bubbleOptions = { placement: 'top', offset: 9 } as const;
const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3, 4] },
    codeBlock: false,
    link: { openOnClick: false, autolink: false, isAllowedUri: validUrl },
    trailingNode: false,
  }),
  TableKit.configure({ table: { resizable: false } }),
  CodeBlockLowlight.configure({ lowlight: syntax }),
  Placeholder.configure({ placeholder: 'Start writing, or type / for commands…', showOnlyCurrent: true }),
  picture,
  plate,
  callout,
  anchor,
];
type Tool = { label: string; Icon: LucideIcon; run: () => void; active?: boolean; disabled?: boolean };
function Tools({ items }: { items: Tool[] }) {
  return (
    <>
      {items.map(({ label, Icon, run, active, disabled }) => (
        <button
          key={label}
          title={label}
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={run}
        >
          <Icon />
        </button>
      ))}
    </>
  );
}
type Props = {
  initial: JSONContent;
  editorRef: RefObject<Editor | null>;
  onChange: (body: JSONContent) => void;
  image: (files?: File[]) => void;
  link: () => void;
};
export function Composer({ initial, editorRef, onChange, image, link }: Props) {
  const handle = useRef<(e: KeyboardEvent) => boolean>(() => false);
  const latest = useRef({ image, link, onChange });
  latest.current = { image, link, onChange };
  const [, refresh] = useState(0),
    [cursor, pick] = useState(0),
    [dismiss, hide] = useState(false);
  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    content: initial,
    onUpdate: ({ editor }) => {
      latest.current.onChange(editor.getJSON());
      pick(0);
      hide(false);
    },
    onTransaction: ({ transaction: t }) => {
      if (t.selectionSet || t.storedMarksSet || t.docChanged) refresh((n) => n + 1);
    },
    onBlur: () => hide(true),
    editorProps: {
      attributes: {
        class: 'wr-body',
        'aria-label': 'Article body',
        role: 'textbox',
        'aria-multiline': 'true',
        spellcheck: 'true',
      },
      handleKeyDown: (_, e) => handle.current(e),
      handlePaste: (_, e) => {
        const files = Array.from(e.clipboardData?.files || []);
        if (!files.length) return false;
        latest.current.image(files);
        return true;
      },
      handleDrop: (view, e, _, moved) => {
        const files = Array.from(e.dataTransfer?.files || []);
        if (!files.length || moved) return false;
        e.preventDefault();
        const pos = view.posAtCoords({ left: e.clientX, top: e.clientY });
        if (pos) {
          const resolved = view.state.doc.resolve(pos.pos);
          editorRef.current?.commands.setTextSelection(
            resolved.parent.isTextblock ? resolved.end() : pos.pos,
          );
        }
        latest.current.image(files);
        return true;
      },
    },
  });
  useEffect(() => {
    editorRef.current = editor;
    return () => {
      editorRef.current = null;
    };
  }, [editor, editorRef]);
  if (!editor)
    return (
      <div className="wr-wait" role="status">
        Preparing editor…
      </div>
    );
  const chain = () => editor.chain().focus();
  const item = (
    label: string,
    Icon: LucideIcon,
    run: Tool['run'],
    active?: boolean,
    disabled?: boolean,
  ) => ({ label, Icon, run, active, disabled });
  const marks = [
    item('Bold', Bold, () => chain().toggleBold().run(), editor.isActive('bold')),
    item('Italic', Italic, () => chain().toggleItalic().run(), editor.isActive('italic')),
    item('Underline', Underline, () => chain().toggleUnderline().run(), editor.isActive('underline')),
    item('Strikethrough', Strikethrough, () => chain().toggleStrike().run(), editor.isActive('strike')),
    item('Link', Link2, link, editor.isActive('link')),
  ];
  const blocks = [
    ...([2, 3, 4] as const).map((level, i) =>
      item(
        'Heading ' + level,
        [Heading2, Heading3, Heading4][i],
        () => chain().toggleHeading({ level }).run(),
        editor.isActive('heading', { level }),
      ),
    ),
    item('Bullet list', List, () => chain().toggleBulletList().run(), editor.isActive('bulletList')),
    item(
      'Numbered list',
      ListOrdered,
      () => chain().toggleOrderedList().run(),
      editor.isActive('orderedList'),
    ),
    item('Quote', Quote, () => chain().toggleBlockquote().run(), editor.isActive('blockquote')),
    item('Callout', Lightbulb, () => chain().toggleWrap('callout').run(), editor.isActive('callout')),
    item('Code block', CodeXml, () => chain().toggleCodeBlock().run(), editor.isActive('codeBlock')),
    item('Table', Table2, () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()),
    item('Divider', Minus, () => chain().setHorizontalRule().run()),
    item('Image', ImagePlus, () => image()),
  ];
  const { from, empty, $from } = editor.state.selection;
  const query =
    empty &&
    !dismiss &&
    editor.isFocused &&
    !editor.isActive('codeBlock') &&
    /^\/[\w ]*$/.test($from.parent.textContent.slice(0, $from.parentOffset))
      ? $from.parent.textContent.slice(0, $from.parentOffset)
      : '';
  const options = query
    ? [...blocks, marks[4], item('Paragraph', Type, () => chain().setParagraph().run())].filter((t) =>
        t.label.toLowerCase().includes(query.slice(1).toLowerCase()),
      )
    : [];
  const choose = (t: Tool) => {
    editor.commands.deleteRange({ from: from - query.length, to: from });
    t.run();
    hide(true);
  };
  const point = options.length ? editor.view.coordsAtPos(from) : null;
  handle.current = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      latest.current.link();
      return true;
    }
    if (!options.length) return false;
    if (e.key === 'Escape') {
      hide(true);
      return true;
    }
    if (e.key === 'Enter') {
      choose(options[cursor] || options[0]);
      return true;
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      const next = (cursor + options.length + (e.key === 'ArrowUp' ? -1 : 1)) % options.length;
      pick(next);
      document.getElementById('wr-item-' + next)?.scrollIntoView({ block: 'nearest' });
      return true;
    }
    return false;
  };
  return (
    <>
      <div className="wr-toolbar" role="group" aria-label="Formatting">
        <Tools
          items={[
            item('Undo', Undo2, () => chain().undo().run(), undefined, !editor.can().undo()),
            item('Redo', Redo2, () => chain().redo().run(), undefined, !editor.can().redo()),
          ]}
        />
        <i />
        <Tools items={marks} />
        <i />
        <Tools items={blocks} />
      </div>
      {editor.isActive('table') && (
        <div className="wr-tabletools">
          <Tools
            items={[
              item('Add row', Rows2, () => chain().addRowAfter().run()),
              item('Add column', Columns2, () => chain().addColumnAfter().run()),
              item('Delete table', Trash2, () => chain().deleteTable().run()),
            ]}
          />
          <button onClick={() => chain().deleteRow().run()}>Remove row</button>
          <button onClick={() => chain().deleteColumn().run()}>Remove column</button>
        </div>
      )}
      {editor.isActive('codeBlock') && (
        <select
          className="wr-lang"
          aria-label="Code language"
          value={editor.getAttributes('codeBlock').language || ''}
          onChange={(e) =>
            chain()
              .updateAttributes('codeBlock', { language: e.target.value || null })
              .run()
          }
        >
          <option value="">Auto detect</option>
          {syntax.listLanguages().map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      )}
      <EditorContent editor={editor} />
      <BubbleMenu editor={editor} className="wr-bubble" options={bubbleOptions}>
        <Tools items={marks} />
      </BubbleMenu>
      {point && (
        <div
          className="wr-slash"
          style={{
            left: Math.max(10, Math.min(point.left, window.innerWidth - 242)),
            top: point.bottom + 252 > innerHeight ? Math.max(8, point.top - 246) : point.bottom + 6,
          }}
        >
          {options.map((t, i) => (
            <button
              id={'wr-item-' + i}
              key={t.label}
              data-selected={cursor === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(t)}
            >
              <t.Icon />
              {t.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
