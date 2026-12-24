import { bad, needUser, ok } from '@/lib/api';
import { isGhost, setGhost } from '@/lib/ghost';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ on: await isGhost(me.id) });
}

// { on: boolean }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (typeof body?.on !== 'boolean') return bad('Data tidak valid');
  await setGhost(me.id, body.on);
  return ok({ on: body.on });
}
