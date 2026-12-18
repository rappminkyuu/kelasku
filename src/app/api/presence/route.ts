import { bad, needUser, ok } from '@/lib/api';
import { touchPresence } from '@/lib/presence';

export const dynamic = 'force-dynamic';

// { online: boolean }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  await touchPresence(me.id, body?.online !== false);
  return ok();
}
