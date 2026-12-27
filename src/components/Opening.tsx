'use client';
import { useProfile, useSite } from '@/lib/cms/context';
import { lines } from '@/lib/cms/model';

export function Opening() {
  const profile = useProfile(),
    phrases = lines(profile.phrases),
    theme = useSite().theme[0];
  return (
    <div className="opening fixed inset-0" aria-hidden="true">
      <div className="flex justify-between">
        <span>
          <strong>{profile.name}</strong> · Portfolio
        </span>
        <span>{theme.strap}</span>
      </div>
      <div className="intro-stack">
        {[profile.name, ...phrases].map((s, i) => (
          <div key={i} className="intro-band">
            <span>{s}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between items-end">
        <div className="intro-meter">
          <small>{theme.loading}</small>
          <span className="intro-count" suppressHydrationWarning />
        </div>
        <div className="progress-track">
          <div className="progress-fill" suppressHydrationWarning />
        </div>
      </div>
    </div>
  );
}
