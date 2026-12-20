import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { checkMedia, removeUpload } from '@/lib/files';
import type { Media } from '@/lib/types';

const DAY = 86_400_000;

// Buat kapsul waktu: { text, openDate: 'YYYY-MM-DD' (WIB), media? (satu foto) }. Isinya baru bisa dilihat setelah tanggal buka.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat kapsul', 403);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');
  const text = String(body.text ?? '').trim().slice(0, 1000);

  const date = String(body.openDate ?? '');
  const openAt = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00+07:00`) : NaN;
  const now = Date.now();
  if (!Number.isFinite(openAt) || openAt < now + DAY / 2) return bad('Pilih tanggal buka paling cepat besok');
  if (openAt > now + 5 * 366 * DAY) return bad('Tanggal buka maksimal 5 tahun lagi');

  let media: Media | null = null;
  try {
    media = await checkMedia(body.media);
    if (media && media.type !== 'image') return bad('Kapsul hanya menerima foto');
  } catch (e) {
    return bad((e as Error).message);
  }
  if (!text && !media) return bad('Tulis pesan atau pilih foto untuk kapsulnya');

  await ensureExtras();
  try {
    await sql`insert into kapsul (id, author_id, text, media_file, media_w, media_h, open_at, created_at)
      values (${randomUUID()}, ${me.id}, ${text}, ${media?.file ?? null}, ${media?.w ?? null}, ${media?.h ?? null}, ${openAt}, ${now})`;
  } catch (e) {
    await removeUpload(media?.file);
    throw e;
  }
  return ok();
}
