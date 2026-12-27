import { revalidatePath } from 'next/cache';
import { uploadLimitMB } from '@/lib/portfolio-admin/limits';
import { allowedRequest, failure, owner, reply } from '@/lib/portfolio-admin/server';
import { change, upload, InputError } from '@/lib/portfolio-admin/mutate';
import { z } from 'zod';
export async function POST(request: Request) {
  if (!allowedRequest(request)) return failure('Request rejected.', 403);
  const user = await owner();
  if (!user) return failure('Your session ended. Sign in again.', 401);
  const type = request.headers.get('content-type') || '';
  const file = type.startsWith('multipart/form-data;');
  if (!file && !type.startsWith('application/json')) return failure('Invalid format.', 415);
  if (Number(request.headers.get('content-length') || Infinity) > (file ? uploadLimitMB() * 1024 * 1024 + 4096 : 32000))
    return failure('This request exceeds the size limit.', 413);
  try {
    const id = file
      ? await upload(user.db, await request.formData())
      : await change(user.db, user.id, await request.json());
    if (file) {
      const { data: asset } = await user.db
        .from('media_assets')
        .select('id,filename,alt,caption,public_path,width,height,bytes,archived_at')
        .eq('id', (id as { id: string }).id)
        .single();
      if (!asset) return failure('Reload your media library to view this image.', 503);
      return reply({ ok: true, id, asset });
    }
    revalidatePath('/articles', 'layout');
    revalidatePath('/');
    revalidatePath('/sitemap.xml');
    return reply({ ok: true, id });
  } catch (e) {
    if (e instanceof InputError) return failure(e.message);
    return failure('Could not save. Check your connection and try again.', 503);
  }
}
export async function GET(request: Request) {
  const user = await owner();
  if (!user) return failure('Session ended.', 401);
  const url = new URL(request.url),
    id = url.searchParams.get('article');
  if (!id) return reply({ expires: user.expires });
  if (!z.uuid().safeParse(id).success) return failure('Invalid issue.');
  const { data, error } = await user.db
    .from('article_revisions')
    .select('id,created_at,snapshot')
    .eq('article_id', id)
    .order('created_at', { ascending: false })
    .limit(25);
  if (error) return failure('Could not load history.', 503);
  return reply(data);
}
