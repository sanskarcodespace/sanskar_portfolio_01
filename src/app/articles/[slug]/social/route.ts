import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { listArticles } from '@/lib/journal/source';
import { socialArtwork } from '@/lib/journal/seo';

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const issue = (await listArticles()).find((item) => item.slug === slug);
  const headers = {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex',
  };
  if (!issue) return new Response(null, { status: 404, headers });
  const original = ['fit', 'flow', 'qubit'].includes(issue.id) && !issue.cover.design?.generatedCard;
  const artwork = original
    ? await readFile(join(process.cwd(), 'private/journal/cards', issue.id + '.jpg')).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      })
    : null;
  const bytes = artwork ?? await sharp(
    Buffer.from(socialArtwork(issue.seo.ogTitle || issue.title, issue.author, issue.cover.theme)),
  ).jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(bytes), { headers });
}
