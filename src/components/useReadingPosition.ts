import { useLayoutEffect } from 'react';

// A modal's opener can move independently of its section, e.g. when the
// portrait moves from below the notebook to beside it. Keep its position
// within the space below the fixed header for the lifetime of the dialog.
type DialogAnchor = { opener: HTMLElement; fraction: number };
const anchors = new WeakMap<HTMLDialogElement, DialogAnchor>();

function availableSpace(rect: DOMRect) {
  const top = document.querySelector('.masthead')?.getBoundingClientRect().bottom ?? 0;
  return { top, travel: innerHeight - top - rect.height };
}

export function showAnchoredDialog(dialog: HTMLDialogElement, opener: Element | null) {
  if (dialog.open) return;
  if (opener instanceof HTMLElement && !opener.closest('.masthead')) {
    const rect = opener.getBoundingClientRect();
    const { top, travel } = availableSpace(rect);
    // A preview changes aspect and tilt across layouts. Keep its centre
    // accessible even when the image is taller than the available space.
    const fraction =
      travel > 0 && !opener.matches('.screen-button')
        ? Math.max(0, Math.min(1, (rect.top - top) / travel))
        : 0.5;
    anchors.set(dialog, { opener, fraction });
  }
  dialog.showModal();
}

function dialogPosition(anchor: DialogAnchor, sectionPosition: number) {
  const { opener, fraction } = anchor;
  if (!opener.isConnected) return sectionPosition;
  const rect = opener.getBoundingClientRect();
  const { top, travel } = availableSpace(rect);
  let origin = scrollY + rect.top;
  // A pinned project cover follows the window. Use its normal-flow origin
  // so returning to a preview cannot leave it behind the second sheet.
  const cover = opener.closest('.study-lead');
  if (cover?.parentElement) {
    origin += cover.parentElement.getBoundingClientRect().top - cover.getBoundingClientRect().top;
  }
  // Keep Contact's introduction or footer position if the action already fits.
  const offset = origin - sectionPosition - top;
  if (opener.closest('#contact') && offset >= 0 && offset <= travel) return sectionPosition;
  const target = origin - top - travel * (travel > 0 ? fraction : 0.5);
  // Keep the whole portrait in view when it fits. On shorter screens the
  // button itself takes priority over the edges of the image.
  const portrait = opener.closest('.portrait')?.getBoundingClientRect();
  if (!portrait || portrait.height > innerHeight - top) return target;
  const min = scrollY + portrait.bottom - innerHeight;
  const max = scrollY + portrait.top - top;
  return Math.max(min, Math.min(target, max));
}

// Focusing a gallery preview straightens and lifts it. Check the final
// bounds only if the visitor hasn't moved on during that transition.
async function settlePreview(opener: HTMLElement) {
  const start = scrollY;
  const width = innerWidth;
  const height = innerHeight;
  await Promise.allSettled(opener.getAnimations().map((animation) => animation.finished));
  if (
    document.activeElement !== opener ||
    scrollY !== start ||
    width !== innerWidth ||
    height !== innerHeight
  )
    return;
  const rect = opener.getBoundingClientRect();
  const { top, travel } = availableSpace(rect);
  if (travel >= 0 && (rect.top < top || rect.bottom > innerHeight)) {
    window.scrollBy({ top: rect.top - top - travel / 2, behavior: 'instant' });
  }
}

export function focusNavigation() {
  const link =
    document.querySelector<HTMLElement>('.wide-nav [aria-current]') ??
    document.querySelector<HTMLElement>('.wide-nav a');
  link?.focus({ preventScroll: true });
}

