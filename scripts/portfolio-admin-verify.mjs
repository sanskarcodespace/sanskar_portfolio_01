// Local operator process only. No service key enters Next. This program can issue
// a single recovery proof for the bound owner, only after explicit device approval.
import { readFileSync, statSync, fstatSync, unlinkSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { createRequire } from 'node:module';
const dir = homedir() + '/.sanskar-portfolio-admin/';
function consume(code) {
  if (!/^[A-Za-z0-9_-]{24}$/.test(code)) return false;
  const ticket = readFileSync(dir + 'verification', 'utf8');
  const { digest, until } = JSON.parse(ticket);
  if (
    until <= Date.now() ||
    !timingSafeEqual(Buffer.from(digest, 'hex'), createHash('sha256').update(code).digest())
  )
    return false;
  const used = dir + 'consumed-' + randomBytes(10).toString('hex');
  renameSync(dir + 'verification', used);
  try {
    return readFileSync(used, 'utf8') === ticket;
  } finally {
    unlinkSync(used);
  }
}
async function verify() {
  if (process.platform !== 'darwin' || !process.getuid() || !fstatSync(3).isSocket()) throw Error();
  for (const name of ['', 'runtime.env', 'status.json']) {
    const info = statSync(dir + name);
    if (info.uid !== process.getuid() || info.mode & 0o077) throw Error();
  }
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const env = parseEnv(readFileSync(dir + 'runtime.env', 'utf8'));
  const status = JSON.parse(readFileSync(dir + 'status.json', 'utf8'));
  const url = status.env.API_URL;
  if (
    status.linked_project ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(url) ||
    url !== env.PORTFOLIO_SUPABASE_URL ||
    url !== input.url ||
    env.PORTFOLIO_ADMIN_OWNER_ID !== input.owner ||
    !['setup', 'recover'].includes(input.mode)
  )
    throw Error();
  const fromPortfolio = createRequire(status.identity.project_root + '/package.json');
  const { createClient } = fromPortfolio('@supabase/supabase-js');
  const db = createClient(url, status.env.SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
  } = await db.auth.admin.getUserById(env.PORTFOLIO_ADMIN_OWNER_ID);
  if (!user?.email_confirmed_at || user.email.toLowerCase() !== input.email.toLowerCase()) throw Error();
  const { data: profile } = await db
    .from('admin_profiles')
    .select('id')
    .eq('id', user.id)
    .eq('enabled', true)
    .maybeSingle();
  if (!profile) throw Error();
  if (input.method === 'code') {
    if (!consume(input.code)) throw Error();
  } else if (input.method === 'mac' && /^\d{4}$/.test(input.match)) {
    execFileSync(dir + 'Portfolio Admin', [input.mode, input.match], { stdio: 'ignore', timeout: 80000 });
  } else throw Error();
  if (input.mode === 'setup' && user.user_metadata?.portfolio_password_set === true) {
    writeFileSync(3, 'exists');
    return;
  }
  const result = await db.auth.admin.generateLink({ type: 'recovery', email: user.email });
  const token = result.data?.properties?.hashed_token;
  if (!token) throw Error();
  writeFileSync(3, token);
}
verify().catch(() => {
  process.exitCode = 1;
});
