import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { revokePost } from '@/lib/coin-db';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const [p] = await sql`select author_id, media_file from posts where id = ${params.id}`;
  if (!p) return bad('Postingan tidak ditemukan', 404);
  if (me.role !== 'admin' && p.authorId !== me.id) return bad('Bukan postinganmu', 403);
  await sql`delete from posts where id = ${params.id}`;
  await revokePost(params.id).catch((e) => console.error('koin', e));
  await removeUpload(p.mediaFile);
  return ok();
}
