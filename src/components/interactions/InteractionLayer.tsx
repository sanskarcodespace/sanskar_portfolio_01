'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useSite } from '@/lib/cms/context';
import { motionOff, journey } from '../gallery/journey';

const objects = [
  ['.door-link,.gh-file h3 a', 'Explore'],
  ['.handle', 'Drag'],
  ['.screen-button,.document-entry', 'View'],
  ['.portrait-open,.issue-button', 'Open'],
  ['.tech-face:not(.tech-back)', 'Flip'],
] as const;
const hover = objects.map(([selector]) => selector).join(',');
const buttons = '.actions .pill,.contact-actions .pill,.folio-actions .pill,.nav-layout .command-trigger';
function pointerEffects(label: HTMLSpanElement, cursor: boolean, magnetic: boolean) {
  const fine = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let target: HTMLElement | null = null,
    magnet: HTMLElement | null = null,
    box: DOMRect | undefined;
  let frame = 0,
    x = 0,
    y = 0;
  function release() {
    magnet?.style.removeProperty('--move-x');
    magnet?.style.removeProperty('--move-y');
    magnet = null;
    box = undefined;
  }
  function reset() {
    if (!target && !magnet && !frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    release();
    target = null;
    label.removeAttribute('data-show');
  }
  function draw() {
    frame = 0;
    if (target) {
      label.style.transform =
        'translate3d(' +
        Math.min(innerWidth - 88, x + 16) +
        'px,' +
        (y + 58 > innerHeight ? y - 45 : y + 17) +
        'px,0)';
      label.dataset.show = '';
    }
    if (magnet && box) {
      magnet.style.setProperty('--move-x', ((x - box.left) / box.width - 0.5) * 7 + 'px');
      magnet.style.setProperty('--move-y', ((y - box.top) / box.height - 0.5) * 5 + 'px');
    }
  }
  function follow(e: PointerEvent) {
    if (
      e.pointerType !== 'mouse' ||
      e.buttons ||
      !(e.target instanceof Element) ||
      e.target.closest('dialog,input,textarea,select,[contenteditable=true]')
    ) {
      reset();
      return;
    }
    const obj = cursor ? e.target.closest<HTMLElement>(hover) : null;
    const btn = magnetic ? e.target.closest<HTMLElement>(buttons) : null;
    if (!obj && !btn) {
      if (target || magnet) reset();
      return;
    }
    if (target !== obj) {
      target = obj;
      if (obj) label.textContent = objects.find(([selector]) => obj.matches(selector))?.[1] || '';
      else label.removeAttribute('data-show');
    }
    if (btn !== magnet) {
      release();
      magnet = btn;
      box = btn?.getBoundingClientRect();
    }
    x = e.clientX;
    y = e.clientY;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const events = ['scroll', 'resize', 'pointerdown', 'keydown', 'blur', 'pagehide'];
  function configure() {
    reset();
    window.removeEventListener('pointermove', follow);
    if (fine.matches && navigator.maxTouchPoints === 0)
      window.addEventListener('pointermove', follow, { passive: true });
  }
  configure();
  fine.addEventListener('change', configure);
  document.documentElement.addEventListener('pointerleave', reset);
  for (const event of events) window.addEventListener(event, reset, { passive: true });
  return () => {
    reset();
    fine.removeEventListener('change', configure);
    window.removeEventListener('pointermove', follow);
    document.documentElement.removeEventListener('pointerleave', reset);
    for (const event of events) window.removeEventListener(event, reset);
  };
}

export function InteractionLayer() {
  const path = usePathname(),
    previous = useRef(path),
    cue = useRef<HTMLSpanElement>(null);
  const theme = useSite().theme[0];
  const enabled = !path.startsWith('/admin');
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = path;
    if (
      !enabled ||
      from === path ||
      theme.transitions === 'Off' ||
      motionOff() ||
      journey.destination ||
      journey.returnSlug
    )
      return;
    const main = document.querySelector('main');
    if (!main || main.querySelector('.study-stack')) return;
    const slide = theme.transitions === 'Soft slide' && theme.motion === 'Original';
    const entrance = main.animate(
      [
        { opacity: 0.52, translate: slide ? '0 9px' : 'none' },
        { opacity: 1, translate: 'none' },
      ],
      { duration: slide ? 340 : 200, easing: 'cubic-bezier(.2,.7,.2,1)' },
    );
    return () => entrance.cancel();
  }, [path, theme, enabled]);
  useEffect(() => {
    if (!enabled || !cue.current || theme.motion === 'Reduced') return;
    const cursor = theme.cursor === '1',
      magnetic = theme.magnetic === '1' && theme.motion === 'Original';
    if (cursor || magnetic) return pointerEffects(cue.current, cursor, magnetic);
  }, [theme, path, enabled]);
  useEffect(() => {
    if (!enabled || theme.motion === 'Reduced') return;
    function reveal(event: Event) {
      const image = event.target;
      if (
        !(image instanceof HTMLImageElement) ||
        image.loading !== 'lazy' ||
        motionOff() ||
        document.hidden ||
        !image.closest('.gh-file,.folio-chapters,.cms-grid,.document-entry')
      )
        return;
      const box = image.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight)
        image.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 270, easing: 'ease-out' });
    }
    document.addEventListener('load', reveal, true);
    return () => document.removeEventListener('load', reveal, true);
  }, [enabled, theme]);
  return enabled ? <span className="pointer-cue" aria-hidden ref={cue} /> : null;
}
