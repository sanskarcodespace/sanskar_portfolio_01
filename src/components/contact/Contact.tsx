'use client';

import { useEffect, useRef, useState } from 'react';
import { profileLinks } from '@/lib/cms/model';
import { useSite, useProfile } from '@/lib/cms/context';
import { HireButton } from './EnquiryProvider';
import './contact.css';

export function Contact({ catalogue, journal }: { catalogue?: boolean; journal?: boolean } = {}) {
  const site = useSite(),
    profile = useProfile(),
    projects = site.projects,
    nav = site.nav[0],
    c = site.contact[0],
    copy = site.headings[0];
  const timeFormat = new Intl.DateTimeFormat('en-IN', {
    timeZone: profile.zone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const yearFormat = new Intl.DateTimeFormat('en-IN', { timeZone: profile.zone, year: 'numeric' });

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
    <footer className="contact" data-layout={nav.layout} ref={root} id="contact" tabIndex={-1}>
      <div className="contact-paper">
        <div className="frame">
          <section aria-labelledby="contact-heading" className="contact-lead">
            <p className="contact-status">{copy.status}</p>
            <h2 id="contact-heading">
              {copy.contact}
              <span>{copy.invite}</span>
            </h2>
            <p className="contact-copy">{copy.message}</p>
            <div className="contact-actions">
              {site.forms.length > 0 && (
                <HireButton className="pill primary">
                  {profile.primary}{' '}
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
              )}
              {projects.length > 0 && (
                <a className="pill secondary" href={home + '#work'}>
                  {profile.secondary}
                </a>
              )}
            </div>
          </section>
          <div className="footer-columns">
            <nav aria-label="Work">
              <h3>{nav.work}</h3>
              {projects.map((item) => (
                <a
                  key={item.slug}
                  href={item.featured === '1' ? home + '#door-' + item.slug : '/projects/' + item.slug}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <nav aria-label="Footer navigation">
              <h3>{nav.links}</h3>
              <a href={home + '#home'}>{nav.home}</a>
              {profileLinks(site)
                .filter((l) => !l.href.includes('#'))
                .map((l) => (
                  <a key={l.href} href={l.href}>
                    {l.label}
                  </a>
                ))}
              {site.story.length > 0 && <a href={home + '#story'}>{nav.story}</a>}
              {journal && <a href="/#articles">{nav.articles}</a>}
              <a href="#contact">{nav.contact}</a>
              <a href={profile.resume} download={profile.filename}>
                {profile.download}
              </a>
            </nav>
            <nav aria-label="Connect">
              <h3>{nav.connect}</h3>
              {profile.github && (
                <a href={profile.github} target="_blank" rel="noreferrer">
                  GitHub
                </a>
              )}
              {profile.linkedin && (
                <a href={profile.linkedin} target="_blank" rel="noreferrer">
                  LinkedIn
                </a>
              )}
              {profile.email && <a href={profile.email}>Email</a>}
              {c.phone && <a href={'tel:' + c.phone}>{c.phone}</a>}
              {c.whatsapp && <a href={'https://wa.me/' + c.whatsapp.replace(/\D/g, '')}>WhatsApp</a>}
              {c.instagram && <a href={c.instagram}>Instagram</a>}
              {site.socials.map((x) => (
                <a href={x.url} key={x.id}>
                  {x.name}
                </a>
              ))}
            </nav>
            <div className="footer-status">
              <h3>Status</h3>
              <p>{c.availability}</p>
              <p>{profile.city}</p>
              <time dateTime={now?.toISOString()}>
                Local time {now ? timeFormat.format(now).replace(/\s/g, '').toLowerCase() : '—'}
                &nbsp;IST
              </time>
            </div>
          </div>
          <div className="footer-end">
            <p>
              © {now && yearFormat.format(now)} {profile.name}. <span>{nav.footer}</span>
            </p>
            <a href={catalogue ? '#main' : '#home'}>
              Back to Top <span aria-hidden="true">↑</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
