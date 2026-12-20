import { bad, needUser, ok } from '@/lib/api';
import { removeMessage } from '@/lib/kelulusan';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return (await removeMessage(me, params.id)) ? ok() : bad('Pesan tidak ditemukan atau bukan milikmu', 404);
}
