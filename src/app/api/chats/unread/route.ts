import { bad, needUser, ok } from '@/lib/api';
import { unreadTotal } from '@/lib/social';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ count: await unreadTotal(me.id) });
}
