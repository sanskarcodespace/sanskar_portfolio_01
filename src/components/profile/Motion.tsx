'use client';
import { useEffect, type PointerEvent } from 'react';

export function reduced() {
  return (
    document.documentElement.dataset.motion === 'Reduced' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
export function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse' || reduced()) return;
  const el = e.currentTarget,
    r = el.getBoundingClientRect();
  el.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 12 + 'deg');
  el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 14 + 'deg');
}
export function level(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.removeProperty('--rx');
  e.currentTarget.style.removeProperty('--ry');
}
export function Reveal() {
  useEffect(() => {
    if (reduced()) return;
    const nodes = document.querySelectorAll<HTMLElement>('.profile-page [data-appear]');
    const enter = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            const node = e.target as HTMLElement;
            node.animate(
              [
                { opacity: 0.12, transform: 'translateY(26px)' },
                { opacity: 1, transform: 'none' },
              ],
              { duration: 730, easing: 'cubic-bezier(.22,.76,.2,1)' },
            );
            enter.unobserve(node);
          }
      },
      { rootMargin: '0px 0px -4% 0px' },
    );
    nodes.forEach((n) => enter.observe(n));
    const desk = document.querySelector<HTMLElement>('.portrait-desk');
    let frame = 0;
    function scroll() {
      if (!desk || frame || reduced()) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const b = desk.getBoundingClientRect();
        if (b.bottom > 0 && b.top < innerHeight)
          desk.style.setProperty(
            '--lift',
            Math.round(Math.max(-50, Math.min(50, (innerHeight / 2 - b.top - b.height / 2) * 0.09))) +
              'px',
          );
      });
    }
    if (desk) {
      scroll();
      window.addEventListener('scroll', scroll, { passive: true });
    }
    return () => {
      enter.disconnect();
      window.removeEventListener('scroll', scroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
export function Ask() {
  return (
    <button
      className="folio-link"
      data-profile-ask
      onClick={() => document.querySelector<HTMLButtonElement>('.ask-launch')?.click()}
    >
      Ask Sanskar ↗
    </button>
  );
}
