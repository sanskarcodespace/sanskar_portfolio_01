import 'server-only';
import { createHash } from 'node:crypto';

export function providerEnabled() {
  return process.env.ASK_PROVIDER === 'groq' && !!process.env.GROQ_API_KEY?.trim();
}

// Bounded, expiring counters. Only Vercel's trusted proxy supplies an address.
// Local testing deliberately shares a single bucket even if headers are spoofed.
const counters = new Map<string, { count: number; until: number }>();
export function allowRequest(request: Request, now = Date.now()) {
  const client =
    process.env.VERCEL === '1'
      ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'shared'
      : 'local';
  const id = createHash('sha256')
    .update(String(Math.floor(now / 3600000)) + client)
    .digest('hex');
  const value = counters.get(id);
  if (value && value.until > now) return ++value.count <= 12;
  if (counters.size >= 2048) {
    for (const [key, row] of counters) if (row.until <= now) counters.delete(key);
    if (counters.size >= 2048) return false;
  }
  counters.set(id, { count: 1, until: now + 60000 });
  return true;
}

let minute = -1,
  daily = -1,
  burst = 0,
  used = 0;
export async function allowModel(signal: AbortSignal, limit = 80) {
  const m = Math.floor(Date.now() / 60000),
    d = Math.floor(m / 1440);
  if (minute !== m) {
    minute = m;
    burst = 0;
  }
  if (daily !== d) {
    daily = d;
    used = 0;
  }
  if (burst >= 5 || used >= Math.min(limit, 80)) return false;
  burst++;
  used++;
  // Optional cross-instance budget. No prompt, client identifier or IP leaves here.
  const host = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!host && !token) return true;
  if (!token || !host || !/^https:\/\/[a-z0-9.-]+\.upstash\.io\/?$/i.test(host)) return false;
  const keys = ['ask:minute:' + m, 'ask:day:' + d];
  const response = await fetch(host.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    signal,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(
      keys.flatMap((key, i) => [
        ['INCR', key],
        ['EXPIRE', key, i ? 172800 : 120],
      ]),
    ),
  });
  if (!response.ok) return false;
  const counts = await response.json();
  return (
    Array.isArray(counts) &&
    counts.length === 4 &&
    counts.every((row) => Number.isInteger(row?.result) && row.result >= 1) &&
    counts[0].result <= 5 &&
    counts[2].result <= Math.min(limit, 80)
  );
}
