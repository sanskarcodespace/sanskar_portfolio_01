import { notFound } from 'next/navigation';
import { owner } from '@/lib/portfolio-admin/server';
import About from '../about/page';
import Certificates from '../certificates/page';
import Developer from '../github/page';
import Home from '../page';
import Project from '../projects/[slug]/page';
export const metadata = { robots: { index: false, follow: false } };
export default async function Preview({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; view?: string }>;
}) {
  if (!(await owner())) notFound();
  const { project, view } = await searchParams;
  if (view === 'github') return <Developer />;
  if (view === 'about') return <About />;
  if (view === 'certificates') return <Certificates />;
  return project ? <Project params={Promise.resolve({ slug: project })} /> : <Home />;
}
