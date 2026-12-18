import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';

// Hapus film: pemilik atau admin. Komentar dan favoritnya ikut terhapus.
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const [f] = await sql`select author_id, poster_file from films where id = ${params.id}`;
  if (!f) return bad('Film tidak ditemukan', 404);
  if (me.role !== 'admin' && f.authorId !== me.id) return bad('Bukan filmmu', 403);
  await sql`delete from films where id = ${params.id}`;
  await removeUpload(f.posterFile);
  return ok();
}
