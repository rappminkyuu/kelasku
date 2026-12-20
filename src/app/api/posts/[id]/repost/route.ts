import { bad, needUser, ok } from '@/lib/api';
import { recordRepostActivity, removeRepostActivity } from '@/lib/activity';
import { toggleRepost } from '@/lib/mutations';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa posting ulang', 403);
  const result = await toggleRepost('post', params.id, me.id);
  if (!result) return bad('Postingan tidak ditemukan', 404);
  if (result.reposted) await recordRepostActivity(me, params.id);
  else await removeRepostActivity(me.id, params.id);
  return ok(result);
}
