import { randomUUID } from 'crypto';
import { bad, ok } from '@/lib/api';
import { cleanSticker } from '@/lib/stickers';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { MAX_FILM_COMMENT } from '@/lib/films';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const body = await req.json().catch(() => null);
  let sticker: string | null = null;
  try {
    if (me.role !== 'guest') sticker = await cleanSticker(body?.sticker);
  } catch (e) {
    return bad((e as Error).message);
  }
  const text = sticker ? '' : String(body?.text ?? '').trim().slice(0, MAX_FILM_COMMENT);
  if (!text && !sticker) return bad('Komentar tidak boleh kosong');

  const [f] = await sql`select 1 from films where id = ${params.id}`;
  if (!f) return bad('Film tidak ditemukan', 404);
  await sql`
    insert into film_comments (id, film_id, author_id, guest, text, sticker, created_at)
    values (${randomUUID()}, ${params.id}, ${me.id}, ${me.role === 'guest'}, ${text}, ${sticker}, ${Date.now()})`;
  return ok();
}
