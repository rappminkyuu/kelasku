import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';
import { ensureLive } from '@/lib/live';

// Hapus dokumentasi: pengirim atau admin
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return bad('Tidak ditemukan', 404);
  await ensureLive();
  const [row] = await sql`delete from live_posts where id = ${params.id}
    and (user_id = ${me.id} or ${me.role === 'admin'}) returning media`;
  if (!row) return bad('Tidak ditemukan atau bukan milikmu', 404);
  await removeUpload(row.media?.file);
  return ok();
}
