'use client';

import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { timing } from '@/lib/profile';

type Drag = { id: number; x: number; y: number; startX: number; startY: number; moved: boolean };
const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function ThemeCord() {
  const [dark, setDark] = useState(false);
  const mount = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const ignoreClick = useRef(false);
  const frame = useRef(0);
  const offset = useRef({ x: 0, y: 0 });
  const hit = useRef<HTMLButtonElement>(null);
  const rope = useRef<SVGPathElement>(null);
  const height = useRef(300);

  const draw = (x: number, y: number) => {
    offset.current = { x, y };
    if (!hit.current || !rope.current) return;
    const h = height.current;
    hit.current!.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    rope.current!.setAttribute(
      'd',
      'M32 -5 Q' + (32 + x * 0.18) + ' ' + h * 0.55 + ' ' + (32 + x) + ' ' + (h + y - 21),
    );
  };
  useLayoutEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');
    const update = () => {
      if (!mount.current) return;
      height.current = mount.current!.getBoundingClientRect().height;
      draw(offset.current.x, offset.current.y);
    };
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const reset = () => {
      cancelAnimationFrame(frame.current);
      drag.current = null;
      draw(0, 0);
    };
    document.addEventListener('visibilitychange', reset);
    motion.addEventListener('change', reset);
    const watcher = new ResizeObserver(update);
    watcher.observe(mount.current!);
    update();
    return () => {
      watcher.disconnect();
      document.removeEventListener('visibilitychange', reset);
      motion.removeEventListener('change', reset);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  function toggle() {
    const newDark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = newDark ? 'dark' : 'light';
    setDark(newDark);
    try {
      localStorage.setItem('sanskar-theme', newDark ? 'dark' : 'light');
    } catch {}
  }
  function recoil() {
    cancelAnimationFrame(frame.current);
    if (
      document.documentElement.dataset.motion === 'Reduced' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      draw(0, 0);
      return;
    }
    let { x, y } = offset.current;
    let vx = 0,
      vy = 0,
      last = performance.now();
    const integrate = (now: number) => {
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
      last = now;
      const { stiffness, damping } = timing.spring;
      vx -= dt * (x * 64 + vx * 6);
      vy -= dt * (y * stiffness + vy * damping);
      x += vx * dt;
      y += vy * dt;
      if (Math.abs(x) + Math.abs(y) + Math.abs(vx) + Math.abs(vy) < 0.22) {
        draw(0, 0);
        return;
      }
      draw(x, y);
      frame.current = requestAnimationFrame(integrate);
    };
    frame.current = requestAnimationFrame(integrate);
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || !e.isPrimary) return;
    cancelAnimationFrame(frame.current);
    ignoreClick.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: offset.current.x,
      startY: offset.current.y,
      moved: false,
    };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    d.moved ||= Math.hypot(dx, dy) > 5;
    draw(limit(d.startX + dx * 0.7, -58, 40), limit(d.startY + dy, -6, 105));
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    ignoreClick.current = d.moved;
    if (e.type === 'pointerup' && d.moved && e.clientY - d.y >= 17) toggle();
    recoil();
  }
  return (
    <div className="pull" ref={mount} data-arrive>
      <svg className="rope" aria-hidden="true" width="64" height="100%" overflow="visible">
        <defs>
          <pattern id="fibre" width="5" height="4" patternUnits="userSpaceOnUse">
            <rect width="5" height="4" fill="#c3b79c" />
            <path d="M0 4 5 0M0 0 5-4" stroke="#857862" strokeWidth="1.1" />
            <path d="M0 5 5 1M0 1 5-3" stroke="#eee7d2" strokeWidth="1.15" />
          </pattern>
          <path id="string" ref={rope} d="M32 -5V280" fill="none" />
        </defs>
        <use href="#string" stroke="#897e68" strokeWidth="5.3" />
        <use href="#string" stroke="url(#fibre)" strokeWidth="4" />
        <use
          href="#string"
          transform="translate(-1 0)"
          stroke="white"
          strokeOpacity=".46"
          strokeWidth="1"
        />
      </svg>
      <button
        ref={hit}
        className="handle"
        type="button"
        role="switch"
        aria-label="Dark mode"
        title="Pull or tap to change theme"
        aria-checked={dark}
        onPointerDown={start}
        onPointerMove={move}
        onPointerCancel={release}
        onPointerUp={release}
        onLostPointerCapture={release}
        onClick={(e) => {
          if (ignoreClick.current && e.detail !== 0) {
            ignoreClick.current = false;
            return;
          }
          cancelAnimationFrame(frame.current);
          toggle();
          draw(2, document.documentElement.dataset.motion === 'Gentle' ? 10 : 24);
          recoil();
        }}
      >
        <svg width="28" height="50" viewBox="0 0 28 50" aria-hidden="true">
          <path
            fill="#311c10"
            d="M10 9H18C19 16 26.5 20 26.5 32C26.5 53 1.5 53 1.5 32C1.5 20 9 16 10 9Z"
          />
          <path fill="#583722" d="M10 9H17Q18 14 22 21C32 50 2 53 2 32C2 22 10 13 10 9Z" />
          <path fill="#785438" d="M10 10H15C16 19 21 21 21 33C21 47 5 48 4 32Q4 24 10 10Z" />
          <path fill="#946c47" d="M11 10H14C11 25 20 43 11 42Q5 38 6 29L11 10Z" />
          <path fill="#c19a70" d="M11 13Q10 24 12 40C5 34 8 23 11 13Z" />
          <path fill="#ecd1a4" d="M9 22Q8 32 10 35Q6.5 31 9 22Z" />
          <path
            d="M13 11Q11 28 15 44M17 14C17 22 26 31 19 42M5 26Q2 34 8 41"
            fill="none"
            stroke="#35200c"
            opacity=".52"
            strokeWidth=".7"
          />
          <rect x="9.5" y="1" width="9" height="10.6" rx="2" fill="#795623" />
          <path d="M11 2V11M14 2V11" stroke="#c8a658" strokeWidth="1.6" />
          <path d="M10 2H18M10 5H18M10 9H18" stroke="#dcc488" strokeWidth=".85" />
        </svg>
      </button>
    </div>
  );
}
