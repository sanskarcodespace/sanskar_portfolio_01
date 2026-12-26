import { redeem } from '@/lib/portfolio-admin/hosted';
import { adminOrigin, configured, hosted, localHost, privateHeaders } from '@/lib/portfolio-admin/server';

export async function GET(request: Request) {
  if (!hosted || !configured() || !localHost(request.headers.get('host')))
    return new Response(null, { status: 404, headers: privateHeaders });
  const ok = await redeem(new URL(request.url).searchParams.get('code')).catch(() => false);
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      'Referrer-Policy': 'no-referrer',
      Location: adminOrigin + '/admin/login?recover=1&reset=' + (ok ? 'ready' : 'expired'),
    },
  });
}
