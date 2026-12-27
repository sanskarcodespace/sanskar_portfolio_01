'use client';
import { useCommandTarget, focusResult } from '../interactions/useCommandTarget';
import { useState, useRef, useEffect, type KeyboardEvent, type PointerEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  FileText,
  Maximize2,
} from 'lucide-react';
import { media, type Row } from '@/lib/cms/model';
import { useSite } from '@/lib/cms/context';
import { level, tilt } from './Motion';
import './archive.css';

function date(value: string) {
  return value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(value + 'T00:00:00Z'),
      )
    : '';
}
function Document({ src, title }: { src: string; title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [page, select] = useState(1),
    [count, pages] = useState(0),
    [error, fail] = useState(false);
  const [doc, set] = useState<import('pdfjs-dist').PDFDocumentProxy>();
  useEffect(() => {
    let gone = false,
      task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    async function load() {
      const pdf = await import('pdfjs-dist');
      if (gone) return;
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      task = pdf.getDocument({
        url: src,
        useWasm: false,
        disableAutoFetch: true,
        disableStream: true,
        enableXfa: false,
        stopAtErrors: true,
      });
      const file = await task.promise;
      if (!gone) {
        pages(file.numPages);
        set(file);
      }
    }
    load().catch(() => {
      if (!gone) fail(true);
    });
    return () => {
      gone = true;
      void task?.destroy();
    };
  }, [src]);
  useEffect(() => {
    if (!doc) return;
    let gone = false,
      task: import('pdfjs-dist').RenderTask | undefined;
    async function render(file: import('pdfjs-dist').PDFDocumentProxy) {
      const sheet = await file.getPage(page);
      const el = canvas.current;
      if (gone || !el) return;
      const original = sheet.getViewport({ scale: 1 });
      const viewport = sheet.getViewport({
        scale:
          Math.min(3200, Math.max(1700, innerWidth * devicePixelRatio * 1.45)) /
          Math.max(original.width, original.height),
      });
      el.width = Math.ceil(viewport.width);
      el.height = Math.ceil(viewport.height);
      task = sheet.render({ canvas: el, viewport });
      await task.promise;
    }
    render(doc).catch(() => {
      if (!gone) fail(true);
    });
    return () => {
      gone = true;
      task?.cancel();
    };
  }, [doc, page]);
  if (error)
    return (
      <a className="folio-link" href={src} target="_blank" rel="noreferrer">
        Open original PDF ↗
      </a>
    );
  return (
    <>
      {!doc && <p role="status">Opening document…</p>}
      <canvas ref={canvas} aria-label={title + ' · page ' + page} hidden={!doc} />
      {count > 1 && (
        <div className="pdf-pager" onPointerDown={(e) => e.stopPropagation()}>
          <button disabled={page === 1} onClick={() => select(page - 1)}>
            Previous page
          </button>{' '}
          {page} / {count}
          <button disabled={page === count} onClick={() => select(page + 1)}>
            Next page
          </button>
        </div>
      )}
    </>
  );
}
function Viewer({ items, initial, close }: { items: Row[]; initial: number; close: () => void }) {
  const site = useSite(),
    dialog = useRef<HTMLDialogElement>(null),
    stage = useRef<HTMLDivElement>(null);
  const [index, select] = useState(initial),
    [scale, zoom] = useState(1),
    [pan, move] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; left: number; top: number; id: number } | null>(null);
  const record = items[index],
    src = media(site, record.file),
    pdf = src.endsWith('.pdf'),
    project = site.projects.find((r) => r.id === record.project);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const reset = () => {
      drag.current = null;
      move({ x: 0, y: 0 });
      zoom(1);
    };
    window.addEventListener('resize', reset);
    return () => {
      node.close();
      window.removeEventListener('resize', reset);
    };
  }, []);
  function clamp(x: number, y: number, s = scale) {
    const w = ((stage.current?.clientWidth || 0) * (s - 1)) / 2,
      h = ((stage.current?.clientHeight || 0) * (s - 1)) / 2;
    return { x: Math.max(-w, Math.min(w, x)), y: Math.max(-h, Math.min(h, y)) };
  }
  function magnify(s: number) {
    const next = Math.min(4, Math.max(1, s));
    zoom(next);
    move(clamp(pan.x, pan.y, next));
  }
  function step(d: number) {
    magnify(1);
    drag.current = null;
    select((index + d + items.length) % items.length);
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowLeft' ? -1 : 1);
    else if (e.key === '+' || e.key === '=') magnify(scale + 0.5);
    else if (e.key === '-') magnify(scale - 0.5);
    else if (e.key === '0') magnify(1);
    else if (e.key === 'Escape') {
      dialog.current?.close();
      close();
    } else return;
    e.preventDefault();
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest('a,button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, left: pan.x, top: pan.y, id: e.pointerId };
  }
  function shift(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (scale > 1) move(clamp(d.left + dx, d.top + dy));
    else if (e.type === 'pointerup' && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35)
      step(dx < 0 ? 1 : -1);
    if (e.type === 'pointerup') drag.current = null;
  }
  return (
    <dialog
      ref={dialog}
      className="document-viewer"
      aria-labelledby="document-title"
      onKeyDown={key}
      onCancel={close}
    >
      <header>
        <span aria-live="polite">
          {index + 1} / {items.length}
        </span>
        {src && (
          <>
            <button aria-label="Zoom out" disabled={scale <= 1} onClick={() => magnify(scale - 0.5)}>
              <ZoomOut />
            </button>
            <output>{Math.round(scale * 100)}%</output>
            <button aria-label="Zoom in" disabled={scale >= 4} onClick={() => magnify(scale + 0.5)}>
              <ZoomIn />
            </button>
            <button aria-label="Reset zoom" onClick={() => magnify(1)}>
              <RotateCcw />
            </button>
          </>
        )}
        <button
          aria-label="Close viewer"
          onClick={() => {
            dialog.current?.close();
            close();
          }}
        >
          <X />
        </button>
      </header>
      <div
        className="document-stage"
        ref={stage}
        data-zoom={scale > 1}
        onPointerDown={start}
        onPointerMove={shift}
        onPointerUp={shift}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={(e) => {
          if (src && !(e.target as HTMLElement).closest('button')) magnify(scale > 1 ? 1 : 2);
        }}
      >
        <div
          key={record.id}
          className="document-surface"
          style={
            {
              '--view-scale': scale,
              '--view-x': pan.x + 'px',
              '--view-y': pan.y + 'px',
            } as React.CSSProperties
          }
        >
          {pdf ? (
            <Document src={src} title={record.title} />
          ) : src ? (
            <img
              src={src}
              alt={site.media.find((m) => m.id === record.file)?.alt || record.title}
              draggable={false}
            />
          ) : (
            <FileText size={74} />
          )}
        </div>
      </div>
      <footer>
        {items.length > 1 && (
          <button aria-label="Previous certificate" onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
        )}
        <div className="doc-info" key={record.id} aria-live="polite">
          <h2 id="document-title">{record.title}</h2>
          <p>
            {[
              record.issuer,
              date(record.issued),
              record.expiry && 'Expires ' + date(record.expiry),
              record.credential && 'ID ' + record.credential,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {record.description && <p>{record.description}</p>}
          {record.skills && <p>{record.skills}</p>}
          <div>
            {record.url && (
              <a href={record.url} target="_blank" rel="noreferrer">
                Verify credential ↗
              </a>
            )}
            {pdf && record.download === '1' && (
              <a href={src} download={record.title + '.pdf'}>
                Download PDF ↓
              </a>
            )}
            {project && <a href={'/projects/' + project.slug}>{project.name} ↗</a>}
          </div>
        </div>
        {items.length > 1 && (
          <button aria-label="Next certificate" onClick={() => step(1)}>
            <ChevronRight />
          </button>
        )}
      </footer>
    </dialog>
  );
}
export function Archive() {
  const site = useSite(),
    [filter, set] = useState(''),
    [index, open] = useState<number | null>(null);
  const source = [...site.certificates].sort((a, b) => Number(b.featured) - Number(a.featured));
  useCommandTarget('certificate-', (id) => {
    const i = source.findIndex((r) => r.id === id);
    if (i < 0) return;
    set('');
    requestAnimationFrame(() => {
      const card = document.querySelectorAll<HTMLButtonElement>('.document-entry')[i];
      if (card) {
        focusResult(card);
        card.click();
      }
    });
  });
  const category = (r: Row) => r.category || r.issuer || 'Other';
  const items = source.filter((r) => !filter || category(r) === filter);
  const filters = [...new Set(source.map(category))];
  return (
    <>
      {filters.length > 1 && (
        <div className="folio-filters" role="group" aria-label="Filter documents">
          {['', ...filters].map((f) => (
            <button aria-pressed={filter === f} key={f} onClick={() => set(f)}>
              {f || 'All'}
            </button>
          ))}
        </div>
      )}
      <div className="archive-grid">
        {items.map((r, i) => {
          const file = media(site, r.file);
          return (
            <button
              key={r.id}
              className="document-entry"
              aria-haspopup="dialog"
              onPointerMove={tilt}
              onPointerLeave={level}
              onClick={() => open(i)}
            >
              <span className="document-stack">
                <span className="document-leaf">
                  {file.endsWith('.webp') ? (
                    <img src={file + '?w=704'} width="704" loading="lazy" alt="" />
                  ) : (
                    <>
                      <FileText size="2em" />
                      <strong>{r.title}</strong>
                      <small>{file ? 'PDF' : 'Credential'}</small>
                    </>
                  )}
                </span>
              </span>
              <span className="doc-label">
                {[r.issuer, date(r.issued)].filter(Boolean).join(' · ')}
                <Maximize2 size={16} />
              </span>
              <strong>{r.title}</strong>
            </button>
          );
        })}
      </div>
      {index !== null && <Viewer initial={index} items={items} close={() => open(null)} />}
    </>
  );
}
