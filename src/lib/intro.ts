import { timing } from './profile';

// This small pre-paint script is independent of the React bundle. Only constants
// from the local timing file are interpolated into the page.
export const bootstrap = `(function () {
  const root = document.documentElement;
  try {
    const theme=localStorage.getItem('sanskar-theme')
    if (theme==='dark'||(!theme&&(root.dataset.initialTheme==='Dark'||(root.dataset.initialTheme==='System'&&matchMedia('(prefers-color-scheme: dark)').matches))))root.dataset.theme='dark';
    if (location.pathname.startsWith('/articles/')) {
      const size = localStorage.getItem('journal:size');
      if (size === 'small' || size === 'large') root.dataset.readSize = size;
    }
  } catch {}
  const initial = document.currentScript?.dataset;
  if (initial && root.dataset.theme) initial.theme = root.dataset.theme;
  if (initial && root.dataset.readSize) initial.readSize = root.dataset.readSize;
  const internal = document.referrer.startsWith(location.origin+'/') && performance.getEntriesByType('navigation')[0]?.type!=='reload';
  if (internal || performance.getEntriesByType('navigation')[0]?.type==='back_forward' || root.dataset.motion==='Reduced'||location.pathname !== '/' || history.state?.doorReturn || matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash) return;

  const enter = ${timing.enter * 1000};
  const lift = ${timing.handoff * 1000};
  let started, counter, fill, ready = false;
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
    if (e.key && e.key !== 'Tab' && e.key !== 'Escape' && !((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')) return;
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
    // Count through to 100 on the original band timeline when ready. Only
    // hold the final digits if the first portrait or font is still decoding.
    const limit = ready || elapsed >= enter + 1000 ? 100 : 91;
    const value = Math.min(limit, 100 * ease(Math.min(1, elapsed / enter)));
    counter.style.setProperty('--digits', '"' + String(Math.round(value)).padStart(3, '0') + '"');
    fill.style.transform = 'scaleX(' + value / 100 + ')';
    if (value < 100) return requestAnimationFrame(tick);
    root.dataset.intro = 'leaving';
    clearTimeout(deadline);
    // The status strip starts at 900ms and runs for 800ms.
    setTimeout(cleanup, Math.max(lift + 660, 1700));
  }
  requestAnimationFrame(tick);
})();`;
