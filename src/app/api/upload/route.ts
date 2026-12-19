import { bad, needUser, ok } from '@/lib/api';
import { MAX_UPLOAD, newKey } from '@/lib/files';
import { presignPut } from '@/lib/r2';

// Minta izin upload langsung ke R2: { type, size } -> { key, uploadUrl }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa mengunggah', 403);
  const body = await req.json().catch(() => null);
  const type = typeof body?.type === 'string' ? body.type : '';
  const size = Number(body?.size);
  // Cuplikan video: kuncinya mengikuti file videonya (abc.mp4 -> abc-thumb.jpg) supaya halaman preview bisa menemukannya.
  const tf = typeof body?.thumbFor === 'string' ? body.thumbFor.match(/^([\w-]+)\.(mp4|webm|mov)$/) : null;
  const key = tf ? (type === 'image/jpeg' ? `${tf[1]}-thumb.jpg` : null) : newKey(type);
  if (!key) return bad('Format tidak didukung. Pakai JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV, atau audio (WebM, M4A, OGG, MP3).');
  if (!Number.isFinite(size) || size <= 0) return bad('Ukuran file tidak valid');
  if (tf && size > 3 * 1024 * 1024) return bad('Cuplikan terlalu besar');
  if (size > MAX_UPLOAD) return bad('File terlalu besar (maks 5 GB)');
  return ok({ key, uploadUrl: await presignPut(key, type, size) });
}
