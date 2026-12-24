import { bad, needUser, ok } from '@/lib/api';
import { deleteMessage, replaceMessage } from '@/lib/social';

export const dynamic = 'force-dynamic';

// Hapus pesan { scope: 'me' | 'all' }. 'all' hanya untuk pengirim; 'me' menyembunyikan dari tampilanmu saja.
export async function DELETE(req: Request, { params }: { params: { id: string; mid: string } }) {
  const me = await needUser();
  if (!me || me.role === 'guest') return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const scope = body?.scope === 'all' ? 'all' : body?.scope === 'me' ? 'me' : null;
  if (!scope) return bad('Permintaan tidak valid');
  const r = await deleteMessage(me.id, params.id, params.mid, scope);
  return r.error ? bad(r.error, r.status) : ok();
}

// Ganti isi pesan dengan versi baru { text }. Hanya untuk pengirim.
export async function PATCH(req: Request, { params }: { params: { id: string; mid: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const r = await replaceMessage(me.id, params.id, params.mid, body?.text);
  return r.error ? bad(r.error, r.status) : ok();
}
