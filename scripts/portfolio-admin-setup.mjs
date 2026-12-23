// One-time local provisioning outside the application. The operator must own this machine.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

process.umask(0o077);
const folder = homedir() + '/.sanskar-portfolio-admin/';
async function setup() {
  if ((statSync(folder).mode & 0o077) !== 0 || (statSync(folder + 'status.json').mode & 0o077) !== 0)
    throw Error('Use a private directory and status file.');
  const status = JSON.parse(readFileSync(folder + 'status.json', 'utf8'));
  if (status.linked_project || status.identity?.project_root !== realpathSync(process.cwd()))
    throw Error('Use the local portfolio checkout.');
  const { API_URL, SERVICE_ROLE_KEY, PUBLISHABLE_KEY } = status.env;
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(API_URL) || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY)
    throw Error('Local credentials unavailable.');
  let vars;
  if (process.argv[2] === '--import') {
    vars = parseEnv(readFileSync(folder + 'runtime.env', 'utf8'));
    if (vars.PORTFOLIO_SUPABASE_URL !== API_URL || !vars.PORTFOLIO_ADMIN_OWNER_ID) throw Error('Check the local runtime.');
  } else {
    const email = z.email().parse(process.argv[2]);
    if (existsSync(folder + 'runtime.env') || existsSync('.env.development.local'))
      throw Error('A runtime already exists.');
    const db = createClient(API_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const previous = await db.auth.admin.listUsers({ page: 1, perPage: 1 });
    if (previous.error || previous.data.users.length) throw Error('Use a fresh local stack.');
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: randomBytes(32).toString('hex') + 'Aa8!',
      email_confirm: true,
    });
    if (error || !data.user) throw Error('Owner provisioning failed.');
    const profile = await db.from('admin_profiles').insert({ id: data.user.id });
    if (profile.error) throw Error('Install migrations before setup.');
    vars = {
      PORTFOLIO_ADMIN_ENABLED: 'true',
      PORTFOLIO_ADMIN_OWNER_ID: data.user.id,
      PORTFOLIO_SUPABASE_URL: API_URL,
      PORTFOLIO_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      PORTFOLIO_ADMIN_COOKIE_KEY: randomBytes(32).toString('hex'),
    };
    const text =
      Object.entries(vars)
        .map(([k, v]) => k + '=' + v)
        .join('\n') + '\n';
    for (const name of [folder + 'runtime.env', '.env.development.local'])
      writeFileSync(name, text, { flag: 'wx', mode: 0o600 });
  }
  const result = spawnSync(process.execPath, ['scripts/migrate-journal.mjs'], {
    env: { ...process.env, ...vars, PORTFOLIO_SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY },
    stdio: 'pipe',
  });
  if (result.status !== 0) throw Error('Check local import.');
  console.log(result.stdout.toString().trim());
}
setup().catch(() => {
  console.error(
    'Local setup stopped. Check the private status file, installation steps and existing owner. Never reset a populated stack.',
  );
  process.exitCode = 1;
});
