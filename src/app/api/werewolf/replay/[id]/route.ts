import { bad, needUser, ok } from '@/lib/api';
import { getGame } from '@/lib/ww/store';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Login dulu', 401);
  const game = await getGame(params.id, me.id);
  return game ? ok({ game }) : bad('Riwayat tidak ditemukan', 404);
}
