import 'server-only';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { uploadLimitMB } from './limits';
import type { DB } from './server';
import { readingTime } from '@/lib/journal/copy';
const uuid = z.uuid();
const text = (max: number, min = 0) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !/[<>\u0000-\u0008]/.test(s));
const slug = text(100, 1).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const tag = z.object({ name: text(40, 1) });
const category = tag.extend({
  name: text(48, 1).refine((s) => !/^(all|saved)$/i.test(s)),
  slug: slug.max(64),
  description: text(300),
  accent: z.string().regex(/^#[a-f\d]{6}$/i),
});
export const draft = z.object({
  title: text(110, 1),
  subtitle: text(200),
  slug,
  description: text(600),
  theme: z.enum(['forest', 'clay', 'ink']),
  category_id: uuid,
  cover_id: uuid.nullable(),
  social_id: uuid.nullable(),
  featured: z.boolean(),
  seo_title: text(180),
  seo_description: text(350),
});
const meta = z.object({ alt: text(240), caption: text(600) });
const settings = z.object({
  author_name: text(80, 1),
  bio: text(600),
  photo_id: uuid.nullable(),
  default_category: uuid.nullable(),
  journal_title: text(90, 1),
  description: text(400),
  social_id: uuid.nullable(),
  appearance: z.enum(['dark', 'light']),
});
const requestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save'),
    id: uuid.optional(),
    copy: uuid.optional(),
    expected: z.iso.datetime({ offset: true }).optional(),
    doc: draft,
    tags: z.array(uuid).max(30),
  }),
  z.object({ action: z.literal('tag'), id: uuid.optional(), doc: tag }),
  z.object({ action: z.literal('category'), id: uuid.optional(), doc: category }),
  z.object({ action: z.literal('media'), id: uuid, doc: meta }),
  z.object({ action: z.literal('settings'), doc: settings }),
  z.object({
    action: z.literal('lifecycle'),
    id: uuid,
    table: z.enum(['categories', 'tags', 'articles', 'media_assets']),
    archive: z.boolean(),
    expected: z.iso.datetime({ offset: true }).optional(),
  }),
]);
export class InputError extends Error {}
export function result<T>({ data, error }: { data: T; error: { code?: string } | null }) {
  if (error?.code === '23505') throw new InputError('This name or slug is already in use.');
  if (error?.code === '23503')
    throw new InputError('This item is in use or archived. Check the linked records.');
  if (error?.code === '40001' || error?.code === 'PGRST116')
    throw new InputError('This record changed. Refresh before trying again.');
  if (error) throw Error('Database operation failed');
  return data;
}
export async function change(db: DB, actor: string, input: unknown) {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success)
    throw new InputError(
      'Check the fields, lengths and slug. Use plain text and lowercase slugs with hyphens.',
    );
  const v = parsed.data;
  if (v.action === 'save') {
    if (v.id && (!v.expected || v.copy)) throw new InputError('Reload this draft.');
    let minutes = 1;
    if (v.id || v.copy) {
      const old = result(
        await db
          .from('articles')
          .select('id,content')
          .eq('id', (v.id || v.copy)!)
          .single(),
      );
      if (!old) throw new InputError('Article unavailable.');
      minutes = readingTime({ id: old.id, description: v.doc.description }, old.content).minutes;
    }
    const doc = { ...v.doc, emphasis: v.doc.title.split(' ').at(-1), reading_minutes: minutes };
    return result(
      await db.rpc('save_draft', {
        doc,
        tag_ids: [...new Set(v.tags)],
        existing_id: v.id ?? null,
        original_id: v.copy ?? null,
        expected: v.expected ?? null,
      }),
    );
  }
  if (v.action === 'settings')
    return result(
      await db.from('journal_settings').update(v.doc).eq('owner_id', actor).select('owner_id').single(),
    );
  if (v.action === 'lifecycle') {
    const patch = {
      archived_at: v.archive ? new Date().toISOString() : null,
      ...(v.table === 'articles' ? { status: v.archive ? 'archived' : 'draft' } : {}),
    };
    const query = db.from(v.table).update(patch).eq('id', v.id);
    if (v.table === 'articles') {
      if (!v.expected) throw new InputError('Refresh this list before changing an article.');
      query.eq('updated_at', v.expected);
    }
    return result(
      await (v.archive ? query.is('archived_at', null) : query.not('archived_at', 'is', null))
        .select('id')
        .single(),
    );
  }
  const table = v.action === 'tag' ? 'tags' : v.action === 'media' ? 'media_assets' : 'categories';
  return result(
    await (
      v.id
        ? db.from(table).update(v.doc).eq('id', v.id)
        : db.from(table).insert([v.doc] as Record<string, string>[])
    )
      .select('id')
      .single(),
  );
}
export async function upload(db: DB, form: FormData) {
  const uploadMB = uploadLimitMB();
  const file = form.get('file'),
    id = form.get('id');
  if (
    !(file instanceof File) ||
    file.size < 1 ||
    file.size > uploadMB * 1024 * 1024 ||
    !/^image\/(webp|jpeg|png|avif)$/.test(file.type)
  )
    throw new InputError(`Choose a WebP, JPEG, PNG or AVIF file up to ${uploadMB} MB.`);
  if (id) {
    if (!uuid.safeParse(id).success) throw new InputError('Invalid image.');
    const old = result(
      await db.from('media_assets').select('public_path,archived_at').eq('id', id).single(),
    );
    if (!old || old.public_path || old.archived_at)
      throw new InputError('Built-in and archived files cannot be replaced.');
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const bad = 'The file content does not match a supported, single-frame image of up to 24 megapixels.';
  const image = sharp(buffer, { limitInputPixels: 24000000, failOn: 'warning' });
  const info = await image.metadata().catch(() => null);
  if (
    !info ||
    (info.pages ?? 1) > 1 ||
    info.format === 'svg' ||
    !['webp', 'jpeg', 'png', 'heif'].includes(info.format) ||
    file.type !== 'image/' + (info.format === 'heif' ? 'avif' : info.format) ||
    (info.format === 'heif' && info.compression !== 'av1')
  )
    throw new InputError(bad);
  const processed = await image
    .rotate()
    .resize(2560, 2560, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 89 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => null);
  if (!processed || processed.data.length > 8 * 1024 * 1024) throw new InputError(bad);
  const storage_path = randomUUID() + '.webp';
  const filename =
    file.name
      .replace(/\.[^.]*$/, '')
      .replace(/[^\p{L}\p{N}_ .-]/gu, '')
      .trim()
      .slice(0, 115) || 'Image';
  const entry = {
    filename: filename + '.webp',
    storage_path,
    width: processed.info.width,
    height: processed.info.height,
    bytes: processed.info.size,
  };
  const { error } = await db.storage
    .from('journal-private')
    .upload(storage_path, processed.data, { contentType: 'image/webp', upsert: false });
  if (error) throw new InputError('Storage could not accept this image.');
  return result(
    await (id ? db.from('media_assets').update(entry).eq('id', id) : db.from('media_assets').insert(entry))
      .select('id')
      .single(),
  );
}
