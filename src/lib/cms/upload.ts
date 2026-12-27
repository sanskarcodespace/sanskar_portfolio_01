import 'server-only';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { Invalid } from './check';
import type { DB } from '../portfolio-admin/server';
import { uploadLimitMB } from '../portfolio-admin/limits';
async function checkPDF(bytes: Buffer) {
  try {
    const { PDFDocument, PDFName } = await import('pdf-lib');
    if (bytes.toString('ascii', 0, 5) !== '%PDF-' || !bytes.subarray(-1024).includes('%%EOF'))
      throw Error();
    const doc = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
    if (doc.isEncrypted || doc.getPageCount() < 1 || doc.getPageCount() > 50) throw Error();
    for (const page of doc.getPages()) if (!(page.getWidth() > 0 && page.getHeight() > 0)) throw Error();
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      const value = obj instanceof PDFName ? obj.decodeText() : obj.toString();
      if (
        /\/(?:JavaScript|JS|Launch|OpenAction|EmbeddedFile|AA|RichMedia|XFA|SubmitForm)\b|javascript:/i.test(
          value,
        )
      )
        throw Error();
    }
  } catch {
    throw new Invalid('Use a readable, unencrypted PDF with 1–50 pages and no active content.');
  }
}
function video(b: Buffer) {
  if (
    b.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163])) &&
    b.subarray(0, 256).includes('webm') &&
    b.includes(Buffer.from([24, 83, 128, 103]))
  )
    return 'webm';
  if (
    b.toString('ascii', 4, 8) === 'ftyp' &&
    b.includes('moov') &&
    b.includes('mdat') &&
    b.includes('vide')
  )
    return 'mp4';
  throw new Invalid('Choose a valid MP4 or WebM video.');
}
export async function storeFile(db: DB, form: FormData) {
  const file = form.get('file');
  if (!(file instanceof File) || !file.size || file.size > uploadLimitMB() * 1048576)
    throw new Invalid('Choose a file up to ' + uploadLimitMB() + ' MB.');
  const bytes = Buffer.from(await file.arrayBuffer());
  let body: Buffer = bytes,
    kind = 'image',
    ext = 'webp',
    width: number | undefined,
    height: number | undefined;
  if (file.type === 'application/pdf') {
    await checkPDF(bytes);
    kind = ext = 'pdf';
  } else if (['video/mp4', 'video/webm'].includes(file.type)) {
    ext = video(bytes);
    kind = 'video';
  } else {
    try {
      const raw = sharp(bytes, { limitInputPixels: 32000000, failOn: 'error' });
      const meta = await raw.metadata();
      if (
        !['png', 'jpeg', 'webp', 'avif', 'heif'].includes(meta.format || '') ||
        (meta.pages && meta.pages !== 1)
      )
        throw Error();
      const image = raw.autoOrient();
      const crop = form.get('crop');
      if (crop) {
        const v = JSON.parse(String(crop));
        if (!['left', 'top', 'width', 'height'].every((k) => Number.isSafeInteger(v[k]) && v[k] >= 0))
          throw Error();
        image.extract({ left: v.left, top: v.top, width: v.width, height: v.height });
      }
      const size = Number(form.get('size') || 2000);
      if (![400, 800, 1200, 1600, 2000, 2400].includes(size)) throw Error();
      const result = await image
        .resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 91, alphaQuality: 100 })
        .toBuffer({ resolveWithObject: true });
      width = result.info.width;
      height = result.info.height;
      body = result.data;
    } catch {
      throw new Invalid('Use a valid PNG, JPEG, WebP or AVIF image up to 32 MP and check the crop.');
    }
  }
  if (body.length > 8388608) throw new Invalid('Optimised file is too large.');
  const id = createHash('sha256').update(body).digest('hex') + '.' + ext;
  const { data: exists } = await db.from('site_files').select('*').eq('id', id).maybeSingle();
  if (exists) return { file: exists, duplicate: true };
  const { error } = await db.storage
    .from('site-private')
    .upload(id, body, {
      contentType: kind === 'pdf' ? 'application/pdf' : kind + '/' + ext,
      cacheControl: '0',
    });
  if (error && !/already exists/i.test(error.message)) throw Error();
  const record = {
    id,
    kind,
    bytes: body.length,
    width,
    height,
    name: file.name.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(-145) || id,
  };
  const { data } = await db.from('site_files').insert(record).select('*').single();
  if (!data) {
    const { data: existing } = await db.from('site_files').select('*').eq('id', id).single();
    if (!existing) throw Error();
    return { file: existing, duplicate: true };
  }
  return { file: data, duplicate: false };
}
