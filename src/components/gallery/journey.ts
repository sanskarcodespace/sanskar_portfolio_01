// Only an actual entry from this tab should make Back to Work traverse history.
export const journey: { destination?: string; returnSlug?: string } = {};
export const motionOff = () =>
  document.documentElement.dataset.motion === 'Reduced' ||
  matchMedia('(prefers-reduced-motion: reduce)').matches;
