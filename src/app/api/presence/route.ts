import { bad, needUser, ok } from '@/lib/api';
import { presenceOf, touchPresence } from '@/lib/presence';

export const dynamic = 'force-dynamic';

// { online: boolean }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  await touchPresence(me.id, body?.online !== false);
  return ok();
}

// ?ids=a,b,c  ->  { [id]: { online, lastSeen } }  (maks 80 akun; tamu tidak bisa melihat)
export async function GET(req: Request) {
  const me = await needUser();
  if (!me || me.role === 'guest') return bad('Belum login', 401);
  const raw = new URL(req.url).searchParams.get('ids') ?? '';
  const ids = [...new Set(raw.split(',').map((s) => s.trim()).filter((s) => /^[\w-]{1,64}$/.test(s)))].slice(0, 80);
  return ok({ users: await presenceOf(ids) });
}
