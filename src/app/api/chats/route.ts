import { bad, needUser, ok } from '@/lib/api';
import { createGroup, listChats, openDm } from '@/lib/social';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ chats: await listChats(me.id) });
}

// Buka pesan pribadi { kind: 'dm', userId } atau buat grup { kind: 'group', name, memberIds }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (body?.kind === 'dm' && typeof body.userId === 'string') {
    const id = await openDm(me.id, body.userId);
    return id ? ok({ id }) : bad('Akun tidak ditemukan', 404);
  }
  if (body?.kind === 'group') {
    const r = await createGroup(me.id, body.name, body.memberIds);
    return r.error ? bad(r.error) : ok({ id: r.id });
  }
  return bad('Permintaan tidak valid');
}
