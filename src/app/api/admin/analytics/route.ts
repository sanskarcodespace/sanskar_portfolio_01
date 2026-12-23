import { z } from 'zod';
import { owner, reply, failure } from '@/lib/portfolio-admin/server';
import { allRows } from '@/lib/portfolio-admin/data';
import { stream } from '@/lib/analytics/server';
import { distance, shift, todayIST, type Row } from '@/lib/analytics/report';

export async function GET(request: Request) {
  const user = await owner();
  if (!user) return failure('Sign in to view analytics.', 401);
  const parsed = z
    .strictObject({ start: z.iso.date(), end: z.iso.date(), stream: z.enum(['test', 'live']) })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return failure('Choose a valid date range.');
  const { start, end, stream: channel } = parsed.data;
  const today = todayIST(),
    earliest = shift(today, -179);
  if (start < earliest || end > today || start > end)
    return failure('Choose dates within the last 180 days.');
  const prior = shift(start, -distance(start, end) - 1);
  const comparable = prior >= earliest;
  try {
    const rows = await allRows<Row>((i, j) =>
      user.db
        .from('analytics_totals')
        .select('day,hour,metric,label,value')
        .eq('stream', channel)
        .gte('day', comparable ? prior : start)
        .lte('day', end)
        .order('day')
        .order('hour')
        .order('metric')
        .order('label')
        .range(i, j),
    );
    return reply({
      rows,
      start,
      end,
      stream: channel,
      prior,
      comparable,
      enabled: stream(request.headers.get('host')) === channel,
    });
  } catch {
    return failure('Could not load analytics. Check your local database connection.', 503);
  }
}
