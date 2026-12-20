import { bad, needAdmin, ok } from '@/lib/api';
import { removeDate } from '@/lib/kelulusan';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needAdmin();
  if (!me) return bad('Hanya admin', 403);
  return (await removeDate(params.id)) ? ok() : bad('Tanggal tidak ditemukan', 404);
}
