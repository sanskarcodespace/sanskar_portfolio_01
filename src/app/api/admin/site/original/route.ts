import { owner, privateHeaders } from '@/lib/portfolio-admin/server';
import { readFile } from 'node:fs/promises';
export async function GET() {
  if (!(await owner())) return new Response(null, { status: 404, headers: privateHeaders });
  const bytes = await readFile('public/Sanskar-Sharma-Resume.pdf');
  return new Response(new Uint8Array(bytes), {
    headers: { ...privateHeaders, 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline' },
  });
}
