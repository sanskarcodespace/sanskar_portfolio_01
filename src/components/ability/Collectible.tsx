import { memo, type RefObject } from 'react';
import { portrait } from './portrait';
import { MotionControl } from '../MotionControl';
import { useRotation } from './useRotation';
import './collectible.css';

import { useProfile, useSite, usePhoto } from '@/lib/cms/context';
import { media, lines } from '@/lib/cms/model';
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
  const site = useSite(),
    profile = useProfile(),
    photo = usePhoto(true),
    card = site.card[0];
  const skills = site.skills.filter((s) => s.featured === '1').slice(0, 4);
  return (
    <>
      <h2 className="card-name parchment">{profile.name}</h2>
      <div className="card-portrait">
        <img {...portrait} {...photo} alt={card.alt} />
        <span className="card-rays" aria-hidden="true" />
      </div>
      <p className="card-role parchment">{profile.role}</p>
      <dl className="card-skills parchment">
        {skills.map((skill) => (
          <div key={skill.id}>
            <dt>
              {skill.icon && (
                <img
                  src={media(site, skill.icon) + '?w=240'}
                  width={12}
                  height={12}
                  alt=""
                  style={{ display: 'inline' }}
                />
              )}{' '}
              {skill.name}
            </dt>
            <dd>{skill.proof}</dd>
          </div>
        ))}
      </dl>
      <dl className="card-availability parchment">
        <div>
          <dt>Location</dt>
          <dd>{card.location}</dd>
        </div>
        <div>
          <dt>Work mode</dt>
          <dd>{card.mode}</dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>{card.availability}</dd>
        </div>
      </dl>
      <div aria-hidden="true" className="filigree" />
    </>
  );
});

const Reverse = memo(function Reverse({ projects }: { projects: () => void }) {
  const site = useSite(),
    profile = useProfile(),
    card = site.card[0];
  const tools = lines(card.toolkit).map((v) => (
    <span style={{ display: 'block' }} key={v}>
      {v}
    </span>
  ));
  return (
    <>
      <div className="seal" aria-hidden="true">
        <span>S</span>
        <span>S</span>
      </div>
      <h2>{profile.name}</h2>
      <p className="card-bio">{card.bio}</p>
      <h3>
        {site.bioPage[0]?.showSkills === '1' && site.skills.length ? (
          <a href="/about#skills">Technical toolkit ↗</a>
        ) : (
          'Technical toolkit'
        )}
      </h3>
      <p className="card-kit">
        {site.gitPage.length ? (
          <a
            href="/github"
            title="Explore GitHub activity"
            aria-label={'GitHub activity · ' + card.toolkit}
          >
            {tools}
          </a>
        ) : (
          tools
        )}
      </p>
      <nav className="card-links" aria-label="Portfolio links">
        {(card.github || profile.github) && (
          <a href={card.github || profile.github} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        )}
        {(card.linkedin || profile.linkedin) && (
          <a href={card.linkedin || profile.linkedin} target="_blank" rel="noreferrer">
            LinkedIn ↗
          </a>
        )}
        <a href={profile.resume} download={profile.filename}>
          {profile.download}
        </a>
        {card.workLink ? (
          <a href={card.workLink}>{card.workLabel}</a>
        ) : (
          site.projects.length > 0 && (
            <a
              href="#work"
              onClick={(e) => {
                e.preventDefault();
                projects();
              }}
            >
              {card.workLabel}
            </a>
          )
        )}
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
