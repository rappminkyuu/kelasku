import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const [c] = await sql`select author_id from comments where id = ${params.id}`;
  if (!c) return bad('Komentar tidak ditemukan', 404);
  if (me.role !== 'admin' && c.authorId !== me.id) return bad('Bukan komentarmu', 403);
  await sql`delete from comments where id = ${params.id}`; // balasan & posting ulangnya ikut terhapus
  return ok();
}
