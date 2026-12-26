import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const hosted = process.env.PORTFOLIO_BACKEND === 'hosted';
export const adminOrigin = hosted ? process.env.PORTFOLIO_ADMIN_ORIGIN || '' : '';
const privatePreview = adminOrigin === 'http://localhost:3031';
export const cookieName = hosted ? 'ss_hosted_owner' : 'ss_portfolio_admin';
export const ttl = 3600;
export const cookieOptions = {
  httpOnly: true,
  secure: hosted,
  sameSite: 'strict' as const,
  path: '/',
};
export function localHost(host: string | null) {
  if (hosted) {
    if (privatePreview) return !process.env.VERCEL && host === 'localhost:3031';
    return (
      !!host && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(adminOrigin) && adminOrigin === 'https://' + host
    );
  }
  return !!host && /^(127\.0\.0\.1|localhost|\[::1\]):(3020|3027)$/.test(host) && !process.env.VERCEL;
}
export function remoteAutomation() {
  return (
    hosted &&
    adminOrigin.startsWith('https://') &&
    process.env.PORTFOLIO_REMOTE_AUTOMATION === 'true' &&
    configured()
  );
}
export function configured() {
  return (
    process.env.PORTFOLIO_ADMIN_ENABLED === 'true' &&
    !!process.env.PORTFOLIO_ADMIN_OWNER_ID &&
    !!process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY &&
    /^[a-f0-9]{64}$/.test(process.env.PORTFOLIO_ADMIN_COOKIE_KEY ?? '') &&
    (hosted
      ? /^[a-z]{20}$/.test(process.env.PORTFOLIO_HOSTED_REF ?? '') &&
        process.env.PORTFOLIO_SUPABASE_URL ===
          'https://' + process.env.PORTFOLIO_HOSTED_REF + '.supabase.co' &&
        process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_') &&
        !!process.env.PORTFOLIO_ADMIN_EMAIL &&
        localHost(adminOrigin.split('://')[1] || null)
      : !process.env.PORTFOLIO_BACKEND &&
        /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.PORTFOLIO_SUPABASE_URL ?? ''))
  );
}
export function database(jwt?: string) {
  return createClient(process.env.PORTFOLIO_SUPABASE_URL!, process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(jwt ? { accessToken: async () => jwt } : {}),
    global: {
      fetch: (url, options) =>
        fetch(url, { ...options, cache: 'no-store', signal: AbortSignal.timeout(12000) }),
    },
  });
}
export type DB = ReturnType<typeof database>;
function key() {
  return Buffer.from(process.env.PORTFOLIO_ADMIN_COOKIE_KEY!, 'hex');
}
// Host-only HttpOnly cookie contains just a short-lived encrypted access token.
// No refresh token is persisted. Supabase and the active session policy must agree.
export function seal(token: string, expires: number) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify({ token, expires })), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url');
}
export function unseal(value: string) {
  const blob = Buffer.from(value, 'base64url');
  const c = createDecipheriv('aes-256-gcm', key(), blob.subarray(0, 12));
  c.setAuthTag(blob.subarray(12, 28));
  const session = JSON.parse(Buffer.concat([c.update(blob.subarray(28)), c.final()]).toString());
  return session.expires > Date.now() / 1000 ? (session as { token: string; expires: number }) : null;
}
export async function validate(token: string) {
  const {
    data: { user },
    error,
  } = await database().auth.getUser(token);
  if (error || !user || user.id !== process.env.PORTFOLIO_ADMIN_OWNER_ID || !user.email_confirmed_at)
    return null;
  const db = database(token);
  const check = await db
    .from('admin_profiles')
    .select('id')
    .eq('id', user.id)
    .eq('enabled', true)
    .maybeSingle();
  if (check.error || check.data?.id !== user.id) return null;
  return { db, id: user.id, email: user.email!, token };
}
export const owner = cache(async () => {
  if (!localHost((await headers()).get('host')) || !configured()) return null;
  try {
    const c = (await cookies()).get(cookieName)?.value;
    const session = c && unseal(c);
    if (!session) return null;
    const identity = await validate(session.token);
    return identity ? { ...identity, expires: session.expires } : null;
  } catch {
    return null;
  }
});
export async function revoke(token: string, scope = 'local') {
  const res = await fetch(process.env.PORTFOLIO_SUPABASE_URL + '/auth/v1/logout?scope=' + scope, {
    method: 'POST',
    cache: 'no-store',
    headers: { apikey: process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY!, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok && res.status !== 401) throw new Error('Could not end session');
}
export function allowedRequest(request: Request) {
  const host = request.headers.get('host');
  return (
    localHost(host) &&
    request.headers.get('origin') === (hosted ? adminOrigin : 'http://' + host) &&
    (!request.headers.has('sec-fetch-site') || request.headers.get('sec-fetch-site') === 'same-origin') &&
    request.headers.get('x-portfolio-admin') === '1'
  );
}
export const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
export function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}
export function failure(error: string, status = 400) {
  return reply({ error }, status);
}
