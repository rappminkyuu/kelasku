import { bad, needUser, ok } from '@/lib/api';
import { removeSticker } from '@/lib/stickers';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return (await removeSticker(me.id, params.id)) ? ok() : bad('Stiker tidak ditemukan', 404);
}
