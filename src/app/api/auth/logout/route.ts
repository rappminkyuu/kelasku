import { ok } from '@/lib/api';
import { clearSession, getMe } from '@/lib/auth';
import { touchPresence } from '@/lib/presence';

export async function POST() {
  const me = await getMe();
  if (me && me.role !== 'guest') await touchPresence(me.id, false);
  clearSession();
  return ok();
}
