import { useEffect, useRef } from 'react';

// The two layers share a responsive source, including on resize. Hover never
// waits for a separate colour download or switches the geometry of the photo.
const portrait = {
  src: '/hero-suit.webp',
  srcSet: '/hero-suit-400.webp 400w, /hero-suit-560.webp 560w, /hero-suit-704.webp 704w, /hero-suit-752.webp 752w, /hero-suit.webp 880w',
  sizes: '(max-width: 760px) min(93.05vw, 23.5rem), (max-width: 1100px) and (orientation: portrait) 52.1vw, (max-width: 1440px) 38vw, min(30vw, 44rem)',
  width: 880,
  height: 1135,
  decoding: 'async',
  draggable: false,
} as const;

// The labelled chip remains the single tab stop and dialog restoration point.
// A second hit area lets a pointer or touch open it directly from the photo.
export function ColourPortrait({ open }: { open: () => void }) {
  const hit = useRef<HTMLButtonElement>(null);
  const layer = useRef<HTMLSpanElement>(null);
  const previewOnly = useRef(false);

  useEffect(() => {
    const button = hit.current!;
    const frame = button.closest('figure')!;
    const photo = button.querySelector('img')!;
    const spot = layer.current!;
    const colour = spot.querySelector('img')!;
    const chip = frame.querySelector<HTMLButtonElement>('.ability')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal };
    let x = 0, y = 0, clientX = 0, clientY = 0;
    let startX = 0, startY = 0, pressedAt = 0;
    let raf = 0, last = 0;
    let active = false, keyboard = false;
    let bounds: DOMRect | undefined;

    function render(now: number) {
      raf = 0;
      if (!active || document.hidden) return;
      if (reduced.matches || keyboard) {
        spot.dataset.lit = 'rest';
        return;
      }
      const rect = (bounds ??= button.getBoundingClientRect());
      const tx = clientX - rect.left - rect.width / 2;
      const ty = clientY - rect.top - rect.height / 2;
      const ease = last ? 1 - Math.exp(-(now - last) / 52) : 1;
      last = now;
      x += (tx - x) * ease;
      y += (ty - y) * ease;

      // Move the feathered window and cancel that movement on its contents.
      // Both images stay registered. No gradient or canvas is redrawn per event.
      const dx = Math.round(x), dy = Math.round(y);
      spot.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
      colour.style.transform = 'translate3d(' + -dx + 'px,' + -dy + 'px,0)';
      if (spot.dataset.lit !== 'true') spot.dataset.lit = 'true';
      if (Math.hypot(tx - x, ty - y) > 0.35) raf = requestAnimationFrame(render);
    }

    function schedule() {
      if (active && !raf && spot.dataset.lit !== 'rest') raf = requestAnimationFrame(render);
    }
    function hide() {
      active = keyboard = false;
      last = 0;
      bounds = undefined;
      cancelAnimationFrame(raf);
      raf = 0;
      delete spot.dataset.lit;
    }
    function point(e: PointerEvent) {
      if (!(e.target instanceof Node) || (!button.contains(e.target) && !chip.contains(e.target))) return;
      if (!e.isPrimary || (e.pointerType === 'touch' && !e.buttons)) return;
      if (e.buttons && Math.hypot(e.clientX - startX, e.clientY - startY) > 9) previewOnly.current = true;
      active = true;
      keyboard = false;
      clientX = e.clientX;
      clientY = e.clientY;
      schedule();
    }

    frame.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      previewOnly.current = false;
      pressedAt = e.timeStamp;
      startX = e.clientX;
      startY = e.clientY;
      point(e);
    }, options);
    button.addEventListener('pointerenter', point, options);
    frame.addEventListener('pointermove', point, options);
    frame.addEventListener('pointerup', e => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      // A tap opens the card. Holding to see the colour or swiping only previews it.
      if (button.contains(e.target as Node) && e.timeStamp - pressedAt >= 500) previewOnly.current = true;
      hide();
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
    reduced.addEventListener('change', schedule, options);
    // Once the whole photo is in colour, stop tracking the moving highlight.
    photo.addEventListener('transitionend', e => {
      if (active && e.propertyName === 'filter') {
        cancelAnimationFrame(raf);
        raf = 0;
        spot.dataset.lit = 'rest';
      }
    }, options);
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
        if (!previewOnly.current || !event.detail) open();
      }}
    >
      <img {...portrait} id="portrait" alt="Sanskar Sharma in a charcoal suit and tie" fetchPriority="high" />
      <span ref={layer} className="colour-spot" aria-hidden="true">
        <img {...portrait} alt="" />
      </span>
    </button>
  );
}
