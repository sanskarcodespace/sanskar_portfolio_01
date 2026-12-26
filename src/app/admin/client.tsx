'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
export async function send(payload: object, path = '') {
  const file = payload instanceof FormData;
  const response = await fetch('/api/admin' + path, {
    method: 'POST',
    headers: { 'X-Portfolio-Admin': '1', ...(!file && { 'Content-Type': 'application/json' }) },
    body: file ? payload : JSON.stringify(payload),
    cache: 'no-store',
  }).catch(() => null);
  if (response?.status === 401 && !path) location.replace('/admin/login');
  if (!response?.ok)
    throw Error(
      (await response?.json().catch(() => null))?.error || 'Could not reach your portfolio admin. Please try again.',
    );
  if (path === '/session') return response.json();
}
export function Brand() {
  return (
    <span className="s-brand">
      <img width="36" height="36" src="/icon.svg" alt="SS" />
      <span className="s-brand-name">Sanskar Sharma <span>— Portfolio Admin</span></span>
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
  wide = false,
  drawer = false,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  drawer?: boolean;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let frame = 0;
    const viewport = window.visualViewport;
    function fit() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = Math.min(viewport?.height ?? innerHeight, innerHeight);
        dialog.style.setProperty('--available', height + 'px');
        dialog.toggleAttribute('data-short', height < 530);
        const focused = document.activeElement;
        if (
          focused instanceof HTMLElement &&
          dialog.contains(focused) &&
          focused.matches('input,textarea,select')
        ) {
          const rect = focused.getBoundingClientRect();
          const box = dialog.getBoundingClientRect();
          const top = box.top + (dialog.querySelector('.s-dialogtop')?.clientHeight ?? 0);
          const bottom = box.bottom - (dialog.querySelector('.s-footer')?.clientHeight ?? 0);
          if (rect.top < top || rect.bottom > bottom)
            focused.scrollIntoView({ block: 'center', behavior: 'instant' });
        }
      });
    }
    fit();
    viewport?.addEventListener('resize', fit);
    window.addEventListener('resize', fit);
    dialog.addEventListener('focusin', fit);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', fit);
      window.removeEventListener('resize', fit);
      dialog.removeEventListener('focusin', fit);
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={drawer ? 's-drawer' : wide ? 's-wide' : ''}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return;
        const controls = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            'button, a[href], input, textarea, select, summary',
          ),
        ).filter((c) => !c.matches(':disabled') && c.getClientRects().length);
        const start = controls.at(0),
          end = controls.at(-1);
        if (!start || !end) {
          e.preventDefault();
          return;
        }
        if (e.shiftKey && document.activeElement === start) {
          e.preventDefault();
          end.focus();
        }
        if (!e.shiftKey && document.activeElement === end) {
          e.preventDefault();
          start.focus();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-labelledby="s-modal-title"
    >
      <div className="s-between s-dialogtop">
        <h2 id="s-modal-title">{title}</h2>
        <button type="button" className="s-icon" aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
export const date = (s: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(s));
export const timestamp = (s: string) =>
  date(s) +
  ' · ' +
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(
    new Date(s),
  ) +
  ' IST';
export const active = (row: { archived_at: string | null }) => !row.archived_at;
