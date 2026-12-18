import { useEffect, useRef, useState, type RefObject } from 'react';

const clamp = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));
const radians = Math.PI / 180;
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
export function useRotation(flipAction: RefObject<() => void>) {
  const pivot = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);

  useEffect(() => {
    const el = pivot.current!;
    // The fixed hit area stays interactive even when the plane is edge-on.
    const area = el.closest<HTMLElement>('.ability-space')!;
    const room = el.closest('dialog')!;
    // Keep the moving light on the four painted surfaces. Inheriting a
    // custom property from the pivot restyled every card child each frame.
    const sheen = Array.from(el.querySelectorAll<HTMLElement>('.card-sheen'));
    const rays = el.querySelector<HTMLElement>('.card-rays')!;
    const lamp = area.querySelector<HTMLElement>('.card-lamp')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    let suppressClick = false;
    const spring = (axis: typeof yaw, goal: number, dt: number, k: number, d: number) => {
      axis.v += (k * (goal - axis.angle) - d * axis.v) * dt;
      axis.angle += axis.v * dt;
    };
    const draw = () => {
      const y = yaw.angle,
        x = pitch.angle;
      const light = Math.sin(y * radians),
        rise = Math.sin(x * radians);
      const signed = light * (Math.cos(y * radians) < 0 ? -1 : 1);
      el.style.transform = 'rotateX(' + x.toFixed(3) + 'deg) rotateY(' + y.toFixed(3) + 'deg)';
      const glint = clamp(signed * 158, 112).toFixed(1) + '%';
      const lift = clamp(rise * 170, 70).toFixed(1) + '%';
      const luster = (0.27 + Math.min(0.33, Math.abs(light) * 0.85)).toFixed(3);
      for (const layer of sheen) {
        layer.style.setProperty('--glint', glint);
        layer.style.setProperty('--rise', lift);
        layer.style.setProperty('--luster', luster);
      }
      rays.style.setProperty('--glint', glint);
      rays.style.setProperty('--rise', lift);
      lamp.style.transform = 'translate3d(' + (signed * 14).toFixed(1) + '%,0,0)';
    };
    function step(now: number) {
      raf = 0;
      if (document.hidden) return;
      const idleFrame = !hover && !drag && Math.abs(yaw.angle - face) < 6 && Math.abs(yaw.v) < 9;
      if (idleFrame && now - last < 31) {
        raf = requestAnimationFrame(step);
        return;
      }
      const elapsed = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
      last = now;
      const steps = Math.ceil(elapsed * 90),
        dt = elapsed / steps;
      const idle = !hover && !drag;
      for (let i = 0; i < steps; i++) {
        if (!drag) {
          const destination = face + (idle ? Math.sin(now * 0.00078) * 4.7 : tiltY);
          spring(yaw, destination, dt, 112, 17.6);
        }
        spring(pitch, idle ? Math.cos(now * 0.00097) * 2.6 : tiltX, dt, 125, 18);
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
      if (!raf && !document.hidden && !reduced.matches) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    }
    function play() {
      cancelAnimationFrame(raf);
      raf = 0;
      room.toggleAttribute('data-paused', document.hidden);
      if (reduced.matches) {
        yaw.angle = face;
        pitch.angle = yaw.v = pitch.v = 0;
        draw();
      } else wake();
    }
    const settle = (target: number) => {
      face = target;
      const showBack = Math.abs(face / 180) % 2 === 1;
      if (!showBack && document.activeElement?.closest('.card-links')) {
        room
          .querySelector<HTMLButtonElement>('.card-controls button')
          ?.focus({ preventScroll: true });
      }
      setBack(showBack);
      if (reduced.matches) play();
      else wake();
    };
    function flip() {
      if (drag) return;
      tiltY = tiltX = 0;
      hover = false;
      settle(face + (face % 360 === 0 ? 180 : -180));
    }
    flipAction.current = flip;
    const hitsLink = (e: Event) => (e.target as Element).closest('a,button');
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || hitsLink(e)) return;
      suppressClick = false;
      wake();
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
    }
    function move(e: PointerEvent) {
      if (drag) {
        if (drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) < 5 && !drag.moved) return;
        drag.moved = true;
        const scale = 210 / drag.width;
        const speed =
          ((e.clientX - drag.lastX) * scale * 1000) / Math.max(8, e.timeStamp - drag.time);
        drag.speed = 0.65 * drag.speed + 0.35 * clamp(speed, 760);
        drag.lastX = e.clientX;
        drag.time = e.timeStamp;
        if (!reduced.matches) {
          yaw.angle = drag.origin + dx * scale;
          tiltX = clamp(-dy * 0.17, 18);
        }
        return;
      }
      if (e.pointerType !== 'mouse' || reduced.matches || compact.matches) return;
      wake();
      const b = area.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - 0.5,
        y = (e.clientY - b.top) / b.height - 0.5;
      hover = Math.abs(x) < 0.86 && Math.abs(y) < 0.72;
      tiltY = clamp(x * 30, 16);
      tiltX = clamp(y * -23, 12);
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
        const intentional =
          Math.abs(dx) > d.width * 0.12 && Math.abs(dx) > Math.abs(e.clientY - d.y);
        yaw.v = !intentional || e.timeStamp - d.time > 95 ? 0 : d.speed;
        const releaseAngle = d.origin + (dx * 210) / d.width;
        const stop = releaseAngle + (reduced.matches ? 0 : yaw.v * 0.085);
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
      hover = false;
      wake();
    };
    const resume = () => {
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
      flipAction.current = () => {};
    };
  }, [flipAction]);
  return { pivot, back };
}
