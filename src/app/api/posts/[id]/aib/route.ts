import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

// Tandai / lepas tanda POTO AIB pada foto RANDOM PICTURE. Boleh oleh pemilik foto atau admin.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const aib = body?.aib !== false;
  await ensureExtras();
  const done = me.role === 'admin'
    ? await sql`update posts set aib = ${aib} where id = ${params.id} and space = 'random' returning id`
    : await sql`update posts set aib = ${aib} where id = ${params.id} and space = 'random' and author_id = ${me.id} returning id`;
  if (!done.length) return bad('Foto tidak ditemukan atau bukan milikmu', 404);
  return ok({ aib });
}
