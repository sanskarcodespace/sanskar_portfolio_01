import 'server-only';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { hosted, database, revoke, validate, type DB } from './server';

type Mode = 'setup' | 'recover';
type Pending = {
  client: DB;
  token: string;
  email: string;
  until: number;
  mode: Mode;
  timer: ReturnType<typeof setTimeout>;
};
const realm = globalThis as typeof globalThis & { ownerProofs?: Map<string, Pending>; macDialog?: boolean };
const pending = (realm.ownerProofs ??= new Map<string, Pending>());
export const proofName = 'ss_password_verification';
export const proofSeconds = 300;

type Verification = { email: string; mode: Mode; method: 'mac' | 'code'; match?: string; code?: string };
// The native operator is installed outside Next. It receives a fixed request on
// stdin and returns a single-use Supabase recovery hash on a private pipe.
function verifyOnDevice(request: Verification) {
  return new Promise<string>((resolve) => {
    const home = homedir();
    const child = spawn(process.execPath, [join(home, '.sanskar-portfolio-admin/verify.mjs')], {
      env: { NODE_ENV: process.env.NODE_ENV, HOME: home, PATH: '/usr/bin:/bin' },
      stdio: ['pipe', 'ignore', 'ignore', 'pipe'],
      timeout: 90000,
    });
    let result = '';
    child.stdio[3]?.on('data', (chunk: Buffer) => {
      if (result.length < 512) result += chunk.toString('utf8');
    });
    child.once('error', () => resolve(''));
    child.once('close', (status) => resolve(status === 0 ? result : ''));
    child.stdin?.on('error', () => resolve(''));
    child.stdin?.end(
      JSON.stringify({
        ...request,
        url: process.env.PORTFOLIO_SUPABASE_URL,
        owner: process.env.PORTFOLIO_ADMIN_OWNER_ID,
      }),
    );
  });
}
export function takeProof(id?: string) {
  if (!id) return;
  const p = pending.get(id);
  if (p) {
    pending.delete(id);
    clearTimeout(p.timer);
  }
  return p;
}
export async function discardProof(id?: string) {
  const p = takeProof(id);
  if (p) await revoke(p.token).catch(() => {});
}
export async function verifyOwner(request: Verification) {
  if (hosted || realm.macDialog || process.platform !== 'darwin') return null;
  realm.macDialog = true;
  try {
    const token_hash = await verifyOnDevice(request);
    if (token_hash === 'exists') return 'exists';
    if (!token_hash) return null;
    const client = database();
    const { data, error } = await client.auth.verifyOtp({ type: 'recovery', token_hash });
    const token = data.session?.access_token;
    if (error || !token) return null;
    const identity = await validate(token);
    if (!identity || identity.email.toLowerCase() !== request.email.toLowerCase()) {
      await revoke(token);
      return null;
    }
    const id = randomBytes(32).toString('base64url');
    const timer = setTimeout(() => void discardProof(id), proofSeconds * 1000);
    timer.unref?.();
    pending.set(id, {
      client,
      token,
      email: identity.email,
      mode: request.mode,
      until: Date.now() + proofSeconds * 1000,
      timer,
    });
    return id;
  } finally {
    realm.macDialog = false;
  }
}
