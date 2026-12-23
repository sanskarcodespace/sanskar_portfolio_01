import { allowedRequest, owner, failure, reply } from '@/lib/portfolio-admin/server';
import { writeIssue, Stale } from '@/lib/portfolio-admin/publish';
import { InputError } from '@/lib/portfolio-admin/mutate';
import { z } from 'zod';

export async function POST(request: Request) {
  if (!allowedRequest(request)) return failure('Request rejected.', 403);
  const account = await owner();
  if (!account) return failure('Sign in again in another tab, then retry.', 401);
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length') || Infinity) > 1200000
  )
    return failure('Use a document smaller than 1.2 MB.', 413);
  try {
    return reply(await writeIssue(account.db, await request.json()));
  } catch (e) {
    if (e instanceof Stale)
      return failure('A newer version was saved in another tab. Your changes are still here.', 409);
    if (e instanceof InputError) return failure(e.message);
    if (e instanceof z.ZodError)
      return failure('Check ' + e.issues[0].path.slice(1).join(' ') + ' and try again.');
    return failure('The journal could not save this change. Retry when connected.', 503);
  }
}
