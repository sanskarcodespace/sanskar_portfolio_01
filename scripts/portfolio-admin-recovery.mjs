// Offline fallback, run by the Mac owner. No Auth token is copied or stored on disk.
import { randomBytes, createHash } from 'node:crypto';
import { writeFileSync, renameSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
try {
  process.umask(0o077);
  const dir = homedir() + '/.sanskar-portfolio-admin/';
  if (statSync(dir).mode & 0o077) throw Error();
  const code = randomBytes(18).toString('base64url');
  const tmp = dir + 'verification-' + randomBytes(8).toString('hex');
  writeFileSync(
    tmp,
    JSON.stringify({ digest: createHash('sha256').update(code).digest('hex'), until: Date.now() + 600000 }),
    { flag: 'wx', mode: 0o600 },
  );
  renameSync(tmp, dir + 'verification');
  execFileSync('/usr/bin/pbcopy', [], { input: code });
  console.log(
    'One-time owner code copied. Paste it into the portfolio form within ten minutes. Clear your clipboard afterwards.',
  );
  execFileSync('/usr/bin/open', ['http://127.0.0.1:3020/admin/login?recover=1&code=1']);
} catch {
  console.error('Local owner verification unavailable. Please check the installation.');
  process.exitCode = 1;
}
