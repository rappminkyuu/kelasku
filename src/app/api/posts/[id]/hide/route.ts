import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

// Admin: sembunyikan / tampilkan lagi sebuah postingan. Menampilkan lagi juga menghapus laporan lamanya.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needAdmin();
  if (!me) return bad('Hanya admin', 403);
  const body = await req.json().catch(() => null);
  const hidden = body?.hidden !== false;
  await ensureExtras();
  const done = await sql`update posts set hidden = ${hidden} where id = ${params.id} returning id`;
  if (!done.length) return bad('Postingan tidak ditemukan', 404);
  if (!hidden) await sql`delete from post_reports where post_id = ${params.id}`;
  return ok({ hidden });
}
