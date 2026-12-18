import { bad, needUser, ok } from '@/lib/api';
import { createChannel } from '@/lib/channels';

// Buat saluran { name, description? }. Pembuatnya otomatis jadi admin saluran.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat saluran', 403);
  const body = await req.json().catch(() => null);
  const r = await createChannel(me.id, body?.name, body?.description);
  return r.id ? ok({ id: r.id }) : bad(r.error ?? 'Gagal membuat saluran');
}
