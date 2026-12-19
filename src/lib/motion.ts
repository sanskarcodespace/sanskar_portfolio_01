// Both the page curl and the door camera need a single, finite clock.
// No ticker runs while the scene is offscreen or between animations.
export const cubicInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3);

export function animate(
  duration: number,
  draw: (elapsed: number) => void,
  complete: () => void,
) {
  let elapsed = 0;
  let previous = performance.now();
  let frame = 0;
  let done = false;

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function finish() {
    if (done) return;
    done = true;
    pause();
    draw(duration);
    complete();
  }

  function tick(now: number) {
    elapsed += Math.max(0, now - previous);
    previous = now;
    if (elapsed >= duration) return finish();
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }

  function resume() {
    if (done || frame) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }

  resume();
  return { pause, resume, finish };
}
