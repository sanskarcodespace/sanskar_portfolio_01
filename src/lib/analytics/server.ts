import 'server-only';
import { hosted, configured, localHost } from '@/lib/portfolio-admin/server';
import { siteFor } from '@/lib/site';

export function stream(host: string | null) {
  if (hosted && localHost(host) && host === 'localhost:3031') return null;
  if (!/^[a-f0-9]{64}$/.test(process.env.PORTFOLIO_ANALYTICS_TOKEN ?? '')) return null;
  if (!hosted && localHost(host) && configured()) return 'test';
  if (
    process.env.PORTFOLIO_ANALYTICS_ENABLED === 'true' &&
    siteFor(host).indexable &&
    process.env.PORTFOLIO_SUPABASE_URL?.startsWith('https://') &&
    process.env.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY
  )
    return 'live';
  return null;
}
