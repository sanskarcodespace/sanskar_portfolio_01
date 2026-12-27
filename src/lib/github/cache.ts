import 'server-only';
import { mkdir, readFile, writeFile, rename, stat, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { syncPublic } from './api';
import { accountPattern, day, type State } from './types';

const directory =
  process.env.NETLIFY || process.env.VERCEL
    ? join(tmpdir(), 'ss-github-v1')
    : join(homedir(), '.sanskar-portfolio-admin', 'github-v1');
const pending = new Map<string, Promise<State>>();
const recent = new Map<string, State>();
const hour = 3600000;
export function fresh(state: State | undefined, hours: number, manual: boolean) {
  if (!state) return false;
  if (state.retry > Date.now() || Date.now() - state.attempted < 60000) return true;
  return !manual && !state.error && !!state.snapshot && Date.now() - state.snapshot.at < hours * hour;
}
export async function cached(login: string) {
  if (!accountPattern.test(login)) return;
  try {
    const value = JSON.parse(await readFile(join(directory, login + '.json'), 'utf8')) as State;
    if (value.snapshot && value.snapshot.login !== login) return;
    const memory = recent.get(login);
    return memory && memory.attempted > value.attempted ? memory : value;
  } catch {
    return recent.get(login);
  }
}
async function update(login: string, hours: number, manual: boolean) {
  const prior = await cached(login);
  if (prior && fresh(prior, hours, manual)) return prior;
  const lock = join(directory, login + '.lock');
  let acquired = false;
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const info = await stat(lock).catch(() => null);
    if (info && Date.now() - info.mtimeMs > 45000) await rm(lock, { recursive: true, force: true });
    await mkdir(lock);
    acquired = true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') {
      if (prior?.snapshot) return prior;
      for (let i = 0; i < 42; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const ready = await cached(login);
        if (ready && ready.attempted !== prior?.attempted) return ready;
      }
      return { attempted: Date.now(), calls: 0, limits: {}, error: 'Sync in progress', retry: 0 };
    }
  }
  try {
    const latest = await cached(login);
    if (latest && fresh(latest, hours, manual)) return latest;
    const next = await syncPublic(login, latest);
    recent.set(login, next);
    if (recent.size > 8) recent.delete(recent.keys().next().value!);
    if (acquired) {
      const tmp = join(lock, randomUUID());
      try {
        await writeFile(tmp, JSON.stringify(next), { mode: 0o600 });
        await rename(tmp, join(directory, login + '.json'));
      } catch {
        /* Memory cache remains available on read-only hosts. */
      }
    }
    return next;
  } finally {
    if (acquired) await rm(lock, { recursive: true, force: true }).catch(() => {});
  }
}
export async function githubState(username: string, hours: number, manual = false): Promise<State> {
  const login = username.toLowerCase();
  if (!accountPattern.test(login) || ![6, 8, 12, 24].includes(hours))
    throw Error('Invalid GitHub settings');
  let job = pending.get(login);
  if (!job) {
    job = update(login, hours, manual).finally(() => pending.delete(login));
    pending.set(login, job);
  }
  const value = await job;
  // Suppress very old records when public access cannot be rechecked.
  return value.snapshot && Date.now() - value.snapshot.at > 3 * day
    ? { ...value, snapshot: undefined }
    : value;
}
