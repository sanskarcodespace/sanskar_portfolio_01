'use client';

import { useState } from 'react';

export function MotionControl({
  label,
  change,
}: {
  label: string;
  change: (paused: boolean) => void;
}) {
  const [paused, setPaused] = useState(false);
  const action = (paused ? 'Resume ' : 'Pause ') + label;
  return (
    <button
      type="button"
      className="motion-control"
      title={action}
      aria-label={action}
      onClick={() => {
        change(!paused);
        setPaused(!paused);
      }}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d={paused ? 'M3 1.5 14 8 3 14.5Z' : 'M3 2h3.5v12H3zm6.5 0H13v12H9.5z'} />
      </svg>
    </button>
  );
}
