import { allowedRequest, failure, owner, reply } from '@/lib/portfolio-admin/server';
import { uploadLimitMB } from '@/lib/portfolio-admin/limits';
import { publish, validateContent, Invalid } from '@/lib/cms/check';
import { storeFile } from '@/lib/cms/upload';
import { addProfilePages, original } from '@/lib/cms/defaults';
import { groups, keys } from '@/lib/cms/model';
import { revalidatePath } from 'next/cache';

export async function GET(req: Request) {
  const account = await owner();
  if (!account) return failure('Sign in to view website content.', 401);
  const db = account.db,
    v = new URL(req.url).searchParams.get('revision');
  if (new URL(req.url).searchParams.has('search')) {
    const { data } = await db.from('site_workspace').select('draft').single();
    const draft = data && addProfilePages(data.draft);
    return reply(
      draft
        ? keys.flatMap((k) =>
            draft[k].map((r: Record<string, string>) => ({
              id: r.id,
              name: r.name || r.title || r.question || groups[k].title,
              route: groups[k].screen,
            })),
          )
        : [],
    );
  }
  if (v) {
    if (!/^\d+$/.test(v)) return failure('Invalid revision.');
    const { data } = await db.from('site_history').select('snapshot').eq('version', Number(v)).single();
    return data ? reply(addProfilePages(data.snapshot)) : failure('Revision unavailable.', 404);
  }
  const [row, files, history, stats] = await Promise.all([
    db.from('site_workspace').select('*').single(),
    db.from('site_files').select('*').order('created_at', { ascending: false }),
    db
      .from('site_history')
      .select('version,action,created_at,sections')
      .order('version', { ascending: false })
      .limit(150),
    db.from('analytics_totals').select('stream,value').eq('metric', 'action').eq('label', 'resume'),
  ]);
  if (!row.data || !files.data || !history.data)
    return failure('Website management is unavailable in this database.', 503);
  return reply({
    ...row.data,
    draft: addProfilePages(row.data.draft),
    published: addProfilePages(row.data.published),
    files: files.data,
    history: history.data,
    downloads: stats.data,
  });
}
let windowStart = 0,
  hits = 0,
  uploads = 0;
export async function POST(req: Request) {
  if (!allowedRequest(req)) return failure('Request rejected.', 403);
  const account = await owner();
  if (!account) return failure('Please sign in again.', 401);
  const db = account.db,
    type = req.headers.get('content-type') || '',
    file = type.startsWith('multipart/form-data;');
  if (Date.now() - windowStart > 60000) {
    windowStart = Date.now();
    hits = uploads = 0;
  }
  if (++hits > 90 || (file && ++uploads > 16))
    return failure('Please wait a minute before trying again.', 429);
  if (!file && !type.startsWith('application/json')) return failure('Use JSON or a file upload.', 415);
  if (
    Number(req.headers.get('content-length') || Infinity) >
    (file ? uploadLimitMB() * 1048576 + 8192 : 950000)
  )
    return failure('Upload or content is too large.', 413);
  try {
    if (file) return reply(await storeFile(db, await req.formData()));
    const { operation, version, content, section, revision } = await req.json();
    if (
      !Number.isSafeInteger(version) ||
      !['draft', 'publish', 'restore', 'cancel', 'reset', 'validate'].includes(operation)
    )
      return failure('Invalid operation.');
    const [{ data: state }, { data: files }] = await Promise.all([
      db.from('site_workspace').select('*').single(),
      db.from('site_files').select('*'),
    ]);
    if (!state || !files) throw Error();
    state.draft = addProfilePages(state.draft);
    state.published = addProfilePages(state.published);
    const conflict = () => failure('A newer version exists. Export your edits before reloading.', 409);
    if (state.version !== version) return conflict();
    if (operation === 'validate') {
      validateContent(state.draft, files, true);
      return reply({ ok: true });
    }
    const publishing = operation === 'publish';
    let changes = operation === 'cancel' ? state.published : publishing ? state.draft : content;
    if (operation === 'reset') {
      changes = { ...state.draft };
      const base = original();
      for (const k of ['theme', 'sections', 'nav']) changes[k] = base[k];
    }
    if (operation === 'restore') {
      if (revision) {
        if (!Number.isSafeInteger(revision)) return failure('Invalid revision.');
        const { data } = await db
          .from('site_history')
          .select('snapshot')
          .eq('version', revision)
          .maybeSingle();
        if (!data) return failure('Revision unavailable.', 404);
        changes = addProfilePages(data.snapshot);
      }
      if (section) {
        if (!keys.includes(section) || !changes?.[section])
          return failure('Choose a section in this backup.');
        changes = { ...state.draft, [section]: changes[section] };
      }
    }
    const contentData = validateContent(changes, files, publishing);
    const { data, error } = await db.rpc('save_site', {
      expected: version,
      changes: contentData,
      release: publishing ? publish(contentData) : null,
      operation,
    });
    if (error) throw Error();
    if (data === -1) return conflict();
    if (publishing) revalidatePath('/', 'layout');
    return reply({
      version: data,
      updated_at: new Date().toISOString(),
      ...(operation !== 'draft' && { draft: contentData }),
    });
  } catch (e) {
    return e instanceof Invalid
      ? failure(e.message)
      : failure('Unable to save. Check the file or database connection.', 503);
  }
}
