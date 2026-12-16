import { notFound } from 'next/navigation';
import { projects } from '@/lib/projects';
import { Door } from '@/components/gallery/Door';
import { BackToWork } from '@/components/gallery/BackToWork';
import { ThemeCord } from '@/components/ThemeCord';
import './project.css';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}
async function projectFor(params: Props['params']) {
  const { slug } = await params;
  return projects.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata({ params }: Props) {
  const project = await projectFor(params);
  return { title: project.name + ' · Sanskar Sharma', description: project.intro };
}

export default async function ProjectPage({ params }: Props) {
  const project = await projectFor(params);
  return (
    <>
      <ThemeCord />
      <main className="project-view">
        <div className="project-frame frame">
          <BackToWork slug={project.slug} />
          <article>
            <div className="project-copy">
              <p className="eyebrow">{project.label}</p>
              <h1 tabIndex={-1}>{project.name}</h1>
              <p className="project-intro">{project.intro}</p>
              <ul aria-label="Technology">
                {project.stack.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <div className="project-actions">
                {'live' in project && (
                  <a className="pill primary" href={project.live} target="_blank" rel="noreferrer">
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
            <div className="project-arch">
              <Door project={project} />
            </div>
          </article>
        </div>
      </main>
    </>
  );
}
