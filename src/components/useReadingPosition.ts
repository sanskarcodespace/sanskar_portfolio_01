import { useLayoutEffect } from 'react';

// Measure normal flow, ignoring entrance transforms and the sticky clock and project cover.
function documentTop(element: HTMLElement) {
  let top = 0;
  for (
    let node: HTMLElement | null = element;
    node;
    node = node.offsetParent as HTMLElement | null
  ) {
    top += node.offsetTop;
  }
  return top;
}

function measure(landmarks: HTMLElement[]) {
  const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const stops = [0];
  for (const element of landmarks) {
    const top = documentTop(element);
    const position = element.matches('#work, #story, #contact, .study-stack')
      ? top
      : top + (element.offsetHeight - innerHeight) / 2;
    // Two landmarks can share a position when their content fits in one viewport.
    stops.push(Math.min(end, Math.max(stops[stops.length - 1], Math.round(position))));
  }
  stops.push(end);
  return stops;
}

// A position between two landmarks stays between those same landmarks after reflow.
function locate(stops: number[], y: number, project?: string) {
  const last = stops.length - 1;
  if (
    y === stops[last] &&
    (project || document.activeElement?.closest('.footer-columns, .footer-end'))
  )
    return last;
  const next = stops.findIndex((point) => point >= y);
  if (next < 0) return stops.length - 1;
  if (stops[next] === y || next === 0) return next;
  const start = stops[next - 1];
  return next - 1 + (y - start) / (stops[next] - start);
}

export function useReadingPosition(project?: string) {
  useLayoutEffect(() => {
    const landmarks = Array.from(
      document.querySelectorAll<HTMLElement>(
        project
          ? '.study-stack, .study-story, .walkthrough, .study-build, .outcome'
          : '#work, #story, .chapter, .story-note, #contact, .contact-actions',
      ),
    );
    let width = innerWidth;
    let height = innerHeight;
    let stops = measure(landmarks);
    let y = scrollY;
    let position = locate(stops, y, project);

    function remember() {
      // A resize can clamp scrollY and dispatch scroll before the resize notification.
      if (width !== innerWidth || height !== innerHeight || y === scrollY) return;
      y = scrollY;
      position = locate(stops, y, project);
    }

    // Contact and the end of the page can coincide on wide screens. A footer
    // interaction distinguishes the two even when there was no scroll event.
    function readFooter(event: FocusEvent | KeyboardEvent) {
      if (project || scrollY !== stops[stops.length - 1]) return;
      if (event instanceof KeyboardEvent) {
        if (event.key === 'End' && !document.querySelector('dialog[open]'))
          position = stops.length - 1;
      } else if (event.target instanceof Element && event.target.closest('#contact')) {
        position = locate(stops, scrollY);
      }
    }

    function reflow() {
      const resized = width !== innerWidth || height !== innerHeight;
      width = innerWidth;
      height = innerHeight;
      const next = measure(landmarks);
      if (!resized && next.every((point, i) => point === stops[i])) return;
      stops = next;
      if (!resized) {
        // Rebase after a content edit (e.g. opening project notes) without moving the page.
        y = scrollY;
        position = locate(stops, y, project);
        return;
      }
      const index = Math.floor(position);
      const start = stops[index];
      const finish = stops[index + 1] ?? start;
      const target = start + (finish - start) * (position - index);
      if (Math.round(target) !== scrollY) window.scrollTo({ top: target, behavior: 'instant' });
      // Keep the original fractional position across intermediate sizes and rounding.
      y = scrollY;
    }

    const observer = new ResizeObserver(reflow);
    landmarks.forEach((element) => observer.observe(element));
    document.addEventListener('focusin', readFooter);
    document.addEventListener('keydown', readFooter);
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('resize', reflow);
    return () => {
      observer.disconnect();
      document.removeEventListener('focusin', readFooter);
      document.removeEventListener('keydown', readFooter);
      window.removeEventListener('scroll', remember);
      window.removeEventListener('resize', reflow);
    };
  }, [project]);
}
