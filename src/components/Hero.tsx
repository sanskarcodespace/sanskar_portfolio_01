import { profile } from '@/lib/profile';
import { AbilityTrigger } from './ability/AbilityTrigger';
import { Notebook } from './Notebook';
import { HireButton } from './contact/EnquiryProvider';

export function Hero() {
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
                Hi, I'm Sanskar.
              </span>
              <span className="muted" data-arrive>
                I build
              </span>
              <span className="sr-only"> full-stack apps, client websites and AI workflows.</span>
            </h1>
            <Notebook />
          </div>
          <div className="actions flex items-center" data-arrive>
            <HireButton className="pill primary">
              Hire me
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
            <a className="pill secondary" href="#work">
              See my work
            </a>
            <a className="download" download href={profile.resume}>
              Download Resume
            </a>
          </div>
        </div>
        <figure className="portrait" data-arrive>
          <img
            id="portrait"
            src="/sanskar.webp"
            width={798}
            height={1029}
            alt="Sanskar Sharma"
            srcSet="/sanskar-400.webp 400w, /sanskar-560.webp 560w, /sanskar-704.webp 704w, /sanskar-752.webp 752w, /sanskar.webp 798w"
            sizes="(max-width: 760px) min(93.05vw, 23.5rem), (max-width: 1100px) and (orientation: portrait) 52.1vw, (max-width: 1440px) 38vw, min(30vw, 44rem)"
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
          <AbilityTrigger />
        </figure>
      </div>
      <div className="frame status flex items-center justify-between" data-arrive>
        <span>Available for opportunities</span>
        <span>{profile.city}</span>
        <a href="#work">
          Scroll to explore <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  );
}
