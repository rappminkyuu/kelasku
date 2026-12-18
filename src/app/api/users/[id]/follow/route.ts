import { bad, needUser, ok } from '@/lib/api';
import { pushFollow } from '@/lib/push';
import { toggleFollow } from '@/lib/social';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  if (me.id === params.id) return bad('Tidak bisa mengikuti dirimu sendiri');
  const r = await toggleFollow(me.id, params.id);
  if (!r) return bad('Akun tidak ditemukan', 404);
  if (r.following) await pushFollow(me, params.id);
  return ok(r);
}
