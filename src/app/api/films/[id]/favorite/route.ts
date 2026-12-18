import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';

// Jadikan / batalkan film favorit (tampil di tab Film favorit profilmu).
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa memfavoritkan film', 403);

  const [f] = await sql`select 1 from films where id = ${params.id}`;
  if (!f) return bad('Film tidak ditemukan', 404);
  const del = await sql`delete from film_favorites where film_id = ${params.id} and user_id = ${me.id} returning 1`;
  if (!del.length) {
    await sql`insert into film_favorites (film_id, user_id, created_at) values (${params.id}, ${me.id}, ${Date.now()}) on conflict do nothing`;
  }
  const [c] = await sql`select count(*)::int as n from film_favorites where film_id = ${params.id}`;
  return ok({ favorited: !del.length, count: c.n as number });
}
