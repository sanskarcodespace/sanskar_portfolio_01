import { useEffect, useRef } from 'react';

// The labelled chip remains the single tab stop and dialog restoration point.
// A second hit area lets a pointer or touch open it directly from the photo.
export function ColourPortrait({ open }: { open: () => void }) {
  const hit = useRef<HTMLButtonElement>(null);
  const layer = useRef<HTMLSpanElement>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const button = hit.current!;
    const frame = button.closest('figure')!;
    const mono = button.querySelector('img')!;
    const spot = layer.current!;
    const colour = spot.querySelector('img')!;
    const chip = frame.querySelector<HTMLButtonElement>('.ability')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal };
    let x = 0, y = 0, clientX = 0, clientY = 0;
    let startX = 0, startY = 0;
    let raf = 0, last = 0, rest = 0;
    let active = false, keyboard = false;
    let bounds: DOMRect | undefined;

    // Fetch one matching colour variant only after the priority portrait loads.
    function matchSource() {
      if (!mono.naturalWidth || !mono.currentSrc) return;
      const url = mono.currentSrc.replace(/\/sanskar(?=[-.])/, '/sanskar-colour');
      if (url !== colour.src) colour.src = url;
    }

    function render(now: number) {
      raf = 0;
      if (!active || document.hidden) return;
      const rect = (bounds ??= button.getBoundingClientRect());
      const fixed = reduced.matches || keyboard;
      const tx = fixed ? 0 : clientX - rect.left - rect.width / 2;
      const ty = fixed ? -rect.height * 0.29 : clientY - rect.top - rect.height / 2;
      const ease = last && !fixed ? 1 - Math.exp(-(now - last) / 52) : 1;
      last = now;
      x += (tx - x) * ease;
      y += (ty - y) * ease;

      // Move the feathered window and cancel that movement on its contents.
      // Both images stay registered. No gradient or canvas is redrawn per event.
      const dx = Math.round(x), dy = Math.round(y);
      spot.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
      colour.style.transform = 'translate3d(' + -dx + 'px,' + -dy + 'px,0)';
      if (colour.naturalWidth && spot.dataset.lit !== 'true') spot.dataset.lit = 'true';
      if (Math.hypot(tx - x, ty - y) > 0.35) raf = requestAnimationFrame(render);
    }

    function schedule() {
      if (active && !raf) raf = requestAnimationFrame(render);
    }
    function hide() {
      active = keyboard = false;
      last = 0;
      bounds = undefined;
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(rest);
      delete spot.dataset.lit;
    }
    function point(e: PointerEvent) {
      if (!(e.target instanceof Node) || (!button.contains(e.target) && !chip.contains(e.target))) return;
      if (!e.isPrimary || (e.pointerType === 'touch' && !e.buttons)) return;
      if (e.buttons && Math.hypot(e.clientX - startX, e.clientY - startY) > 9) dragged.current = true;
      active = true;
      keyboard = false;
      clientX = e.clientX;
      clientY = e.clientY;
      schedule();
      clearTimeout(rest);
      if (!reduced.matches && e.pointerType === 'mouse') {
        rest = window.setTimeout(() => {
          if (active && !keyboard) spot.dataset.lit = 'rest';
        }, 280);
      }
    }

    frame.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      dragged.current = false;
      startX = e.clientX;
      startY = e.clientY;
      point(e);
    }, options);
    button.addEventListener('pointerenter', point, options);
    frame.addEventListener('pointermove', point, options);
    frame.addEventListener('pointerup', e => {
      if (e.pointerType === 'touch') hide();
    }, options);
    frame.addEventListener('pointerleave', hide, options);
    frame.addEventListener('pointercancel', hide, options);
    chip.addEventListener('focus', () => {
      if (chip.matches(':focus-visible') && !frame.querySelector('dialog[open]')) {
        active = keyboard = true;
        schedule();
      }
    }, options);
    chip.addEventListener('blur', hide, options);
    frame.addEventListener('click', hide, options);
    frame.addEventListener('animationend', e => {
      if (e.target === frame) {
        bounds = undefined;
        schedule();
      }
    }, options);
    window.addEventListener('blur', hide, options);
    window.addEventListener('scroll', hide, { ...options, passive: true });
    window.addEventListener('resize', hide, options);
    document.addEventListener('visibilitychange', hide, options);
    reduced.addEventListener('change', hide, options);
    mono.addEventListener('load', matchSource, options);
    colour.addEventListener('load', schedule, options);
    matchSource();
    return () => {
      events.abort();
      hide();
    };
  }, []);

  return (
    <button
      type="button"
      className="portrait-open"
      ref={hit}
      aria-haspopup="dialog"
      aria-label="Open Sanskar Sharma’s card"
      tabIndex={-1}
      onClick={(event) => {
        if (!dragged.current || !event.detail) open();
      }}
    >
      <img
        id="portrait"
        src="/sanskar.webp"
        width={798}
        height={1029}
        alt="Sanskar Sharma"
        srcSet="/sanskar-400.webp 400w, /sanskar-560.webp 560w, /sanskar-704.webp 704w, /sanskar-752.webp 752w, /sanskar.webp 798w"
        sizes="(max-width: 760px) min(93.05vw, 23.5rem), (max-width: 1100px) and (orientation: portrait) 52.1vw, (max-width: 1440px) 38vw, min(30vw, 44rem)"
        fetchPriority="high"
        decoding="async"
        draggable={false}
      />
      <span ref={layer} className="colour-spot" aria-hidden="true">
        <img width={798} height={1029} alt="" decoding="async" fetchPriority="low" draggable={false} />
      </span>
    </button>
  );
}
