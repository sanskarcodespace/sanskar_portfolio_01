import { release } from '@/lib/cms/server';
import { privateHeaders } from '@/lib/portfolio-admin/server';
import { readFile } from 'node:fs/promises';
export async function GET() {
  const { site } = await release();
  const r = site.resume[0];
  if (r.file || !/^[a-z0-9][a-z0-9 _-]*\.pdf$/i.test(r.name))
    return new Response(null, { status: 404, headers: privateHeaders });
  const bytes = await readFile('public/Sanskar-Sharma-Resume.pdf');
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...privateHeaders,
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="' + r.name + '"',
    },
  });
}
