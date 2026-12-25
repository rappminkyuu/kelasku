import { bad, ok } from '@/lib/api';
import { recordLikeActivity, removeLikeActivity } from '@/lib/activity';
import { getMe } from '@/lib/auth';
import { awardLike } from '@/lib/coin-db';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { pushLike } from '@/lib/push';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  await ensureExtras();
  const [p] = await sql`select 1 from posts where id = ${params.id} and (not private or author_id = ${me.id})`;
  if (!p) return bad('Postingan tidak ditemukan', 404);
  const del = await sql`delete from post_likes where post_id = ${params.id} and user_id = ${me.id} returning 1`;
  if (!del.length) {
    await sql`insert into post_likes (post_id, user_id) values (${params.id}, ${me.id}) on conflict do nothing`;
    // Suka dari tamu tidak dapat koin (akun tamu bisa dibuat tanpa batas).
    if (me.role !== 'guest') await awardLike(params.id, me.id).catch((e) => console.error('koin', e));
    await Promise.all([pushLike(me, 'post', params.id), recordLikeActivity(me, params.id)]);
  } else {
    await removeLikeActivity(me, params.id);
  }
  const [c] = await sql`select count(*)::int as n from post_likes where post_id = ${params.id}`;
  return ok({ liked: !del.length, count: c.n });
}
