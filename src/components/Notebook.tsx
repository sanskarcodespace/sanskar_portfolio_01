'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { gsap } from 'gsap';
import { phrases, timing } from '@/lib/profile';

function Sheet({ index }: { index: number }) {
  return (
    <>
      <span className="sheet-text">{phrases[index]}</span>
      <span className="folio">
        0{index + 1} / 0{phrases.length}
      </span>
    </>
  );
}

function Coils() {
  return (
    <span className="coils" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <svg key={i} viewBox="0 0 18 36" overflow="visible">
          <ellipse
            cx="8.7"
            cy="30.5"
            rx="5.3"
            ry="4"
            fill="#fdfcf5"
            stroke="#c7c2b9"
            strokeWidth=".9"
          />
          <ellipse cx="8.7" cy="30.4" rx="3.7" ry="2.8" fill="#201f1d" />
          <g fill="none" strokeLinecap="round">
            <path
              d="M7 31C2 30 3 23 3 10Q3 2 9 2T15 10V23Q15 31 10 31"
              stroke="#655f59"
              strokeWidth="4"
            />
            <path
              d="M6.5 30C2 29 3 23 3 10Q3 2 9 2T15 10V23Q15 30 10.5 30"
              stroke="#b6b4b1"
              strokeWidth="3.5"
            />
            <path d="M4 26L4 8 Q4 2 9 2.5T14 9" stroke="#fff" strokeWidth="2.1" />
            <path d="M2 18V9 Q2 5 5 3" stroke="#eeeae7" strokeWidth="1.5" />
            <path d="M13.6 10V23Q13.6 29 11 29" stroke="#827f7b" strokeWidth="1.8" />
            <path d="M15.6 5 Q17 12 16 24" stroke="#43413e" strokeWidth="1.4" />
            <path d="M2.8 25Q2.6 29 6 30M14.5 25Q15 28 12 29" stroke="#fff" strokeWidth="1.35" />
            <path d="M4.4 8L4.4 18" stroke="#e0dedb" strokeWidth="1" />
          </g>
        </svg>
      ))}
    </span>
  );
}

export function Notebook() {
  const leaf = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const manual = useRef<() => void>(() => {});
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let sequence: gsap.core.Timeline | undefined;
    let timer = 0;
    const backgrounded = () => document.hidden || !!document.querySelector('.ability-room[open]');
    const schedule = () => {
      window.clearTimeout(timer);
      if (!motion.matches && !backgrounded())
        timer = window.setTimeout(next, timing.reading * 1000);
    };
    const commit = () => flushSync(() => setIndex((n) => (n + 1) % phrases.length));
    const next = () => {
      if (sequence?.isActive()) return;
      window.clearTimeout(timer);
      if (motion.matches) {
        commit();
        return;
      }
      // The sheet pivots around its punched edge. A slow lift, quick turn
      // past vertical and a long settle leave the next leaf in front.
      const arc = { at: 0 };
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
      const ease = gsap.parseEase('power2.inOut');
      sequence = gsap.timeline({
        onComplete: () => {
          commit();
          gsap.set(leaf.current, { clearProps: 'transform,--illumination' });
          gsap.set(shade.current, { opacity: 0 });
          schedule();
        },
      });
      sequence.to(arc, {
        at: 1,
        duration: timing.turn,
        ease: 'none',
        onUpdate: () => {
          const j = points.findIndex(([u]) => u >= arc.at);
          if (j < 1) return;
          const [a, b] = points[j - 1],
            [c, d] = points[j];
          // Cubic Hermite interpolation keeps angular velocity continuous.
          const [p, q] = points[Math.max(0, j - 2)],
            [r, s] = points[Math.min(points.length - 1, j + 1)];
          const u = (arc.at - a) / (c - a);
          const v = ((d - q) / (c - p)) * (c - a),
            w = ((s - b) / (r - a)) * (c - a);
          const angle = b + (d - b) * u * u * (3 - 2 * u) + u * (1 - u) * (v * (1 - u) - w * u);
          if (leaf.current) {
            leaf.current.style.transform = 'translateZ(.004em) rotateX(' + angle + 'deg)';
            leaf.current.style.setProperty(
              '--illumination',
              String(1 - 0.14 * Math.abs(Math.sin((angle * Math.PI) / 180))),
            );
          }
          if (shade.current)
            shade.current.style.opacity = String(0.18 * (1 - ease(Math.min(1, arc.at * 2.1))));
        },
      });
    };
    manual.current = () => {
      if (leaf.current) next();
    };
    function visibility() {
      if (backgrounded()) {
        window.clearTimeout(timer);
        sequence?.pause();
      } else if (sequence?.paused()) sequence.resume();
      else schedule();
    }
    function change() {
      if (motion.matches) sequence?.progress(1);
      schedule();
    }
    motion.addEventListener('change', change);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('abilityvisibility', visibility);
    if (!motion.matches) timer = window.setTimeout(next, (timing.reading + 1.4) * 1000);
    return () => {
      sequence?.kill();
      window.clearTimeout(timer);
      motion.removeEventListener('change', change);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('abilityvisibility', visibility);
    };
  }, []);
  return (
    <span className="paper-line" data-arrive>
      <button
        type="button"
        className="notebook"
        aria-label={phrases[index] + '. Next page'}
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
    </span>
  );
}
