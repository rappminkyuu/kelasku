import { bad, needUser, ok } from '@/lib/api';
import { buy } from '@/lib/coin-db';

// Beli: { item: 'ocean-frame' | 'ocean-cover' | 'ocean-bundle' }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa belanja', 403);
  const body = await req.json().catch(() => null);
  const res = await buy(me.id, String(body?.item ?? ''));
  return 'error' in res ? bad(res.error, 409) : ok(res);
}
