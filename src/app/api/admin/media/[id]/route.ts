import { owner, privateHeaders } from '@/lib/portfolio-admin/server';
import { z } from 'zod';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unavailable = () => new Response(null, { status: 404, headers: privateHeaders });
  const user = await owner();
  const { id } = await params;
  if (!user || !z.uuid().safeParse(id).success) return unavailable();
  try {
    const { data } = await user.db
      .from('media_assets')
      .select('storage_path,public_path')
      .eq('id', id)
      .maybeSingle();
    if (data?.public_path)
      return new Response(null, {
        status: 307,
        headers: { ...privateHeaders, Location: data.public_path },
      });
    if (!data?.storage_path) return unavailable();
    const { data: file } = await user.db.storage.from('journal-private').download(data.storage_path);
    if (!file) return unavailable();
    return new Response(file, {
      headers: {
        ...privateHeaders,
        'Content-Type': 'image/webp',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch {
    return unavailable();
  }
}
