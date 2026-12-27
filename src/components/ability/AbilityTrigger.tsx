'use client';
import { useCommandTarget, focusResult } from '../interactions/useCommandTarget';

import { useProfile } from '@/lib/cms/context';
import { track } from '@/lib/analytics/events';
import { useLayoutEffect, useRef, useState } from 'react';
import { ColourPortrait } from './ColourPortrait';
import { showAnchoredDialog } from '../useReadingPosition';

function prepareCard() {
  void import('./Collectible').catch(() => {});
}

export function AbilityTrigger() {
  const profile = useProfile();
  const [Collectible, setCard] = useState<typeof import('./Collectible').default | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const flip = useRef<(() => void) | null>(null);
  const toWork = useRef(false);

  useCommandTarget('ability-card', (suffix) => {
    if (suffix || !trigger.current) return;
    history.replaceState(history.state, '', '#home');
    focusResult(trigger.current);
    show();
  });
  function show() {
    if (dialog.current?.open) return;
    toWork.current = false;
    const room = dialog.current!;
    const portrait = trigger.current!.closest('.portrait')!.getBoundingClientRect();
    // Deal from the visible photograph, keeping the chip as the restoration anchor.
    room.style.setProperty('--deal-x', portrait.left + portrait.width / 2 - innerWidth / 2 + 'px');
    room.style.setProperty('--deal-y', portrait.top + portrait.height / 2 - innerHeight / 2 + 'px');
    trigger.current?.focus({ preventScroll: true });
    showAnchoredDialog(room, trigger.current);
    track({ kind: 'ability' });
    setOpen(true);
    setFailed(false);
    if (!Collectible) {
      void import('./Collectible').then(
        (module) => setCard(() => module.default),
        () => setFailed(true),
      );
    }
  }

  function close(projects = false) {
    if (closing || !dialog.current?.open) return;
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

  useLayoutEffect(() => {
    if (!closing) return;
    const room = dialog.current!;
    let cancelled = false;
    // Only wait for the room fade, never for the infinite dust animations.
    const fade = room
      .getAnimations()
      .find((animation) => 'animationName' in animation && animation.animationName === 'room-close');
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
      <ColourPortrait open={show} />
      <button
        className="ability"
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        onPointerEnter={prepareCard}
        onPointerDown={prepareCard}
        onFocus={prepareCard}
        onClick={show}
      >
        My Ability Card
      </button>
      <dialog
        className="ability-room"
        ref={dialog}
        aria-label={profile.name + '’s ability card'}
        data-closing={closing}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && e.key.toLowerCase() === 'f') {
            e.preventDefault();
            if (!closing) flip.current?.();
          }
        }}
      >
        <div className="ability-heading">
          <span>{profile.name}</span>
          <em>Ability card</em>
        </div>
        <button type="button" aria-label="Close" className="ability-close" onClick={() => close()}>
          <span aria-hidden="true">×</span> Close
        </button>
        {open &&
          (Collectible ? (
            <Collectible flipAction={flip} projects={() => close(true)} />
          ) : (
            <p className="ability-loading" role="status">
              {failed ? 'Couldn’t load the card. Close and try again.' : 'Loading the card…'}
            </p>
          ))}
      </dialog>
    </>
  );
}
