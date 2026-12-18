import { timing } from './profile';

// This small pre-paint script is independent of the React bundle. Only constants
// from the local timing file are interpolated into the page.
export const bootstrap = `(function () {
  const root = document.documentElement;
  try {
    if (localStorage.getItem('sanskar-theme') === 'dark') root.dataset.theme = 'dark';
  } catch {}
  if (location.pathname !== '/' || history.state?.doorReturn || matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash) return;

  const enter = ${timing.enter * 1000};
  const lift = ${timing.handoff * 1000};
  let started, finishing, counter, fill, ready = false;
  root.dataset.intro = 'on';
  const cleanup = () => {
    delete root.dataset.intro;
    root.style.removeProperty('--lift');
    counter?.style.removeProperty('--digits');
    fill?.style.removeProperty('transform');
    document.removeEventListener('keydown', skip);
    motion.removeEventListener('change', skip);
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const skip = e => {
    if (e.key && e.key !== 'Tab' && e.key !== 'Escape') return;
    clearTimeout(deadline);
    cleanup();
  };
  const deadline = setTimeout(cleanup, 4200);
  motion.addEventListener('change', skip);
  document.addEventListener('keydown', skip);
  const ease = t => t < 0.5 ? 2*t*t : 1 - 2*(1-t)*(1-t);
  function tick(now) {
    if (!root.dataset.intro) return;
    if (started === undefined) {
      const photo = document.getElementById('portrait');
      counter = document.querySelector('.intro-count');
      fill = document.querySelector('.progress-fill');
      if (!photo || !counter || !fill) return requestAnimationFrame(tick);
      started = now;
      root.style.setProperty('--lift', lift + 'ms');
      Promise.allSettled([document.fonts.ready, photo.decode()]).then(() => {ready = true});
    }
    const elapsed = now - started;
    if (finishing === undefined && elapsed >= enter && (ready || elapsed >= enter + 1000)) {
      finishing = now;
    }
    const value = finishing === undefined
      ? 91 * ease(Math.min(1, elapsed / enter))
      : 91 + 9 * ease(Math.min(1, (now - finishing) / 160));
    counter.style.setProperty('--digits', '"' + String(Math.round(value)).padStart(3, '0') + '"');
    fill.style.transform = 'scaleX(' + value / 100 + ')';
    if (value < 100) return requestAnimationFrame(tick);
    root.dataset.intro = 'leaving';
    clearTimeout(deadline);
    setTimeout(cleanup, lift + 820);
  }
  requestAnimationFrame(tick);
})();`;
