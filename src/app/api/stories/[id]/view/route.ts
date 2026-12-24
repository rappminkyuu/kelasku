import { bad, needUser, ok } from '@/lib/api';
import { isGhost } from '@/lib/ghost';
import { markViewed } from '@/lib/stories';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  await markViewed(me.id, params.id, await isGhost(me.id));
  return ok();
}
