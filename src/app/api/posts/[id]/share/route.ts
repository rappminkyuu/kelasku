import { bad, ok } from '@/lib/api';
import { recordShareActivity } from '@/lib/activity';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';

// Catat aktivitas saat pengguna membagikan video/postingan.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);
  const [p] = await sql`select 1 from posts where id = ${params.id}`;
  if (!p) return bad('Postingan tidak ditemukan', 404);
  await recordShareActivity(me, params.id);
  return ok();
}
