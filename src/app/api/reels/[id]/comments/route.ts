import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { listComments } from '@/lib/queries';

// Daftar komentar satu reel (dipakai panel komentar di halaman Reels)
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);
  return ok({ comments: await listComments(me, params.id) });
}