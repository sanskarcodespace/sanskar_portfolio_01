// Install only the local operator. No changes to Auth users or credentials.
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import {
  readFileSync,
  realpathSync,
  lstatSync,
  renameSync,
  chmodSync,
  copyFileSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { join } from 'node:path';
process.umask(0o077);
const base = join(homedir(), '.sanskar-portfolio-admin');
for (const entry of [base, join(base, 'status.json'), join(base, 'runtime.env')]) {
  const info = lstatSync(entry);
  if (
    process.platform !== 'darwin' ||
    info.isSymbolicLink() ||
    info.uid !== process.getuid() ||
    info.mode & 0o077
  )
    throw Error('A private local Mac installation is required.');
}
const state = JSON.parse(readFileSync(join(base, 'status.json'), 'utf8'));
if (state.linked_project || state.identity?.project_root !== realpathSync(process.cwd()))
  throw Error('Use your local portfolio checkout.');
const tmp = mkdtempSync(join(base, 'install-'));
try {
  const prompt = join(tmp, 'Portfolio Admin'),
    helper = join(tmp, 'verify.mjs');
  execFileSync('/usr/bin/swiftc', ['scripts/PortfolioOwner.swift', '-O', '-o', prompt]);
  chmodSync(prompt, 0o700);
  copyFileSync('scripts/portfolio-admin-verify.mjs', helper);
  chmodSync(helper, 0o600);
  renameSync(prompt, join(base, 'Portfolio Admin'));
  renameSync(helper, join(base, 'verify.mjs'));
  console.log('Installed the local portfolio approval helper.');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
