import { owner, allowedRequest, failure, reply } from '@/lib/portfolio-admin/server';
import { addProfilePages } from '@/lib/cms/defaults';
import { cached, githubState } from '@/lib/github/cache';
import { accountPattern } from '@/lib/github/types';
import { revalidatePath } from 'next/cache';
export const maxDuration = 30;
async function status(manual: boolean) {
  const session = await owner();
  if (!session) return failure('Sign in to manage GitHub.', 401);
  const { data } = await session.db.from('site_workspace').select('draft').single();
  if (!data) return failure('Cannot load the website draft.', 503);
  const page = addProfilePages(data.draft).gitPage[0];
  const login = page.username.toLowerCase();
  if (!accountPattern.test(login)) return failure('Save a valid username first.');
  const previous = await cached(login);
  const state = manual ? await githubState(login, Number(page.interval), true) : previous;
  const snapshot = state?.snapshot;
  if (manual && state?.attempted !== previous?.attempted) {
    revalidatePath('/github');
    revalidatePath('/about');
  }
  return reply({
    login,
    at: snapshot?.at,
    attempted: state?.attempted,
    error: state?.error || '',
    retry: state?.retry,
    calls: state?.calls ?? 0,
    limits: state?.limits ?? {},
    partial: snapshot?.partial ?? [],
    repos: snapshot?.repos.map((r) => r.name) ?? [],
  });
}
export async function GET() {
  return status(false);
}
export async function POST(request: Request) {
  if (!allowedRequest(request)) return failure('Request rejected.', 403);
  return status(true);
}
