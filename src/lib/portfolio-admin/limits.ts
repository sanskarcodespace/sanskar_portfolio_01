import 'server-only';

// Leave room for multipart headers under Vercel's default 4.5 MB request limit.
export function uploadLimitMB() {
  return process.env.VERCEL === '1' ? 4 : 8;
}
