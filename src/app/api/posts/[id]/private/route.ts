import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

// Pemilik: jadikan postingan privat / publik lagi. Like tetap tersimpan (dan tetap dihitung di profil); hilang hanya kalau postingannya dihapus.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const priv = body?.private !== false;
  await ensureExtras();
  const done = await sql`update posts set private = ${priv} where id = ${params.id} and author_id = ${me.id} and space = 'feed' returning id`;
  if (!done.length) return bad('Postingan tidak ditemukan atau bukan milikmu', 404);
  return ok({ private: priv });
}
