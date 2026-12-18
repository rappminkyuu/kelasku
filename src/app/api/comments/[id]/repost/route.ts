import { bad, needUser, ok } from '@/lib/api';
import { toggleRepost } from '@/lib/mutations';

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa posting ulang', 403);
  const result = await toggleRepost('comment', params.id, me.id);
  return result ? ok(result) : bad('Balasan tidak ditemukan', 404);
}