// Measure normal flow, ignoring entrance transforms and the sticky clock and project cover.
function documentTop(element: HTMLElement) {
  let top = 0;
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

function measure(landmarks: HTMLElement[]) {
  const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const stops = [0];
  for (const element of landmarks) {
    const top = documentTop(element);
    const position = element.matches('#work, #story, #articles, #contact, .study-stack')
      ? top
      : top + (element.offsetHeight - innerHeight) / 2;
    // Two landmarks can share a position when their content fits in one viewport.
    stops.push(Math.min(end, Math.max(stops[stops.length - 1], Math.round(position))));
  }
  stops.push(end);
  return stops;
}

// Layout stops use integer CSS pixels. Chrome can report a fractional scrollY
// beyond scrollHeight - innerHeight, even without overscroll. Clamp before
// looking up the first matching landmark so a shared end still means Contact.
function readY(stops: number[]) {
  return Math.max(0, Math.min(Math.round(window.scrollY), stops[stops.length - 1]));
}

// A position between two landmarks stays between those same landmarks after reflow.
function locate(stops: number[], y: number, project?: string) {
  const last = stops.length - 1;
  if (y === stops[last] && (project || document.activeElement?.closest('.footer-columns, .footer-end')))
    return last;
  const next = stops.findIndex((point) => point >= y);
  if (stops[next] === y || next === 0) return next;
  const start = stops[next - 1];
  return next - 1 + (y - start) / (stops[next] - start);
}

export function useReadingPosition(project?: string) {
  useLayoutEffect(() => {
    const landmarks = Array.from(
      document.querySelectorAll<HTMLElement>(
        project === 'github'
          ? '.gh-ledger,.gh-history,.gh-sources,#repositories,#contact,.contact-actions'
          : project === 'about' || project === 'certificates'
            ? '.folio-index,.folio-chapters article,#skills,.gh-compact,#achievements,.folio-next,.archive-grid,#contact,.contact-actions'
            : project === 'articles'
              ? '.journal-feature, .journal-tools, .journal-rack, #contact, .contact-actions'
              : project
                ? '.study-stack, .study-story, .walkthrough, .study-build, .outcome'
                : '#work, #story, .chapter, .story-note, #articles, .journal-rack, #contact, .contact-actions',
      ),
    );
    let width = innerWidth;
    let height = innerHeight;
    let stops = measure(landmarks);
    let y = readY(stops);
    let position = locate(stops, y, project);
    let resizingDialog: HTMLDialogElement | null = null;
    const header = document.querySelector('.masthead');

    function remember() {
      // A resize can clamp scrollY and dispatch scroll before the resize notification.
      if (width !== innerWidth || height !== innerHeight) return;
      const current = readY(stops);
      if (current === y) return;
      y = current;
      position = locate(stops, y, project);
    }

    // Contact and the end of the page can coincide on wide screens. A footer
    // interaction distinguishes the two even when there was no scroll event.
    function readFooter(event: FocusEvent | KeyboardEvent | WheelEvent) {
      const last = stops.length - 1;
      if (project || stops[last] !== stops[last - 1] || readY(stops) !== stops[last]) return;
      if (event instanceof FocusEvent) {
        if (event.target instanceof Element && event.target.closest('#contact'))
          position = locate(stops, stops[last]);
        return;
      }
      const toEnd =
        event instanceof KeyboardEvent ? event.key === 'End' : event.deltaY > 0 && !event.ctrlKey;
      if (toEnd && !document.querySelector('dialog[open]')) position = last;
    }

    function finishDialog(event: Event) {
      if (!resizingDialog || event.target !== resizingDialog || resizingDialog.open) return;
      if (header) observer.unobserve(header);
      const opener = anchors.get(resizingDialog)?.opener;
      if (opener?.matches('.screen-button')) void settlePreview(opener);
      resizingDialog = null;
      // Start subsequent resizes from the returned control.
      y = readY(stops);
      position = locate(stops, y, project);
    }

    function reflow() {
      const resized = width !== innerWidth || height !== innerHeight;
      width = innerWidth;
      height = innerHeight;
      if (resized && !resizingDialog) {
        const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
        if (dialog && anchors.has(dialog)) {
          resizingDialog = dialog;
          // The header padding can still be transitioning after orientation changes.
          if (header) observer.observe(header);
        }
      }
      const anchor = resizingDialog?.open && anchors.get(resizingDialog);
      const next = measure(landmarks);
      if (!resized && !anchor && next.every((point, i) => point === stops[i])) return;
      stops = next;
      if (!resized && !anchor) {
        // Rebase after a content edit (e.g. opening project notes) without moving the page.
        y = readY(stops);
        position = locate(stops, y, project);
        return;
      }
      const index = Math.floor(position);
      const start = stops[index];
      const finish = stops[index + 1] ?? start;
      const section = start + (finish - start) * (position - index);
      const target = anchor ? dialogPosition(anchor, section) : section;
      if (Math.round(target) !== scrollY) window.scrollTo({ top: target, behavior: 'instant' });
      // Keep the original fractional position across intermediate sizes and rounding.
      y = readY(stops);
    }

    const observer = new ResizeObserver(reflow);
    landmarks.forEach((element) => observer.observe(element));
    document.addEventListener('close', finishDialog, true);
    document.addEventListener('focusin', readFooter);
    document.addEventListener('keydown', readFooter);
    document.addEventListener('wheel', readFooter, { passive: true });
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('resize', reflow);
    return () => {
      observer.disconnect();
      document.removeEventListener('close', finishDialog, true);
      document.removeEventListener('focusin', readFooter);
      document.removeEventListener('keydown', readFooter);
      document.removeEventListener('wheel', readFooter);
      window.removeEventListener('scroll', remember);
      window.removeEventListener('resize', reflow);
    };
  }, [project]);
}
