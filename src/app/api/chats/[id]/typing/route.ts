import { bad, needUser, ok } from '@/lib/api';
import { setTyping } from '@/lib/presence';

export const dynamic = 'force-dynamic';

// { on: boolean } — hanya berpengaruh kalau kamu anggota chat ini.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  await setTyping(me.id, params.id, body?.on === true, body?.secret === true);
  return ok();
}
