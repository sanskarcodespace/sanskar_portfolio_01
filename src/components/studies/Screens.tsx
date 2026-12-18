'use client';

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Slide } from '@/lib/studies';
import { showAnchoredDialog } from '../useReadingPosition';

const View = createContext<(file: string) => void>(() => {});

function Picture({
  slide,
  full = false,
  eager = false,
}: {
  slide: Slide;
  full?: boolean;
  eager?: boolean;
}) {
  const stem = '/studies/' + slide.file;
  const phone = slide.file.endsWith('-phone');
  const client = ['halima', 'programs'].includes(slide.file);
  const [width, height] = phone
    ? [585, 1266]
    : client
      ? [1280, 720]
      : slide.file === 'enquiry'
        ? [1390, 980]
        : [2160, 1350];
  return (
    <img
      src={stem + '.webp'}
      width={width}
      height={height}
      alt={slide.alt}
      draggable={false}
      srcSet={
        full
          ? undefined
          : stem + '-small.webp ' + (phone ? 390 : 800) + 'w, ' + stem + '.webp ' + width + 'w'
      }
      sizes={
        full
          ? undefined
          : phone
            ? '230px'
            : '(max-width: 760px) 93vw, (max-width: 1440px) 56vw, 810px'
      }
      loading={eager || full ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
    />
  );
}

export function Preview({
  slide,
  device,
  eager,
}: {
  slide: Slide;
  device: 'laptop' | 'phone' | 'browser';
  eager?: boolean;
}) {
  const open = useContext(View);
  return (
    <button
      type="button"
      className={'screen-button ' + device}
      data-file={slide.file}
      aria-haspopup="dialog"
      aria-label={'Enlarge ' + slide.label + ' screenshot'}
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        open(slide.file);
      }}
    >
      <span className="screen-shell">
        {device === 'browser' && (
          <span className="browser-bar" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        <Picture slide={slide} eager={eager} />
      </span>
      <span className="enlarge" aria-hidden="true">
        <svg
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 3H3v5m9-5h5v5M3 12v5h5m9-5v5h-5" />
        </svg>
      </span>
    </button>
  );
}

export function Screens({ slides, children }: { slides: Slide[]; children: ReactNode }) {
  const viewer = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const slide = slides[current ?? 0];
  useLayoutEffect(() => {
    const area = viewport.current;
    if (!area || !zoom) return;
    area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2;
  }, [zoom]);
  function show(i: number) {
    setZoom(false);
    setCurrent((i + slides.length) % slides.length);
  }
  function move(by: number) {
    show((current ?? 0) + by);
  }
  function open(file: string) {
    show(slides.findIndex((s) => s.file === file));
    showAnchoredDialog(viewer.current!, document.activeElement);
  }
  return (
    <View.Provider value={open}>
      {children}
      <dialog
        ref={viewer}
        className="viewer"
        aria-label="Project screenshots"
        onClose={() => {
          setCurrent(null);
          setZoom(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            move(e.key === 'ArrowRight' ? 1 : -1);
          }
        }}
      >
        <div className="viewer-toolbar">
          <span aria-live="polite">
            {(current ?? 0) + 1} / {slides.length} · {slide.label}
          </span>
          <button type="button" onClick={() => setZoom(!zoom)} aria-pressed={zoom}>
            {zoom ? 'Fit' : 'Zoom'}
          </button>
          <button type="button" aria-label="Close gallery" onClick={() => viewer.current?.close()}>
            Close ×
          </button>
        </div>
        <div
          ref={viewport}
          key={slide.file}
          className="viewer-window"
          data-zoom={zoom}
          tabIndex={0}
          onClick={(e) => {
            if (e.target === e.currentTarget) viewer.current?.close();
          }}
        >
          {current !== null && <Picture slide={slide} full />}
        </div>
        <div className="viewer-controls">
          <button type="button" aria-label="Previous screenshot" onClick={() => move(-1)}>
            ←
          </button>
          <p>{slide.caption}</p>
          <button type="button" aria-label="Next screenshot" onClick={() => move(1)}>
            →
          </button>
        </div>
      </dialog>
    </View.Provider>
  );
}
