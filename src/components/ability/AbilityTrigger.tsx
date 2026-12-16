'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const Collectible = dynamic(() => import('./Collectible'), {
  ssr: false,
  loading: () => (
    <p className="ability-loading" role="status">
      Loading the card…
    </p>
  ),
});

export function AbilityTrigger() {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const flip = useRef<() => void>(() => {});
  const toWork = useRef(false);
  const initialY = useRef(0);

  function show() {
    initialY.current = window.scrollY;
    toWork.current = false;
    dialog.current?.showModal();
    setOpen(true);
    document.dispatchEvent(new Event('abilityvisibility'));
  }

  function close(projects = false) {
    if (closing) return;
    toWork.current = projects;
    setClosing(true);
  }

  useEffect(() => {
    if (!closing) return;
    const done = window.setTimeout(
      () => {
        dialog.current?.close();
        setOpen(false);
        setClosing(false);
        document.dispatchEvent(new Event('abilityvisibility'));
        if (toWork.current) {
          const work = document.getElementById('work');
          work?.focus({ preventScroll: true });
          work?.scrollIntoView({ block: 'start' });
          window.history.replaceState(null, '', '#work');
        } else {
          trigger.current?.focus({ preventScroll: true });
          window.scrollTo({ top: initialY.current, behavior: 'instant' });
        }
      },
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350,
    );
    return () => window.clearTimeout(done);
  }, [closing]);

  return (
    <>
      <button className="ability" ref={trigger} type="button" aria-haspopup="dialog" onClick={show}>
        My Ability Card
      </button>
      <dialog
        className="ability-room"
        ref={dialog}
        aria-label="Sanskar Sharma’s ability card"
        data-closing={closing}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && e.key.toLowerCase() === 'f') {
            e.preventDefault();
            flip.current();
          }
        }}
      >
        <div className="ability-heading">
          <span>Sanskar Sharma</span>
          <em>Ability card</em>
        </div>
        <button type="button" aria-label="Close" className="ability-close" onClick={() => close()}>
          <span aria-hidden="true">×</span> Close
        </button>
        {open && <Collectible flipAction={flip} projects={() => close(true)} />}
      </dialog>
    </>
  );
}
