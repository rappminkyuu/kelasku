import { bad, needUser, ok } from '@/lib/api';
import { activityUnread } from '@/lib/activity';
import { unreadTotal } from '@/lib/social';

export const dynamic = 'force-dynamic';

// count = pesan belum dibaca, activity = aktivitas belum dibuka, total = keduanya (bubble di navbar Pesan).
export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const [count, activity] = await Promise.all([unreadTotal(me.id), activityUnread(me.id).catch(() => 0)]);
  return ok({ count, activity, total: count + activity });
}
