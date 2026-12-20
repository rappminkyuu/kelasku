import { bad, needUser, ok } from '@/lib/api';
import { deleteLetter } from '@/lib/apresiasi';

// Hapus surat: boleh oleh pengirim, penerima, atau admin.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  if (!(await deleteLetter(me, params.id))) return bad('Surat tidak ditemukan atau bukan milikmu', 404);
  return ok();
}
