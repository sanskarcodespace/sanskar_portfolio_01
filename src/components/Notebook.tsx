'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { animate, cubicInOut } from '@/lib/motion';
import { MotionControl } from './MotionControl';
import { useProfile } from '@/lib/cms/context';
import { lines } from '@/lib/cms/model';
import { timing } from '@/lib/profile';

function Sheet({ index }: { index: number }) {
  const phrases = lines(useProfile().phrases);
  return (
    <>
      <span className="sheet-text">{phrases[index]}</span>
      <span className="folio">
        {' '}
        0{index + 1} / 0{phrases.length}
      </span>
    </>
  );
}

function Coils() {
  return (
    <span className="coils" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <svg key={i} viewBox="0 0 18 36" preserveAspectRatio="none" overflow="visible">
          <ellipse cx="8.7" cy="30.5" rx="5.3" ry="4" fill="#fdfcf5" stroke="#c7c2b9" strokeWidth=".9" />
          <ellipse cx="8.7" cy="30.4" rx="3.7" ry="2.8" fill="#201f1d" />
          <g fill="none" strokeLinecap="round">
            <path d="M3 15V9Q3 2 9 2T15 10V23Q15 31 9 31" stroke="#655f59" strokeWidth="3.5" />
            <path d="M3 15V9Q3 2 9 2T15 10V23Q15 30 9 30" stroke="#b6b4b1" strokeWidth="2.75" />
            <path d="M4 15L4 8 Q4 2 9 2.5T14 9" stroke="#fff" strokeWidth="2.1" />
            <path d="M13.6 10V23Q13.6 29 11 29" stroke="#827f7b" strokeWidth="1.8" />
            <path d="M15.6 5 Q17 12 16 24" stroke="#43413e" strokeWidth="1.4" />
            <path d="M14.5 25Q15 28 12 29" stroke="#fff" strokeWidth="1.35" />
          </g>
        </svg>
      ))}
    </span>
  );
}

export function Notebook() {
  const phrases = lines(useProfile().phrases);
  const leaf = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const pause = useRef<(value: boolean) => void>(() => {});
  const manual = useRef<() => void>(() => {});
  useEffect(() => {
    const reduced = document.documentElement.dataset.motion === 'Reduced';
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let sequence: ReturnType<typeof animate> | undefined;
    let timer = 0;
    let visible = false;
    let first = true;
    let paused = false;
    const backgrounded = () => !visible || document.hidden || !!document.querySelector('dialog[open]');
    const schedule = () => {
      window.clearTimeout(timer);
      if (!paused && !reduced && !motion.matches && !backgrounded()) {
        const wait = first && document.documentElement.dataset.intro ? timing.enter + timing.handoff : 0;
        timer = window.setTimeout(next, (timing.reading + wait) * 1000);
      }
    };
    const commit = () => flushSync(() => setIndex((n) => (n + 1) % phrases.length));
    const next = () => {
      if (sequence || backgrounded()) return;
      first = false;
      window.clearTimeout(timer);
      if (reduced || motion.matches) {
        commit();
        return;
      }
      // The sheet pivots around its punched edge. A slow lift, quick turn
      // past vertical and a long settle leave the next leaf in front.
      const points = [
        [0, 0],
        [0.11, 6],
        [0.25, 42],
        [0.36, 119],
        [0.45, 200],
        [0.56, 291],
        [0.73, 334],
        [0.9, 349],
        [1, 352],
      ];
      const duration = timing.turn * 1000;
      sequence = animate(
        duration,
        (elapsed) => {
          const progress = elapsed / duration;
          const j = points.findIndex(([u]) => u >= progress);
          if (j < 1) return;
          const [a, b] = points[j - 1],
            [c, d] = points[j];
          // Cubic Hermite interpolation keeps angular velocity continuous.
          const [p, q] = points[Math.max(0, j - 2)],
            [r, s] = points[Math.min(points.length - 1, j + 1)];
          const u = (progress - a) / (c - a);
          const v = ((d - q) / (c - p)) * (c - a),
            w = ((s - b) / (r - a)) * (c - a);
          const angle = b + (d - b) * u * u * (3 - 2 * u) + u * (1 - u) * (v * (1 - u) - w * u);
          if (leaf.current) {
            // As the sheet rolls over the coils, only the curl at the
            // binding remains in front of the stack. Keep the hinge fixed.
            const wrap = Math.min(1, Math.max(0, (angle - 66) / 25));
            const length = 1 - 0.91 * wrap * wrap * (3 - 2 * wrap);
            leaf.current.style.transform =
              'translateZ(.004em) rotateX(' + angle + 'deg) scaleY(' + length + ')';
            leaf.current.style.setProperty(
              '--illumination',
              String(1 - 0.14 * Math.abs(Math.sin((angle * Math.PI) / 180))),
            );
          }
          if (shade.current)
            shade.current.style.opacity = String(0.18 * (1 - cubicInOut(Math.min(1, progress * 2.1))));
        },
        () => {
          sequence = undefined;
          commit();
          leaf.current?.style.removeProperty('transform');
          leaf.current?.style.removeProperty('--illumination');
          shade.current?.style.removeProperty('opacity');
          schedule();
        },
      );
    };
    pause.current = (value) => {
      paused = value;
      if (paused) sequence?.finish();
      schedule();
    };
    manual.current = () => {
      if (leaf.current) next();
    };
    function visibility() {
      if (backgrounded()) {
        window.clearTimeout(timer);
        sequence?.pause();
      } else if (sequence) sequence.resume();
      else schedule();
    }
    function change() {
      if (motion.matches) sequence?.finish();
      schedule();
    }
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    });
    view.observe(leaf.current!.closest('button')!);
    const dialogs = new MutationObserver(visibility);
    dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    motion.addEventListener('change', change);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      view.disconnect();
      dialogs.disconnect();
      sequence?.pause();
      window.clearTimeout(timer);
      motion.removeEventListener('change', change);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  return (
    <span className="paper-line" data-arrive>
      <button
        type="button"
        className="notebook"
        aria-label={phrases[index] + ' 0' + (index + 1) + ' / 0' + phrases.length + '. Next page'}
        title="Turn the page"
        onClick={() => manual.current()}
      >
        <span className="notebook-pose" aria-hidden="true">
          <span className="backboard" />
          <span className="paper-block">
            <Sheet index={(index + 1) % phrases.length} />
            <span className="cast" ref={shade} />
          </span>
          <span className="turn-leaf" ref={leaf}>
            <span className="paper-front">
              <Sheet index={index} />
            </span>
            <span className="paper-reverse" />
          </span>
          <Coils />
        </span>
      </button>
      <MotionControl label="automatic page turns" change={(value) => pause.current(value)} />
    </span>
  );
}
