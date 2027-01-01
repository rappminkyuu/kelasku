import { bad, needUser, ok } from '@/lib/api';
import { deleteInstant, getDetail } from '@/lib/instants';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const detail = await getDetail(me.id, params.id);
  return detail ? ok({ detail }) : bad('Instant tidak ditemukan', 404);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return (await deleteInstant(me, params.id)) ? ok() : bad('Tidak bisa menghapus instant ini', 403);
}
