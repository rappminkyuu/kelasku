import { bad, needUser, ok } from '@/lib/api';
import { recordFollowActivity, removeFollowActivity } from '@/lib/activity';
import { pushFollow } from '@/lib/push';
import { toggleFollow } from '@/lib/social';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  if (me.id === params.id) return bad('Tidak bisa mengikuti dirimu sendiri');
  const r = await toggleFollow(me.id, params.id);
  if (!r) return bad('Akun tidak ditemukan', 404);
  if (r.following) await Promise.all([pushFollow(me, params.id), recordFollowActivity(me.id, params.id)]);
  else await removeFollowActivity(me.id, params.id);
  return ok(r);
}
