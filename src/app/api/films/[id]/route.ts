import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { setCast } from '@/lib/filmCast';
import { MAX_FILM_DESC, MAX_FILM_TITLE } from '@/lib/films';
import { removeUpload } from '@/lib/files';

// Ubah judul/deskripsi: pemilik atau admin. Judul foto Galeri boleh kosong, judul film wajib.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me || me.role === 'guest') return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');

  const [f] = await sql`select author_id, kind from films where id = ${params.id}`;
  if (!f) return bad('Tidak ditemukan', 404);
  if (me.role !== 'admin' && f.authorId !== me.id) return bad('Bukan milikmu', 403);

  const title = String(body.title ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_FILM_TITLE);
  const description = String(body.description ?? '').replace(/\r\n/g, '\n').trim().slice(0, MAX_FILM_DESC);
  if (!title && f.kind === 'film') return bad('Judul wajib diisi');

  await sql`update films set title = ${title}, description = ${description} where id = ${params.id}`;
  if (f.kind === 'film' && Array.isArray(body.cast)) await setCast(params.id, body.cast);
  return ok({ title, description });
}

// Hapus film/foto: pemilik atau admin. Komentar dan favoritnya ikut terhapus.
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const [f] = await sql`select author_id, poster_file, poster_thumb from films where id = ${params.id}`;
  if (!f) return bad('Tidak ditemukan', 404);
  if (me.role !== 'admin' && f.authorId !== me.id) return bad('Bukan milikmu', 403);
  await sql`delete from films where id = ${params.id}`;
  await removeUpload(f.posterFile);
  if (f.posterThumb) await removeUpload(f.posterThumb);
  return ok();
}