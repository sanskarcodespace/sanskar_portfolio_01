import { pageMetadata, PortfolioData } from '@/lib/metadata';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { website } from '@/lib/cms/server';
import { lines, media, repositoryActivity, type Site } from '@/lib/cms/model';
import { Picture, Blocks } from '@/components/SiteContent';
import { permanentRedirect } from 'next/navigation';
import { studies, type Slide } from '@/lib/studies';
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
  const site = await website();
  const project = site.projects.find((p) => p.slug === slug);
  if (project) return project;
  const alias = site.redirects.find((r) => r.from === slug);
  const to = site.projects.find((p) => p.id === alias?.project);
  if (to) permanentRedirect('/projects/' + to.slug);
  notFound();
}
export async function generateMetadata({ params }: Props) {
  const project = await projectFor(params);
  return pageMetadata(project);
}

function walkthrough(site: Site, id: string) {
  if (!Object.hasOwn(studies, id)) return null;
  const source = studies[id as keyof typeof studies];
  const tour = site.tours.find((r) => r.id === id + '--tour');
  function screen(slide: Slide, key: string): Slide {
    const edit = site.slides.find((r) => r.id === id + '--' + key);
    return edit
      ? {
          ...slide,
          label: edit.title,
          alt: edit.alt,
          caption: edit.caption,
          src: media(site, edit.image),
        }
      : slide;
  }
  return {
    walkthrough: tour?.title ?? source.walkthrough,
    note: tour?.note ?? source.note,
    cover: screen(source.cover, 'cover'),
    phone: source.phone && screen(source.phone, 'phone'),
    steps: source.steps.map((s, i) => screen(s, String(i))),
  };
}

export default async function ProjectPage({ params }: Props) {
  const project = await projectFor(params);
  const site = await website(),
    projects = site.projects;
  const { slug, label, name } = project,
    stack = lines(project.stack);
  const original = walkthrough(site, project.id);
  const blocks = site.blocks.filter((b) => b.project === project.id);
  const details = blocks.filter((b) => b.type === 'Detail');
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const slides = original
    ? [
        original.cover,
        ...(original.phone ? [original.phone] : []),
        ...original.steps.filter((s) => s.file !== original.cover.file),
      ]
    : [];
  return (
    <div className="project-view" data-project={project.finish} key={slug}>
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
            <p className="reading">{project.intro}</p>
          </div>
          <div className="study-stack">
            <article className="study-sheet study-lead">
              <div className="lead-copy">
                <p className="study-label">
                  {label} · {project.category}
                </p>
                <h2>{project.headline}</h2>
                <p className="role">{project.role}</p>
                <ul className="tools-used" aria-label="Technology stack">
                  {stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="project-actions">
                  {project.live && (
                    <a className="pill primary" href={project.live} target="_blank" rel="noreferrer">
                      Live website <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  {project.github && (
                    <a
                      className={'pill ' + (project.live ? 'secondary' : 'primary')}
                      href={project.github}
                      target="_blank"
                      rel="noreferrer"
                    >
                      GitHub <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>
              <div className="device-pair">
                {project.thumbnail ? (
                  <Picture site={site} id={project.thumbnail} caption={name} />
                ) : (
                  original && <Preview slide={original.cover} device="laptop" eager />
                )}
                {original?.phone && <Preview slide={original.phone} device="phone" />}
              </div>
            </article>
            <section className="study-sheet study-story" data-reveal>
              <div className="story-visual">
                {original ? (
                  <Preview slide={original.steps[project.id === 'fitsnap' ? 4 : 1]} device="browser" />
                ) : (
                  <Door project={project} />
                )}
              </div>
              <div className="story-copy">
                <h2>The problem</h2>
                <p className="reading">{project.problem}</p>
                <h2>My solution</h2>
                <p className="reading">{project.solution}</p>
                {repositoryActivity(site, project) && (
                  <a className="study-label" href={repositoryActivity(site, project)}>
                    Repository activity ↗
                  </a>
                )}
              </div>
            </section>
          </div>
          {original && (
            <section className="walkthrough" data-reveal>
              <p className="study-label">Interactive walkthrough</p>
              <h2>{original.walkthrough}</h2>
              <Walkthrough steps={original.steps} slug={project.id} note={original.note} />
            </section>
          )}
        </Screens>
        {project.responsibilities && (
          <section className="cms-block">
            <h2>Responsibilities</h2>
            <p>{project.responsibilities}</p>
          </section>
        )}
        {details.length > 0 && (
          <section className="study-build" data-reveal>
            <h2>How I built it</h2>
            <div>
              {details.map(({ title, body: explanation, id }) => (
                <details key={id}>
                  <summary>{title}</summary>
                  <p className="reading">{explanation}</p>
                </details>
              ))}
            </div>
          </section>
        )}
        <Blocks site={site} blocks={blocks} />
        <section className="outcome" data-reveal>
          <h2 className="study-label">Outcome</h2>
          <p>{project.outcome}</p>
          {site.forms.length > 0 && (
            <HireButton project className="pill secondary project-enquiry">
              {project.cta || 'Discuss a similar project'} <span aria-hidden="true">↗</span>
            </HireButton>
          )}
        </section>
        {projects.length > 1 && (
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
        )}
      </main>
    </div>
  );
}
