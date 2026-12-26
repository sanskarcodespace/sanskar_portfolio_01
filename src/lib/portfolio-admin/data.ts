import 'server-only';
import { cache } from 'react';
import { hosted, owner, type DB } from './server';
import type { AdminData } from './types';
export const articleFields =
  'id,design,published_at,scheduled_at,edition_saved_at,slug,title,subtitle,description,theme,featured,volume,author_name,status,reading_minutes,origin_key,category_id,cover_id,social_id,seo_title,seo_description,updated_at,article_tags(tag_id,position)';
export async function allRows<T>(
  read: (start: number, end: number) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + 199);
    if (error || !Array.isArray(data)) throw Error('Unable to load records');
    rows.push(...data);
    if (data.length < 200) return rows;
  }
}
export async function loadPortfolioAdmin(db: DB): Promise<AdminData> {
  const [articles, categories, tags, media, settings, activity] = await Promise.all([
    allRows<AdminData['articles'][number]>((i, j) =>
      db
        .from('articles')
        .select(articleFields)
        .order('updated_at', { ascending: false })
        .order('id')
        .range(i, j),
    ),
    allRows<AdminData['categories'][number]>((i, j) =>
      db
        .from('categories')
        .select('id,name,slug,description,accent,archived_at')
        .order('created_at')
        .order('id')
        .range(i, j),
    ),
    allRows<AdminData['tags'][number]>((i, j) =>
      db.from('tags').select('id,name,archived_at').order('name').range(i, j),
    ),
    allRows<AdminData['media'][number]>((i, j) =>
      db
        .from('media_assets')
        .select('id,filename,alt,caption,public_path,width,height,bytes,archived_at')
        .order('created_at', { ascending: false })
        .order('id')
        .range(i, j),
    ),
    db
      .from('journal_settings')
      .select(
        'author_name,bio,default_category,default_status,photo_id,social_id,journal_title,description,appearance',
      )
      .single(),
    db
      .from('admin_activity')
      .select('created_at,entity,label,action')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);
  if (!settings.data || activity.error) throw Error('Missing portfolio admin configuration');
  for (const a of articles)
    if (a.status === 'scheduled' && a.scheduled_at && Date.parse(a.scheduled_at) <= Date.now())
      a.status = 'published';
  return { hosted, articles, categories, tags, media, settings: settings.data, activity: activity.data };
}
export const journalIdentity = cache(async () => {
  const user = await owner();
  if (!user) return null;
  const { data } = await user.db
    .from('journal_settings')
    .select('author_name,bio,photo_id,journal_title,description,social_id')
    .maybeSingle();
  return data;
});
