'use client';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Slide } from '@/lib/studies';
import { Preview } from './Screens';

const goals = [
  ['Online Classes', 'Online Diet & Fitness Classes'],
  ['Nutrition', 'Online Nutrition Coaching'],
  ['Fitness', 'Online Fitness Coaching'],
  ['Weight Management', 'Weight Management Program'],
];
function Consultation() {
  const [goal, setGoal] = useState(0);
  const [time, setTime] = useState('6:00 PM – 7:00 PM');
  return (
    <div className="consultation">
      <div>
        <h3>Try the enquiry</h3>
        <label>
          Coaching goal
          <select value={goal} onChange={(e) => setGoal(Number(e.target.value))}>
            {goals.map(([text], i) => (
              <option key={text} value={i}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          Preferred time
          <select value={time} onChange={(e) => setTime(e.target.value)}>
            {[
              '6:00 AM – 7:00 AM',
              '7:00 AM – 8:00 AM',
              '6:00 PM – 7:00 PM',
              '7:00 PM – 8:00 PM',
              'Not Sure',
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="sample-message" aria-live="polite" aria-atomic="true">
        <p className="study-label">WhatsApp draft · Sample</p>
        <h4>{goals[goal][1]}</h4>
        <p>Hi Coach Halima, I’d like to book a free consultation.</p>
        <dl>
          <div>
            <dt>Name</dt>
            <dd>Alex</dd>
          </div>
          <div>
            <dt>Goal</dt>
            <dd>{goals[goal][0]}</dd>
          </div>
          <div>
            <dt>Preferred start</dt>
            <dd>{time}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

const generated = ['websites.html', 'restaurants.html', 'contact.html'];
function Pipeline({ selected }: { selected: number }) {
  return (
    <figure className="pipeline" aria-label="How the Python build generates each page">
      <div>
        <small>Content</small>
        <code>content.py</code>
      </div>
      <span aria-hidden="true">→</span>
      <div>
        <small>Templates</small>
        <code>build.py</code>
      </div>
      <span aria-hidden="true">→</span>
      <div>
        <small>Static output</small>
        <code key={selected}>dist/{generated[selected]}</code>
      </div>
    </figure>
  );
}

export function Walkthrough({ steps, slug, note }: { steps: Slide[]; slug: string; note: string }) {
  const [step, setStep] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const slide = steps[step];
  const studio = slug === 'sanskar-studio';
  useLayoutEffect(() => {
    const saved = history.state?.study;
    if (saved?.slug === slug && steps[Number(saved.step)]) setStep(Number(saved.step));
  }, [steps, slug]);

  function navigate(e: KeyboardEvent<HTMLButtonElement>) {
    const next: Record<string, number> = {
      ArrowRight: step + 1,
      ArrowLeft: step - 1,
      Home: 0,
      End: steps.length - 1,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    const index = (next[e.key] + steps.length) % steps.length;
    setStep(index);
    tabs.current[index]?.focus({ preventScroll: true });
  }

  return (
    <>
      {studio && <Pipeline selected={step} />}
      <div className="walk-tabs" role="tablist" aria-label="Walkthrough steps">
        {steps.map(({ label, file }, i) => (
          <button
            key={file}
            type="button"
            role="tab"
            id={'step-' + i}
            data-step={i}
            tabIndex={i === step ? 0 : -1}
            aria-selected={step === i}
            aria-controls={'view-' + i}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            onKeyDown={navigate}
            onClick={() => setStep(i)}
          >
            <span aria-hidden="true">0{i + 1}</span>
            {label}
          </button>
        ))}
      </div>
      {steps.map(({ file }, i) => (
        <div
          key={file}
          role="tabpanel"
          aria-labelledby={'step-' + i}
          id={'view-' + i}
          hidden={i !== step}
        >
          {step === i && (
            <div className="walk-display">
              <div className="walk-figure">
                <Preview device="browser" slide={slide} />
              </div>
              <div className="walk-description">
                <p className="study-label">
                  0{step + 1} / 0{steps.length}
                </p>
                <h3>{slide.label}</h3>
                <p className="reading" aria-live="polite">
                  {slide.caption}
                </p>
                <button
                  type="button"
                  className="advance"
                  onClick={() => {
                    setStep((step + 1) % steps.length);
                    tabs.current[(step + 1) % steps.length]?.focus({ preventScroll: true });
                  }}
                >
                  {step === steps.length - 1 ? 'Start again' : 'Next step'}{' '}
                  <span aria-hidden="true">{step === steps.length - 1 ? '↺' : '→'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
      <p className="walk-note">{note}</p>
      {slug === 'halima-fitness-club' && <Consultation />}
    </>
  );
}
