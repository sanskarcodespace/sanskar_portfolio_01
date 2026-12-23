import { NextRequest, NextResponse } from 'next/server';
import { siteFor } from '@/lib/site';

export function proxy(request: NextRequest) {
  const { indexable } = siteFor(request.headers.get('host'));
  const headers = new Headers(request.headers);
  const dev = process.env.NODE_ENV === 'development';
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ''),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'" + (dev ? ' ws://localhost:* ws://127.0.0.1:*' : ''),
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self' mailto:",
  ].join('; ');
  // Next reads the request policy to nonce its framework and hydration scripts.
  headers.set('Content-Security-Policy', policy);
  headers.set('x-nonce', nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  const path = request.nextUrl.pathname;
  const admin = path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/admin');
  if (admin || path.startsWith('/articles') || path==='/' || path.startsWith('/projects/')) {
    response.headers.set('Cache-Control','private, no-store, max-age=0');
    response.headers.set('Vary','Cookie');
  }
  if (admin || !indexable || request.nextUrl.pathname.endsWith('.pdf')) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|_next/webpack-hmr|_next/next-devtools).*)'],
};
