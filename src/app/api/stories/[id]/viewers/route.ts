import { bad, needUser, ok } from '@/lib/api';
import { getViewers } from '@/lib/stories';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const viewers = await getViewers(me.id, params.id);
  return viewers ? ok({ viewers }) : bad('Hanya pemilik story yang bisa melihat ini', 403);
}
