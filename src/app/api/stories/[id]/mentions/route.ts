import { bad, needUser, ok } from '@/lib/api';
import { removeMention, setMentionsHidden } from '@/lib/stories';

// { hidden: boolean } — pemilik menyembunyikan / menampilkan label mention
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (typeof body?.hidden !== 'boolean') return bad('Permintaan tidak valid');
  return (await setMentionsHidden(me.id, params.id, body.hidden)) ? ok() : bad('Hanya pemilik story yang bisa mengubah mention', 403);
}

// { userId } — hapus satu mention (oleh pemilik, atau oleh orang yang disebut)
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (typeof body?.userId !== 'string') return bad('Permintaan tidak valid');
  return (await removeMention(me.id, params.id, body.userId)) ? ok() : bad('Tidak bisa menghapus mention ini', 403);
}