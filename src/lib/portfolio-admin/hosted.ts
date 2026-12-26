import 'server-only';
import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import {
  adminOrigin,
  configured,
  cookieName,
  cookieOptions,
  database,
  failure,
  hosted,
  owner,
  reply,
  revoke,
  seal,
  ttl,
  unseal,
  validate,
} from './server';

const otp = z
  .string()
  .regex(/^\d{6}$/)
  .optional();
const email = z.email().max(254);
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), email, password: z.string().min(1).max(128), otp }),
  z.object({ action: z.literal('recover'), email }),
  z.object({
    action: z.literal('password'),
    password: z.string().min(12).max(128),
    confirmation: z.string().max(128),
    otp,
  }),
  z.object({ action: z.literal('enroll') }),
  z.object({ action: z.literal('confirm'), factor: z.uuid(), otp: z.string().regex(/^\d{6}$/) }),
  z.object({ action: z.enum(['cancel', 'logout']) }),
]);
const verifier = 'ss_recovery_browser',
  recovery = 'ss_recovery_session';
const temporary = { ...cookieOptions, path: '/api/admin/session', maxAge: 600 };
const invalid = 'Check your email, password and authenticator code if enabled.';
const expired = 'This reset has expired. Request a new email from this browser.';
type Session = { access_token: string; expires_at?: number; expires_in?: number };

