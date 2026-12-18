import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { pushLike } from '@/lib/push';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const [c0] = await sql`select 1 from comments where id = ${params.id}`;
  if (!c0) return bad('Komentar tidak ditemukan', 404);
  const del = await sql`delete from comment_likes where comment_id = ${params.id} and user_id = ${me.id} returning 1`;
  if (!del.length) {
    await sql`insert into comment_likes (comment_id, user_id) values (${params.id}, ${me.id}) on conflict do nothing`;
    await pushLike(me, 'comment', params.id);
  }
  const [c] = await sql`select count(*)::int as n from comment_likes where comment_id = ${params.id}`;
  return ok({ liked: !del.length, count: c.n });
}
