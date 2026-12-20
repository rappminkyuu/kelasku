import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { setCast } from '@/lib/filmCast';
import { MAX_FILM_DESC, MAX_FILM_TITLE } from '@/lib/films';
import { checkMedia, removeUpload } from '@/lib/files';
import type { Media } from '@/lib/types';

// Tambah poster film RPL 1: { title, description?, poster: { file, w, h } }
// Poster sudah diunggah klien langsung ke R2 lewat /api/upload.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa menambah kiriman', 403);

  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');
  const title = String(body.title ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_FILM_TITLE);
  const description = String(body.description ?? '').replace(/\r\n/g, '\n').trim().slice(0, MAX_FILM_DESC);
  const kind = body.kind === 'galeri' ? 'galeri' : 'film';
  if (kind === 'galeri' && me.role !== 'admin') return bad('Hanya admin yang bisa menambah foto ke Galeri', 403);
  if (!title && kind === 'film') return bad('Judul wajib diisi');

  let poster: Media | null = null;
  try {
    poster = await checkMedia(body.poster);
  } catch (e) {
    return bad((e as Error).message);
  }
  if (!poster) return bad('Foto wajib diisi');
  if (poster.type !== 'image') {
    await removeUpload(poster.file);
    return bad('Harus berupa foto');
  }

  // Gambar kecil opsional (dibuat klien untuk kisi Galeri). Kalau tidak valid, abaikan saja.
  let thumb: string | null = null;
  if (kind === 'galeri' && body.thumb) {
    try {
      const t = await checkMedia({ file: body.thumb });
      if (t?.type === 'image') thumb = t.file;
    } catch { /* pakai poster asli */ }
  }
  const id = randomUUID();
  try {
    await sql`
      insert into films (id, kind, author_id, title, description, poster_file, poster_w, poster_h, poster_thumb, created_at)
      values (${id}, ${kind}, ${me.id}, ${title}, ${description}, ${poster.file}, ${poster.w ?? null}, ${poster.h ?? null}, ${thumb}, ${Date.now()})`;
  } catch (e) {
    await removeUpload(poster.file);
    throw e;
  }
  if (kind === 'film' && Array.isArray(body.cast)) await setCast(id, body.cast).catch(() => {}); // pemeran opsional
  return ok({ id });
}