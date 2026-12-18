import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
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

  const id = randomUUID();
  try {
    await sql`
      insert into films (id, kind, author_id, title, description, poster_file, poster_w, poster_h, created_at)
      values (${id}, ${kind}, ${me.id}, ${title}, ${description}, ${poster.file}, ${poster.w ?? null}, ${poster.h ?? null}, ${Date.now()})`;
  } catch (e) {
    await removeUpload(poster.file);
    throw e;
  }
  return ok({ id });
}