async function auth(path: string, body: object, token?: string, method = 'POST') {
  const response = await fetch(process.env.PORTFOLIO_SUPABASE_URL + '/auth/v1/' + path, {
    method,
    headers: {
      apikey: process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY!,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  return response.ok ? response.json() : null;
}
async function identity(jwt: string) {
  const {
    data: { user },
  } = await database().auth.getUser(jwt);
  return user?.id === process.env.PORTFOLIO_ADMIN_OWNER_ID &&
    user?.email_confirmed_at &&
    user.email?.toLowerCase() === process.env.PORTFOLIO_ADMIN_EMAIL?.toLowerCase()
    ? user
    : null;
}
async function challenge(token: string, factor: string, code: string) {
  const path = 'factors/' + factor + '/';
  const ticket = await auth(path + 'challenge', {}, token);
  if (!ticket?.id) return null;
  return (await auth(path + 'verify', { challenge_id: ticket.id, code }, token)) as Session | null;
}
async function assure(session: Session, code?: string) {
  const user = await identity(session.access_token);
  if (!user) return null;
  const factor = user.factors?.find((f) => f.status === 'verified' && f.factor_type === 'totp');
  if (!factor) return session;
  return code ? challenge(session.access_token, factor.id, code) : null;
}
async function finish(session: Session | null) {
  if (!session?.access_token) return failure(invalid, 401);
  const now = Math.floor(Date.now() / 1000);
  const expires = Math.min(now + ttl, session.expires_at ?? now + (session.expires_in ?? 0));
  if (expires <= now || !(await validate(session.access_token))) {
    await revoke(session.access_token);
    return failure(invalid, 401);
  }
  (await cookies()).set(cookieName, seal(session.access_token, expires), {
    ...cookieOptions,
    maxAge: expires - now,
  });
  return reply({ ok: true });
}
function read(value: string | undefined, kind: string) {
  if (!value) return;
  try {
    const data = unseal(value);
    if (data?.token.startsWith(kind)) return data.token.slice(kind.length);
  } catch {}
}

export async function redeem(code: string | null) {
  const jar = await cookies();
  const key = read(jar.get(verifier)?.value, 'pkce:');
  if (!key || !code || code.length > 512 || !hosted || !configured()) return false;
  jar.set(verifier, '', { ...temporary, maxAge: 0 });
  const session = await auth('token?grant_type=pkce', { auth_code: code, code_verifier: key });
  if (!session?.access_token) return false;
  if (!(await identity(session.access_token))) {
    await revoke(session.access_token);
    return false;
  }
  jar.set(recovery, seal('reset:' + session.access_token, Date.now() / 1000 + 600), temporary);
  return true;
}
const state = globalThis as typeof globalThis & { hostedAttempts?: number[] };
export async function hostedSession(body: unknown) {
  const parsed = input.safeParse(body);
  if (!parsed.success) return failure('Check the required fields and try again.');
  const data = parsed.data,
    jar = await cookies();
  if (data.action === 'logout' || data.action === 'cancel') {
    const reset = read(jar.get(recovery)?.value, 'reset:');
    for (const key of [recovery, verifier]) jar.set(key, '', { ...temporary, maxAge: 0 });
    if (reset) await revoke(reset).catch(() => {});
    if (data.action === 'logout') {
      const current = await owner();
      jar.set(cookieName, '', { ...cookieOptions, maxAge: 0 });
      if (current) await revoke(current.token);
    }
    return reply({ ok: true });
  }
  const now = Date.now();
  const attempts = (state.hostedAttempts = (state.hostedAttempts ?? []).filter((t) => now - t < 60000));
  if (attempts.length >= 8) return failure('Please wait a minute before trying again.', 429);
  attempts.push(now);
  if (data.action === 'recover') {
    if (data.email.toLowerCase() === process.env.PORTFOLIO_ADMIN_EMAIL!.toLowerCase()) {
      const key = randomBytes(48).toString('base64url');
      const sent = await auth(
        'recover?redirect_to=' + encodeURIComponent(adminOrigin + '/api/admin/session/recover'),
        {
          email: data.email,
          code_challenge: createHash('sha256').update(key).digest('base64url'),
          code_challenge_method: 's256',
        },
      );
      if (!sent)
        return failure('Recovery email unavailable. Check delivery settings or try again later.', 503);
      jar.set(verifier, seal('pkce:' + key, now / 1000 + 600), { ...temporary, sameSite: 'lax' });
    }
    return reply({ ok: true });
  }
  if (data.action === 'password') {
    if (data.password !== data.confirmation || Buffer.byteLength(data.password) > 72)
      return failure('Check the password and confirmation.');
    const token = read(jar.get(recovery)?.value, 'reset:');
    if (!token) return failure(expired, 401);
    const session = await assure({ access_token: token }, data.otp);
    if (!session || !(await validate(session.access_token)))
      return failure('Verify your authenticator code or request a new link.', 401);
    const result = await auth('user', { password: data.password }, session.access_token, 'PUT');
    if (!result?.id) return failure('Try a different password or request a new reset link.');
    jar.set(recovery, '', { ...temporary, maxAge: 0 });
    jar.set(cookieName, '', { ...cookieOptions, maxAge: 0 });
    await revoke(session.access_token, 'global');
    return reply({ ok: true });
  }
  if (data.action === 'login') {
    const {
      data: { session },
    } = await database().auth.signInWithPassword({ email: data.email, password: data.password });
    if (!session) return failure(invalid, 401);
    const upgraded = await assure(session, data.otp);
    if (!upgraded) await revoke(session.access_token);
    return finish(upgraded);
  }
  const account = await owner();
  if (!account) return failure('Sign in again.', 401);
  if (data.action === 'confirm') return finish(await challenge(account.token, data.factor, data.otp));
  const user = await identity(account.token);
  if (!user || user.factors?.some((f) => f.status === 'verified'))
    return failure('An authenticator is already enabled or the session expired.');
  for (const f of user.factors ?? [])
    if (f.factor_type === 'totp' && f.status === 'unverified')
      await auth('factors/' + f.id, {}, account.token, 'DELETE');
  const factor = await auth(
    'factors',
    { factor_type: 'totp', issuer: 'Sanskar Sharma Portfolio', friendly_name: 'Portfolio Admin' },
    account.token,
  );
  if (!factor?.totp?.qr_code) return failure('Authenticator setup unavailable.');
  return reply({
    factor: factor.id,
    qr: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(factor.totp.qr_code),
  });
}
