import { database, owner, privateHeaders } from '@/lib/portfolio-admin/server';
import sharp from 'sharp';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const missing = () => new Response(null, { status: 404, headers: privateHeaders });
  const { id } = await params;
  if (!/^[a-f0-9]{64}\.(webp|pdf|mp4|webm)$/.test(id)) return missing();
  try {
    const db = (await owner())?.db ?? database();
    const { data } = await db.storage.from('site-private').download(id);
    if (!data) return missing();
    const w = Number(new URL(request.url).searchParams.get('w'));
    const img = id.endsWith('.webp');
    const body =
      img && [240, 400, 704, 1000, 1600].includes(w)
        ? new Uint8Array(
            await sharp(await data.arrayBuffer())
              .resize(w, undefined, { withoutEnlargement: true })
              .webp({ quality: 89 })
              .toBuffer(),
          )
        : data;
    return new Response(body, {
      headers: {
        ...privateHeaders,
        'Content-Type': img
          ? 'image/webp'
          : id.endsWith('.pdf')
            ? 'application/pdf'
            : 'video/' + id.split('.')[1],
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Disposition': 'inline',
      },
    });
  } catch {
    return missing();
  }
}
