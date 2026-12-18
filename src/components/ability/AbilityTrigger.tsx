'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { showAnchoredDialog } from '../useReadingPosition';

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

  function show() {
    toWork.current = false;
    showAnchoredDialog(dialog.current!, trigger.current);
    setOpen(true);
  }

  function close(projects = false) {
    if (closing) return;
    toWork.current = projects;
    // A quick dismissal can interrupt both the fade and the deal. Start
    // the exit at the current pose, including the perspective transform.
    const room = dialog.current!;
    const card = room.querySelector<HTMLElement>('.card-arrival');
    const opacity = getComputedStyle(room).opacity;
    const pose = card && getComputedStyle(card).transform;
    room.style.setProperty('--exit-opacity', opacity);
    if (pose) card.style.setProperty('--exit-pose', pose);
    setClosing(true);
  }

  useEffect(() => {
    if (!closing) return;
    const room = dialog.current!;
    let cancelled = false;
    // Only wait for the room fade, never for the infinite dust animations.
    const fade = room
      .getAnimations()
      .find(
        (animation) => 'animationName' in animation && animation.animationName === 'room-close',
      );
    function finish() {
      if (cancelled) return;
      room.close();
      room.style.removeProperty('--exit-opacity');
      setOpen(false);
      setClosing(false);
      if (toWork.current) {
        const work = document.getElementById('work');
        work?.focus({ preventScroll: true });
        work?.scrollIntoView({ block: 'start' });
        window.history.replaceState(null, '', '#work');
      } else {
        trigger.current?.focus({ preventScroll: true });
      }
    }
    if (fade) void fade.finished.then(finish, finish);
    else finish();
    return () => {
      cancelled = true;
    };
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
