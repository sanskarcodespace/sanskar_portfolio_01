import { hostedSession } from '@/lib/portfolio-admin/hosted';
import { cookies } from 'next/headers';
import { z } from 'zod';
import {
  allowedRequest,
  hosted,
  configured,
  cookieName,
  cookieOptions,
  database,
  failure,
  owner,
  reply,
  revoke,
  seal,
  ttl,
  validate,
} from '@/lib/portfolio-admin/server';
import {
  verifyOwner,
  takeProof,
  discardProof,
  proofName,
  proofSeconds,
} from '@/lib/portfolio-admin/verification';

const email = z.email().max(254);
const mode = z.enum(['setup', 'recover']);
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('login'), email, password: z.string().min(1).max(128) }),
  z.object({
    action: z.literal('verify'),
    mode,
    email,
    method: z.enum(['mac', 'code']),
    match: z
      .string()
      .regex(/^\d{4}$/)
      .optional(),
    code: z
      .string()
      .regex(/^[A-Za-z0-9_-]{24}$/)
      .optional(),
  }),
  z.object({
    action: z.literal('password'),
    mode,
    password: z.string().min(12).max(128),
    confirmation: z.string().max(128),
  }),
  z.object({ action: z.literal('cancel') }),
  z.object({ action: z.literal('logout') }),
]);
const store = globalThis as typeof globalThis & { portfolioAdminAttempts?: number[] };
const invalid = 'Sign-in failed. Check your email and password.';
const expired = 'Verification expired. Verify your identity again.';
const proofOptions = { ...cookieOptions, path: '/api/admin/session' };
export async function POST(request: Request) {
  if (!allowedRequest(request)) return failure('Invalid request.', 403);
  if (!configured()) return failure('Portfolio admin is unavailable on this host.', 503);
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length') || Infinity) > 4096
  )
    return failure('Invalid request.');
  const body = await request.json().catch(() => null);
  if (hosted)
    return hostedSession(body).catch(() => failure('Unable to reach the owner service. Try again.', 503));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return failure('Check the required fields and try again.');
  const data = parsed.data,
    jar = await cookies();
  const proof = jar.get(proofName)?.value;
  function clear() {
    jar.set(proofName, '', { ...proofOptions, maxAge: 0 });
  }
  try {
    if (data.action === 'cancel' || data.action === 'logout') {
      clear();
      await discardProof(proof);
      if (data.action === 'logout') {
        const current = await owner();
        jar.set(cookieName, '', { ...cookieOptions, maxAge: 0 });
        if (current) await revoke(current.token);
      }
      return reply({ ok: true });
    }
    if (data.action !== 'password') {
      const attempts = (store.portfolioAdminAttempts = (store.portfolioAdminAttempts ?? []).filter(
        (n) => Date.now() - n < 60000,
      ));
      if (attempts.length >= 6) return failure('Too many attempts. Wait a minute and try again.', 429);
      attempts.push(Date.now());
      await discardProof(proof);
      clear();
    }
    if (data.action === 'verify') {
      if ((data.method === 'mac' && !data.match) || (data.method === 'code' && !data.code))
        return failure('Choose an available verification method.');
      const id = await verifyOwner(data);
      if (!id)
        return failure(
          data.method === 'mac'
            ? 'Verification was not completed. Check your email address, approve the Mac prompt or use a recovery code.'
            : 'Check your email and one-time code. Codes expire after ten minutes.',
          401,
        );
      if (id === 'exists')
        return failure('Your password is already set. Sign in or choose Forgot password.', 409);
      jar.set(proofName, id, { ...proofOptions, maxAge: proofSeconds });
      return reply({ ok: true });
    }
    let loginEmail: string;
    if (data.action === 'password') {
      if (data.password !== data.confirmation) return failure('Passwords must match.');
      if (Buffer.byteLength(data.password, 'utf8') > 72)
        return failure('Choose a shorter password of up to 72 bytes.');
      const pending = takeProof(proof);
      clear();
      if (!pending) return failure(expired, 401);
      loginEmail = pending.email;
      let changed = false;
      try {
        if (pending.mode !== data.mode || pending.until <= Date.now() || !(await validate(pending.token)))
          return failure(expired, 401);
        const update = await pending.client.auth.updateUser({
          password: data.password,
          data: { portfolio_password_set: true },
        });
        if (update.error)
          return failure('Choose a different password. Verify your identity to try again.', 409);
        changed = true;
      } finally {
        await revoke(pending.token, changed ? 'global' : 'local');
      }
      jar.set(cookieName, '', { ...cookieOptions, maxAge: 0 });
    } else loginEmail = data.email;
    const auth = await database().auth.signInWithPassword({ email: loginEmail, password: data.password });
    const session = auth.data.session;
    if (auth.error || !session)
      return failure(
        data.action === 'password' ? 'Password saved. Sign in with your new password.' : invalid,
        401,
      );
    if (!(await validate(session.access_token))) {
      await revoke(session.access_token);
      return failure(invalid, 401);
    }
    const now = Math.floor(Date.now() / 1000);
    const expires = Math.min(session.expires_at ?? 0, now + ttl);
    if (expires <= now) return failure(invalid, 401);
    jar.set(cookieName, seal(session.access_token, expires), { ...cookieOptions, maxAge: expires - now });
    return reply({ ok: true });
  } catch {
    return failure('The local sign-in service is unavailable. Please try again.', 503);
  }
}
