import { pageMetadata, PortfolioData } from '@/lib/metadata';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { projects } from '@/lib/projects';
import { studies } from '@/lib/studies';
import { localJournal } from '@/lib/journal/source';
import { Header } from '@/components/Header';
import { Door } from '@/components/gallery/Door';
import { BackToWork } from '@/components/gallery/BackToWork';
import { ThemeCord } from '@/components/ThemeCord';
import { Preview, Screens } from '@/components/studies/Screens';
import { Walkthrough } from '@/components/studies/Walkthrough';
import { HireButton } from '@/components/contact/EnquiryProvider';
import './project.css';

type Props = { params: Promise<{ slug: string }> };
async function projectFor(params: Props['params']) {
  const { slug } = await params;
  return projects.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata({ params }: Props) {
  const project = await projectFor(params);
  return pageMetadata(project);
}

export default async function ProjectPage({ params }: Props) {
  const project = await projectFor(params);
  const { slug, label, stack, name } = project;
  const study = studies[slug];
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const slides = [
    study.cover,
    ...(study.phone ? [study.phone] : []),
    ...study.steps.filter((s) => s.file !== study.cover.file),
  ];
  return (
    <div className="project-view" data-project={slug} key={slug}>
      <a href="#case" className="skip">
        Skip to case study
      </a>
      <Header project={slug} journal={await localJournal()} />
      <PortfolioData project={project} />
      <aside aria-label="Appearance">
        <ThemeCord />
      </aside>
      <nav aria-label="Project return">
        <BackToWork slug={slug} />
      </nav>
      <main id="case" className="frame">
        <Screens slides={slides}>
          <div className="project-copy">
            <h1 tabIndex={-1}>{name}</h1>
            <p className="reading">{study.intro}</p>
          </div>
          <div className="study-stack">
            <article className="study-sheet study-lead">
              <div className="lead-copy">
                <p className="study-label">
                  {label} · {study.category}
                </p>
                <h2>{study.headline}</h2>
                <p className="role">{study.role}</p>
                <ul className="tools-used" aria-label="Technology stack">
                  {stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="project-actions">
                  {'live' in project && (
                    <a
                      className="pill primary"
                      href={project.live}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Live website <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  <a
                    className={'pill ' + ('live' in project ? 'secondary' : 'primary')}
                    href={project.github}
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
              <div className="device-pair">
                <Preview slide={study.cover} device="laptop" eager />
                {study.phone && <Preview slide={study.phone} device="phone" />}
              </div>
            </article>
            <section className="study-sheet study-story" data-reveal>
              <div className="story-visual">
                <Preview slide={study.steps[slug === 'fitsnap' ? 4 : 1]} device="browser" />
              </div>
              <div className="story-copy">
                <h2>The problem</h2>
                <p className="reading">{study.problem}</p>
                <h2>My solution</h2>
                <p className="reading">{study.solution}</p>
              </div>
            </section>
          </div>
          <section className="walkthrough" data-reveal>
            <p className="study-label">Interactive walkthrough</p>
            <h2>{study.walkthrough}</h2>
            <Walkthrough slug={slug} steps={study.steps} note={study.note} />
          </section>
        </Screens>
        <section className="study-build" data-reveal>
          <h2>How I built it</h2>
          <div>
            {study.details.map(([title, explanation]) => (
              <details key={title}>
                <summary>{title}</summary>
                <p className="reading">{explanation}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="outcome" data-reveal>
          <h2 className="study-label">Outcome</h2>
          <p>{study.outcome}</p>
          <HireButton project className="pill secondary project-enquiry">
            {slug === 'fitsnap'
              ? 'Discuss your web app'
              : slug === 'halima-fitness-club'
                ? 'Plan your coaching site'
                : 'Discuss your business site'}{' '}
            <span aria-hidden="true">↗</span>
          </HireButton>
        </section>
        <Link className="next-project" href={'/projects/' + next.slug} scroll={false}>
          <span>
            <span className="study-label">Next project · {next.label}</span>
            <strong>
              {next.name} <span aria-hidden="true">→</span>
            </strong>
          </span>
          <span className="next-door">
            <Door project={next} />
          </span>
        </Link>
      </main>
    </div>
  );
}
