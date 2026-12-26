import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { owner } from '@/lib/portfolio-admin/server';
import { articleFields, loadPortfolioAdmin } from '@/lib/portfolio-admin/data';
import type { Snapshot } from '@/lib/journal/document';
import { headers } from 'next/headers';
import { siteFor } from '@/lib/site';
import { canonicalTargets } from '@/lib/journal/source';
import { Writer } from '../Writer';

export default async function Write({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ copy?: string; history?: string; preview?: string; quality?: string }>;
}) {
  const user = await owner();
  if (!user) redirect('/admin/login');
  const { id } = await params,
    query = await searchParams;
  const duplicate = query.copy === '1';
  if (id !== 'new' && !z.uuid().safeParse(id).success) notFound();
  const data = await loadPortfolioAdmin(user.db);
  let original: Snapshot | undefined;
  if (id !== 'new') {
    // Fetch the working revision and its metadata together if autosave lands during navigation.
    const { data: snapshot } = await user.db
      .from('articles')
      .select(articleFields + ',content,links')
      .eq('id', id)
      .maybeSingle<Snapshot>();
    if (!snapshot || (!duplicate && snapshot.status === 'archived')) notFound();
    if (
      snapshot.status === 'scheduled' &&
      snapshot.scheduled_at &&
      Date.parse(snapshot.scheduled_at) <= Date.now()
    )
      snapshot.status = 'published';
    original = snapshot;
  }
  const automation =
    original && !duplicate
      ? (
          await user.db
            .from('automation_jobs')
            .select('id,decision,approved_revision')
            .eq('article_id', id)
            .maybeSingle()
        ).data
      : null;
  return (
    <Writer
      qualityMode={query.quality === '1'}
      previewMode={query.preview === '1'}
      automation={automation}
      data={data}
      seoContext={{
        origin: siteFor((await headers()).get('host')).origin,
        targets: await canonicalTargets(),
      }}
      original={original}
      duplicate={duplicate}
      history={query.history === '1' && !duplicate}
    />
  );
}
