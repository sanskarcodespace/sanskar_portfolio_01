import { allowedRequest, owner, reply, failure } from '@/lib/portfolio-admin/server';
import { searchReady, searchReport } from '@/lib/automation/search-console';

export async function GET() {
  const user = await owner();
  if (!user) return failure('Sign in again.', 401);
  const { data, error } = await user.db
    .from('automation_control')
    .select('topics,researched_at,paused')
    .single();
  if (error) return failure('Research unavailable.', 503);
  return reply({ ...data, connected: searchReady() });
}
export async function POST(req: Request) {
  if (!allowedRequest(req)) return failure('Request rejected.', 403);
  if (!(await owner())) return failure('Sign in again.', 401);
  if (!searchReady()) return failure('Search Console access is disabled.', 403);
  try {
    return reply(await searchReport());
  } catch {
    return failure(
      'Could not fetch Search Console data. Check property access and the read-only token.',
      503,
    );
  }
}
