import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

const clamp = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));
const radians = Math.PI / 180;
const translate = (x: number, y: number) => 'translate3d(' + x.toFixed(3) + '%,' + y.toFixed(3) + '%,0)';
type Gesture = {
  id: number;
  x: number;
  y: number;
  origin: number;
  width: number;
  lastX: number;
  time: number;
  speed: number;
  moved: boolean;
};

// Keep per-frame motion outside React. Only a change of face needs a render.
export function useRotation(flipAction: RefObject<(() => void) | null>) {
  const pause = useRef<((value: boolean) => void) | null>(null);
  const pivot = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);

  useLayoutEffect(() => {
    const el = pivot.current!;
    // The fixed hit area stays interactive even when the plane is edge-on.
    const area = el.closest<HTMLElement>('.ability-space')!;
    const room = el.closest('dialog')!;
    // Write compositor properties to the lit surfaces only. The gold, grain
    // and portrait stay static while the light moves over them.
    const sheen = Array.from(el.querySelectorAll<HTMLElement>('.card-sheen'));
    const edge = el.querySelector<HTMLElement>('.card-core')!;
    const arrival = el.parentElement!;
    const dealt = (event: AnimationEvent) => {
      if (event.animationName === 'deal') room.toggleAttribute('data-dealt', true);
    };
    arrival.addEventListener('animationend', dealt);
    const rays = el.querySelector<HTMLElement>('.card-rays')!;
    const lamp = area.querySelector<HTMLElement>('.card-lamp')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const reduceMotion = () => reduced.matches || document.documentElement.dataset.motion === 'Reduced';
    const amount = document.documentElement.dataset.motion === 'Gentle' ? 0.48 : 1;
    const compact = matchMedia('(max-width: 760px), (pointer: coarse)');
    const yaw = { angle: 0, v: 0 },
      pitch = { angle: 0, v: 0 };
    let face = 0,
      tiltX = 0,
      tiltY = 0,
      drag: Gesture | null = null;
    let raf = 0,
      last = 0,
      previousTap = -Infinity,
      hover = false;
    let paused = false;
    let constrained = false;
    let previousFrame = 0;
    let samples = 0;
    let late = 0;
    let smoothSince = 0;
    // Count the browser's frame opportunities, including frames on which the
    // idle pose intentionally stays still. Never count a hidden or paused gap.
    function sample(now: number) {
      const previous = previousFrame;
      previousFrame = now;
      if (!previous || now <= previous) return;
      const gap = now - previous;
      if (!constrained) {
        if (gap > 40) late++;
        if (++samples < 8) return;
        constrained = late >= 4;
        samples = late = 0;
        if (constrained) room.setAttribute('data-limited', '');
      } else {
        // Restore ambient motion only after sustained recovery, not on one fast frame.
        if (gap > 25) smoothSince = 0;
        else if (!smoothSince) smoothSince = now;
        else if (now - smoothSince > 1800) {
          constrained = false;
          smoothSince = 0;
          room.removeAttribute('data-limited');
        }
      }
    }
    let suppressClick = false;
    let pointer: { x: number; y: number } | null = null;
    const spring = (axis: typeof yaw, goal: number, dt: number, k: number, d: number) => {
      axis.v += (k * (goal - axis.angle) - d * axis.v) * dt;
      axis.angle += axis.v * dt;
    };
    let previousGlint = NaN;
    let previousLift = NaN;
    let previousLuster = NaN;
    let previousSide = 0;
    const draw = () => {
      const y = yaw.angle,
        x = pitch.angle;
      const light = Math.sin(y * radians),
        rise = Math.sin(x * radians);
      const front = Math.cos(y * radians) >= 0;
      const signed = front ? light : -light;
      const covered = Math.abs(light) < 0.32 && Math.abs(x) < 14;
      if (edge.hasAttribute('data-covered') !== covered) edge.toggleAttribute('data-covered', covered);
      el.style.transform = 'rotateX(' + x.toFixed(3) + 'deg) rotateY(' + y.toFixed(3) + 'deg)';
      // Preserve the original one-decimal light path without cascading custom
      // properties through the two faces on every frame.
      const glint = Number(clamp(signed * 158, 112).toFixed(1));
      const lift = Number(clamp(rise * 170, 70).toFixed(1));
      const luster = Number((0.27 + Math.min(0.33, Math.abs(light) * 0.85)).toFixed(3));
      const edgeOn = Math.abs(light) > 0.97;
      const side = edgeOn ? 2 : front ? 1 : -1;
      // The highlight saturates on most edge-on frames. Keep moving the solid
      // and its lamp, but reuse the previous foil paint if its values agree.
      lamp.style.transform = 'translate3d(' + (signed * 14).toFixed(1) + '%,0,0)';
      if (
        side === previousSide &&
        glint === previousGlint &&
        lift === previousLift &&
        luster === previousLuster
      )
        return;
      previousSide = side;
      previousGlint = glint;
      previousLift = lift;
      previousLuster = luster;
      const reflection = translate(glint * 0.43, lift * 0.42);
      if (front || edgeOn) {
        sheen[0].style.transform = reflection;
        sheen[0].style.opacity = String(luster);
        rays.style.transform = translate(glint * 0.25, lift * 0.18);
      }
      if (!front || edgeOn) {
        sheen[1].style.transform = reflection;
        sheen[1].style.opacity = String(luster * 0.65);
      }
    };
    function step(now: number) {
      raf = 0;
      if (document.hidden || !room.open || room.dataset.closing === 'true') return;
      sample(now);
      // Coalesce high-frequency pointer samples into one geometry read per frame.
      if (pointer) {
        const b = area.getBoundingClientRect();
        const x = (pointer.x - b.left) / b.width - 0.5;
        const y = (pointer.y - b.top) / b.height - 0.5;
        hover = Math.abs(x) < 0.86 && Math.abs(y) < 0.72;
        tiltY = clamp(x * 30, 16);
        tiltX = clamp(y * -23, 12);
        pointer = null;
      }
      const idleFrame = !hover && !drag && Math.abs(yaw.angle - face) < 6 && Math.abs(yaw.v) < 9;
      if (idleFrame && now - last < (constrained ? 50 : 31)) {
        raf = requestAnimationFrame(step);
        return;
      }
      const elapsed = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
      last = now;
      const steps = Math.ceil(elapsed * 90),
        dt = elapsed / steps;
      const idle = !hover && !drag;
      const destination = face + (idle ? Math.sin(now * 0.00078) * 4.7 * amount : tiltY * amount);
      const pitchTarget = idle ? Math.cos(now * 0.00097) * 2.6 * amount : tiltX * amount;
      for (let i = 0; i < steps; i++) {
        if (!drag) spring(yaw, destination, dt, 112, 17.6);
        spring(pitch, pitchTarget, dt, 125, 18);
      }
      draw();
      if (
        hover &&
        !drag &&
        Math.abs(yaw.v) + Math.abs(pitch.v) < 0.1 &&
        Math.abs(yaw.angle - face - tiltY) + Math.abs(pitch.angle - tiltX) < 0.02
      )
        return;
      raf = requestAnimationFrame(step);
    }
    function wake() {
      if (
        !raf &&
        room.open &&
        room.dataset.closing !== 'true' &&
        !document.hidden &&
        !reduceMotion() &&
        (!paused || drag)
      ) {
        previousFrame = smoothSince = 0;
        samples = late = 0;
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    }
    function play() {
      cancelAnimationFrame(raf);
      raf = 0;
      room.toggleAttribute('data-paused', document.hidden || paused || reduceMotion());
      if (paused || reduceMotion()) {
        yaw.angle = face;
        pitch.angle = yaw.v = pitch.v = 0;
        draw();
      } else wake();
    }
    pause.current = (value) => {
      paused = value;
      pointer = null;
      hover = false;
      play();
    };
    const settle = (target: number) => {
      face = target;
      const showBack = Math.abs(face / 180) % 2 === 1;
      if (!showBack && document.activeElement?.closest('.card-links')) {
        room.querySelector<HTMLButtonElement>('.card-controls button')?.focus({ preventScroll: true });
      }
      setBack(showBack);
      if (paused || reduceMotion()) play();
      else wake();
    };
    function flip() {
      if (drag || room.dataset.closing === 'true') return;
      tiltY = tiltX = 0;
      pointer = null;
      hover = false;
      settle(face + (face % 360 === 0 ? 180 : -180));
    }
    flipAction.current = flip;
    const hitsLink = (e: Event) => (e.target as Element).closest('a,button');
    function down(e: PointerEvent) {
      if (drag || !e.isPrimary || e.button !== 0 || hitsLink(e) || room.dataset.closing === 'true')
        return;
      suppressClick = false;
      pointer = null;
      area.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        origin: yaw.angle,
        width: area.offsetWidth,
        lastX: e.clientX,
        time: e.timeStamp,
        speed: 0,
        moved: false,
      };
      yaw.v = 0;
      wake();
    }
    function move(e: PointerEvent) {
      if (drag) {
        if (drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) < 5 && !drag.moved) return;
        drag.moved = true;
        const scale = 210 / drag.width;
        const speed = ((e.clientX - drag.lastX) * scale * 1000) / Math.max(8, e.timeStamp - drag.time);
        drag.speed = 0.65 * drag.speed + 0.35 * clamp(speed, 760);
        drag.lastX = e.clientX;
        drag.time = e.timeStamp;
        if (!reduceMotion()) {
          yaw.angle = drag.origin + dx * scale;
          tiltX = clamp(-dy * 0.17, 18);
        }
        return;
      }
      if (e.pointerType !== 'mouse' || paused || reduceMotion() || compact.matches) return;
      pointer = { x: e.clientX, y: e.clientY };
      wake();
    }
    function release(e: PointerEvent) {
      // A touch transfers implicit capture from a child to this surface.
      if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      hover = false;
      tiltX = tiltY = 0;
      if (e.type !== 'pointerup') {
        settle(face);
        return;
      }
      if (d.moved || Math.abs(e.clientX - d.x) > 8) {
        suppressClick = true;
        const dx = e.clientX - d.x;
        const intentional = Math.abs(dx) > d.width * 0.12 && Math.abs(dx) > Math.abs(e.clientY - d.y);
        yaw.v = !intentional || e.timeStamp - d.time > 95 ? 0 : d.speed;
        const releaseAngle = d.origin + (dx * 210) / d.width;
        const stop = releaseAngle + (reduceMotion() ? 0 : yaw.v * 0.085);
        settle(Math.round(stop / 180) * 180);
      } else if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        previousTap = e.timeStamp;
        flip();
      }
    }
    function click(e: MouseEvent) {
      if (suppressClick || hitsLink(e) || e.timeStamp - previousTap < 450) return;
      if (compact.matches && e.detail === 1) flip();
    }
    function double(e: MouseEvent) {
      if (!compact.matches && !suppressClick && !hitsLink(e)) flip();
    }
    const leave = () => {
      pointer = null;
      hover = false;
      wake();
    };
    const resume = () => {
      pointer = null;
      hover = false;
      drag = null;
      play();
    };
    room.addEventListener('pointermove', move);
    room.addEventListener('pointerleave', leave);
    area.addEventListener('pointerdown', down);
    area.addEventListener('pointerup', release);
    area.addEventListener('lostpointercapture', release);
    area.addEventListener('pointercancel', release);
    area.addEventListener('click', click);
    area.addEventListener('dblclick', double);
    reduced.addEventListener('change', resume);
    document.addEventListener('visibilitychange', resume);
    play();
    return () => {
      cancelAnimationFrame(raf);
      arrival.removeEventListener('animationend', dealt);
      room.removeAttribute('data-dealt');
      room.removeEventListener('pointermove', move);
      room.removeEventListener('pointerleave', leave);
      area.removeEventListener('pointerdown', down);
      area.removeEventListener('pointerup', release);
      area.removeEventListener('lostpointercapture', release);
      area.removeEventListener('pointercancel', release);
      area.removeEventListener('click', click);
      area.removeEventListener('dblclick', double);
      reduced.removeEventListener('change', resume);
      document.removeEventListener('visibilitychange', resume);
      // The trigger outlives this effect. Even a fresh empty closure here
      // can retain the effect's shared lexical environment and the card DOM.
      flipAction.current = null;
      pause.current = null;
      room.removeAttribute('data-paused');
      room.removeAttribute('data-limited');
    };
  }, [flipAction]);
  return { pivot, back, pause };
}
