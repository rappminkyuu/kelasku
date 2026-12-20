import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { removeUpload } from '@/lib/files';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  await ensureExtras();
  const [k] = await sql`select author_id, media_file from kapsul where id = ${params.id}`;
  if (!k) return bad('Kapsul tidak ditemukan', 404);
  if (me.role !== 'admin' && k.authorId !== me.id) return bad('Bukan kapsulmu', 403);
  await sql`delete from kapsul where id = ${params.id}`;
  await removeUpload(k.mediaFile);
  return ok();
}
