import sharp from 'sharp';
import { articleWidths } from '@/lib/journal/images';
import { publicAccess } from '@/lib/journal/source';
import { privateHeaders } from '@/lib/portfolio-admin/server';
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const missing = () => new Response(null, { status: 404, headers: privateHeaders });
  const { file } = await params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(file))
    return missing();
  try {
    const access = await publicAccess();
    if (!access) return missing();
    const { db } = access;
    const { data } = await db.from('journal_editions').select('id').contains('paths', [file]).limit(1);
    if (!data?.length) return missing();
    const { data: blob } = await db.storage.from('journal-private').download(file);
    if (!blob) return missing();
    const width = Number(new URL(request.url).searchParams.get('w'));
    const image = articleWidths.includes(width)
      ? new Uint8Array(
          await sharp(await blob.arrayBuffer())
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 87 })
            .toBuffer(),
        )
      : blob;
    return new Response(image, {
      headers: {
        ...privateHeaders,
        'Content-Type': 'image/webp',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch {
    return missing();
  }
}
