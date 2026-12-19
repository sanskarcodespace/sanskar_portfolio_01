import { memo, type RefObject } from 'react';
import { cardPortrait } from './portrait';
import { MotionControl } from '../MotionControl';
import { profile } from '@/lib/profile';
import { useRotation } from './useRotation';
import './collectible.css';

const skills = [
  ['Full-stack development', 'FitSnap'],
  ['Client websites', 'Halima Fitness'],
  ['Automation', 'n8n & Webhooks'],
  ['Database', 'PostgreSQL'],
];

const Dust = memo(function Dust() {
  return (
    <div className="embers" aria-hidden="true">
      {Array.from({ length: 103 }, (_, i) => {
        const n = i + 1;
        const depth = n % 5;
        const size = [1.8, 2.5, 5, 10, 14][depth];
        return (
          <i
            key={i}
            style={{
              left: ((n * 37.847) % 100) + '%',
              top: ((n * n * 7.218) % 105) + '%',
              width: size,
              height: depth === 0 ? 5 : size,
              opacity: [0.85, 0.73, 0.55, 0.42, 0.23][depth],
              animationDuration: 12 + (n % 17) + 's',
              animationDelay: -(n % 23) + 's',
            }}
          />
        );
      })}
    </div>
  );
});

const Front = memo(function Front() {
  return (
    <>
      <h2 className="card-name parchment">Sanskar Sharma</h2>
      <div className="card-portrait">
        <img
          {...cardPortrait}
          alt="Sanskar Sharma"
          width={756}
          height={486}
          loading="eager"
          draggable={false}
        />
        <span className="card-rays" aria-hidden="true" />
      </div>
      <p className="card-role parchment">Full-stack Developer</p>
      <dl className="card-skills parchment">
        {skills.map(([skill, proof]) => (
          <div key={skill}>
            <dt>{skill}</dt>
            <dd>{proof}</dd>
          </div>
        ))}
      </dl>
      <dl className="card-availability parchment">
        <div>
          <dt>Location</dt>
          <dd>India</dd>
        </div>
        <div>
          <dt>Work mode</dt>
          <dd>Remote</dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>Open to opportunities</dd>
        </div>
      </dl>
      <div aria-hidden="true" className="filigree" />
    </>
  );
});

const Reverse = memo(function Reverse({ projects }: { projects: () => void }) {
  return (
    <>
      <div className="seal" aria-hidden="true">
        <span>S</span>
        <span>S</span>
      </div>
      <h2>Sanskar Sharma</h2>
      <p className="card-bio">
        I built FitSnap’s photo-based food journal and a WhatsApp enquiry form for Halima Fitness
        Club. I also prototype CRM workflows.
      </p>
      <h3>Technical toolkit</h3>
      <p className="card-kit">
        React · Next.js · TypeScript
        <br />
        PostgreSQL · n8n · Webhooks
      </p>
      <nav className="card-links" aria-label="Portfolio links">
        <a href={profile.github} target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
        <a href={profile.linkedin} target="_blank" rel="noreferrer">
          LinkedIn ↗
        </a>
        <a href={profile.resume} download>
          Download Resume
        </a>
        <a
          href="#work"
          onClick={(e) => {
            e.preventDefault();
            projects();
          }}
        >
          View Projects
        </a>
      </nav>
    </>
  );
});

export default function Collectible({
  flipAction,
  projects,
}: {
  flipAction: RefObject<(() => void) | null>;
  projects: () => void;
}) {
  const { pivot, back, pause } = useRotation(flipAction);
  return (
    <>
      <Dust />
      <div className="ability-space">
        <span className="card-lamp" aria-hidden="true" />
        <div className="card-arrival">
          <div className="card-pivot" ref={pivot}>
            <div className="card-core" aria-hidden="true" />
            <article className="card-face card-front" aria-label="Ability card front" inert={back}>
              <Front />
              <span className="card-sheen" aria-hidden="true" />
            </article>
            <article className="card-face card-back" aria-label="Ability card back" inert={!back}>
              <Reverse projects={projects} />
              <span className="card-sheen" aria-hidden="true" />
            </article>
          </div>
        </div>
      </div>
      <div className="card-controls">
        <span className="card-help">
          <span>Hover to tilt · Drag to rotate · Double-click to flip</span>
          <span>Drag to rotate · Tap to flip</span>
        </span>
        <button type="button" onClick={() => flipAction.current?.()} aria-keyshortcuts="F">
          Flip
        </button>
        <MotionControl label="automatic card motion" change={(value) => pause.current?.(value)} />
        <span role="status" className="sr-only">
          {back ? 'Back of ability card' : 'Front of ability card'}
        </span>
      </div>
    </>
  );
}
