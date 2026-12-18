import { profile, phrases } from '@/lib/profile';

export function Opening() {
  return (
    <div className="opening fixed inset-0" aria-hidden="true">
      <div className="flex justify-between">
        <span>
          <strong>{profile.name}</strong> · Portfolio
        </span>
        <span>Web · Apps · Automation</span>
      </div>
      <div className="intro-stack">
        {[profile.name, ...phrases].map((s) => (
          <div key={s} className="intro-band">
            <span>{s}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between items-end">
        <div className="intro-meter">
          <small>Opening up the work</small>
          <span className="intro-count" suppressHydrationWarning />
        </div>
        <div className="progress-track">
          <div className="progress-fill" suppressHydrationWarning />
        </div>
      </div>
    </div>
  );
}
