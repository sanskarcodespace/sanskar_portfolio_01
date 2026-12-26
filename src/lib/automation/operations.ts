import 'server-only';
import { groqRequest } from '@/lib/ask/request';
import type { DB } from '@/lib/portfolio-admin/server';
import { WorkflowError } from './model';
import { gather } from './research';

export async function meter<T>(
  db: DB,
  worker: boolean,
  kind: 'generation' | 'improvement' | 'research',
  run: (ask: typeof groqRequest) => Promise<T>,
) {
  const ticket = await db.rpc('take_editorial_turn', { activity: kind });
  if (ticket.error || !ticket.data)
    throw new WorkflowError('Automation paused or request limit reached. Review usage before retrying.');
  let success = false,
    tokens: number | null = null;
  try {
    const result = await run(async (signal, args) => {
      const response = await groqRequest(signal, args);
      const used = (
        await response
          .clone()
          .json()
          .catch(() => null)
      )?.usage?.total_tokens;
      if (Number.isSafeInteger(used) && used >= 0) tokens = used;
      return response;
    });
    success = true;
    return result;
  } finally {
    const payload = { success, tokens };
    if (worker) await db.rpc('editorial_receipt', { kind: 'event', ref: ticket.data, payload });
    else await db.from('editorial_events').update(payload).eq('id', ticket.data);
  }
}
export async function discover(db: DB, worker: boolean) {
  return meter(db, worker, 'research', () => gather());
}
