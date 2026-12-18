import { bad, needUser, ok } from '@/lib/api';
import { deleteMessage } from '@/lib/channels';

// Hapus satu pesan saluran. Admin mana pun boleh (pengirim memang tidak tercatat).
export async function DELETE(_: Request, { params }: { params: { id: string; mid: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return (await deleteMessage(me.id, params.id, params.mid)) ? ok() : bad('Pesan tidak ditemukan', 404);
}
