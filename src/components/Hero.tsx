'use client';
import { useProfile, useSite } from '@/lib/cms/context';
import { shown, lines } from '@/lib/cms/model';
import { AbilityTrigger } from './ability/AbilityTrigger';
import { Notebook } from './Notebook';
import { HireButton } from './contact/EnquiryProvider';

export function Hero() {
  const site = useSite(),
    profile = useProfile(),
    canHire = site.forms.length > 0,
    work = shown(site, 'work') && site.projects.length > 0;
  const secondary = profile.secondaryUrl || '#work';
  return (
    <section className="hero" id="home" aria-label="Introduction">
      <div className="hero-stage frame">
        <div className="copy">
          <p className="eyebrow" data-arrive>
            {profile.role}
          </p>
          <div>
            <h1>
              <span className="hello" data-arrive>
                {profile.heading}
              </span>
              <span className="muted" data-arrive>
                {profile.intro}
              </span>
              <span className="sr-only">{' ' + lines(profile.phrases).join(', ') + '.'}</span>
            </h1>
            <Notebook />
          </div>
          <div className="actions flex items-center" data-arrive>
            {profile.primaryUrl ? (
              <a className="pill primary" href={profile.primaryUrl}>
                {profile.primary}
              </a>
            ) : (
              canHire && (
                <HireButton className="pill primary">
                  {profile.primary}
                  <span className="disc">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3 8h10M9 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </HireButton>
              )
            )}
            {(work || secondary !== '#work') && (
              <a className="pill secondary" href={secondary}>
                {profile.secondary}
              </a>
            )}
            <a className="download" download={profile.filename} href={profile.resume}>
              {profile.download}
            </a>
          </div>
        </div>
        <figure className="portrait" data-arrive>
          <AbilityTrigger />
        </figure>
      </div>
      <div className="frame status flex items-center justify-between" data-arrive>
        <span>{profile.status}</span>
        <span>{profile.city}</span>
        {work && (
          <a href="#work">
            Scroll to explore <span aria-hidden="true">↓</span>
          </a>
        )}
      </div>
    </section>
  );
}
