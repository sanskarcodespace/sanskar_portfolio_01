'use client';

import { track } from '@/lib/analytics/events';
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { focusNavigation, showAnchoredDialog } from '../useReadingPosition';
// Keep the small sheet stylesheet with the shell. A late stylesheet can
// block the browser from focusing the dialog before a quick Escape.
import './enquiry.css';

function loadEnquiry() {
  // If a speculative fetch fails, retry on the actual click.
  void import('./Enquiry').catch(() => {});
}

// Lock scroll and handle Escape and history synchronously, even if the form
// chunk is still in flight. A cancelled import must never reopen a dialog.
function EnquiryDialog({ project, dismiss }: { project: boolean; dismiss: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [closing, setClosing] = useState(false);
  const [Form, setForm] = useState<typeof import('./Enquiry').Enquiry | null>(null);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const dialog = modal.current!;
    const viewport = window.visualViewport;
    if (!dialog.open) opener.current = document.activeElement as HTMLElement | null;
    function fit() {
      if (!viewport) return;
      dialog.dataset.compact = String(viewport.height < 560);
      dialog.style.setProperty('--visible-height', viewport.height + 'px');
      dialog.style.setProperty('--visible-top', viewport.offsetTop + 'px');
      const control = document.activeElement;
      if (
        control instanceof HTMLElement &&
        dialog.contains(control) &&
        control.matches('input,textarea')
      ) {
        control.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    }
    function leave() {
      // Leave scroll and focus restoration to the destination on history navigation.
      opener.current = null;
      dialog.close();
    }
    // The assistant launcher is fixed to the viewport. Preserve the reading
    // position of the page under it when the device rotates during an enquiry.
    showAnchoredDialog(dialog, opener.current?.closest('.ask-dock') ? null : opener.current);
    fit();
    let current = true;
    void import('./Enquiry').then(
      (module) => {
        if (current && dialog.open) setForm(() => module.Enquiry);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    window.addEventListener('popstate', leave);
    return () => {
      current = false;
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      window.removeEventListener('popstate', leave);
    };
  }, []);

  function close() {
    if (closing) return;
    setClosing(true);
    const dialog = modal.current!;
    function finish() {
      if (!dialog.open) return;
      dialog.close();
      const previous = opener.current;
      if (!previous?.isConnected) return;
      if (previous.matches('.menu-trigger') && !previous.getClientRects().length) focusNavigation();
      else previous.focus({ preventScroll: true });
    }
    if (!Form || matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else {
      // React applies the exit class on commit. Wait for its animations,
      // including an interrupted entrance, instead of cutting off the tail.
      requestAnimationFrame(() => {
        const sheet = dialog.querySelector('form');
        const exits = [...dialog.getAnimations(), ...(sheet?.getAnimations() ?? [])];
        void Promise.allSettled(exits.map((animation) => animation.finished)).then(finish);
      });
    }
  }

  return (
    <dialog
      ref={modal}
      className="enquiry"
      data-closing={closing}
      aria-label={Form ? undefined : 'Hire Me'}
      aria-labelledby={Form ? 'enquiry-question' : undefined}
      aria-busy={!Form && !failed}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={dismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {Form ? (
        <Form project={project} closing={closing} close={close} />
      ) : failed ? (
        <button type="button" className="pill primary" onClick={close}>
          Couldn’t load the form. Close
        </button>
      ) : (
        <span className="sr-only" role="status">Loading enquiry…</span>
      )}
    </dialog>
  );
}

const Open = createContext<(project: boolean) => void>(() => {});

export function useHire() {
  return useContext(Open);
}

export function EnquiryProvider({ children }: { children: ReactNode }) {
  const [entry, setEntry] = useState<'all' | 'project' | null>(null);
  return (
    <Open.Provider value={(project) => {
      track({ kind: 'hire' });
      setEntry(project ? 'project' : 'all');
    }}>
      {children}
      {entry && <EnquiryDialog project={entry === 'project'} dismiss={() => setEntry(null)} />}
    </Open.Provider>
  );
}

export function HireButton({
  children,
  className,
  project = false,
  beforeOpen,
}: {
  children: ReactNode;
  className: string;
  project?: boolean;
  beforeOpen?: () => void;
}) {
  const open = useContext(Open);
  return (
    <button
      className={className}
      type="button"
      aria-haspopup="dialog"
      onPointerEnter={loadEnquiry}
      onPointerDown={loadEnquiry}
      onFocus={loadEnquiry}
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        beforeOpen?.();
        open(project);
      }}
    >
      {children}
    </button>
  );
}
