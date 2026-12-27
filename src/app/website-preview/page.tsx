import { notFound } from 'next/navigation';
import { owner } from '@/lib/portfolio-admin/server';
import Home from '../page';
import Project from '../projects/[slug]/page';
export const metadata = { robots: { index: false, follow: false } };
export default async function Preview({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  if (!(await owner())) notFound();
  const { project } = await searchParams;
  return project ? <Project params={Promise.resolve({ slug: project })} /> : <Home />;
}
