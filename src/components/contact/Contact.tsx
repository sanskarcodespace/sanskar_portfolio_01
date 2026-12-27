'use client';

import { useEffect, useRef, useState } from 'react';
import { profile } from '@/lib/profile';
import { projects } from '@/lib/projects';
import { HireButton } from './EnquiryProvider';
import './contact.css';

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: profile.zone,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
const yearFormat = new Intl.DateTimeFormat('en-IN', { timeZone: profile.zone, year: 'numeric' });

export function Contact({ catalogue, journal }: { catalogue?: boolean; journal?: boolean } = {}) {
  const home = catalogue ? '/' : '';
  const root = useRef<HTMLElement>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    let timer: number;
    function update() {
      const date = new Date();
      setNow(date);
      timer = window.setTimeout(update, 60020 - (date.getTime() % 60000));
    }
    update();
    const enter = new IntersectionObserver(([item]) => {
      if (item.isIntersecting) {
        item.target.classList.add('contact-visible');
        enter.disconnect();
      }
    });
    enter.observe(root.current!);
    return () => {
      window.clearTimeout(timer);
      enter.disconnect();
    };
  }, []);
  return (
    <footer className="contact" ref={root} id="contact" tabIndex={-1}>
      <div className="contact-paper">
        <div className="frame">
          <section aria-labelledby="contact-heading" className="contact-lead">
            <p className="contact-status">Available for opportunities</p>
            <h2 id="contact-heading">
              Have something in mind?<span>Let’s build it together.</span>
            </h2>
            <p className="contact-copy">
              Hiring for an internship or full-time role? Tell me about your team. For freelance work,
              describe your website or the task you’d like to automate.
            </p>
            <div className="contact-actions">
              <HireButton className="pill primary">
                Hire Me{' '}
                <span className="disc" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 8h11M9 4l4 4-4 4" />
                  </svg>
                </span>
              </HireButton>
              <a className="pill secondary" href={home + "#work"}>
                See My Work
              </a>
            </div>
          </section>
          <div className="footer-columns">
            <nav aria-label="Work">
              <h3>Work</h3>
              {projects.map((item) => (
                <a key={item.slug} href={home + '#door-' + item.slug}>
                  {item.label}
                </a>
              ))}
            </nav>
            <nav aria-label="Footer navigation">
              <h3>Navigation</h3>
              <a href={home + "#home"}>Home</a>
              <a href={home + '#story'}>My Story</a>
              {journal && <a href="/#articles">Articles</a>}
              <a href="#contact">Contact</a>
              <a href={profile.resume} download>
                Download Resume
              </a>
            </nav>
            <nav aria-label="Connect">
              <h3>Connect</h3>
              <a href={profile.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <a href={profile.email}>Email</a>
            </nav>
            <div className="footer-status">
              <h3>Status</h3>
              <p>Open to roles and freelance work</p>
              <p>{profile.city}</p>
              <time dateTime={now?.toISOString()}>
                Local time {now ? timeFormat.format(now).replace(/\s/g, '').toLowerCase() : '—'}
                &nbsp;IST
              </time>
            </div>
          </div>
          <div className="footer-end">
            <p>
              © {now && yearFormat.format(now)} {profile.name}.{' '}
              <span>Designed and built with Next.js.</span>
            </p>
            <a href={catalogue ? "#main" : "#home"}>
              Back to Top <span aria-hidden="true">↑</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
