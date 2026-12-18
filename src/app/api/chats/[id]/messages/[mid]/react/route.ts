import { bad, needUser, ok } from '@/lib/api';
import { pushReaction } from '@/lib/push';
import { cleanEmoji, reactToMessage } from '@/lib/social';

// Reaksi emoji { emoji }. Emoji yang sama dengan reaksimu sekarang, atau emoji null = lepas reaksi.
export async function POST(req: Request, { params }: { params: { id: string; mid: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const raw = body?.emoji ?? null;
  const emoji = raw === null ? null : cleanEmoji(raw);
  if (raw !== null && !emoji) return bad('Emoji tidak valid');
  const r = await reactToMessage(me.id, params.id, params.mid, emoji);
  if (!r) return bad('Pesan tidak ditemukan', 404);
  if (r.added) await pushReaction(me, params.id, params.mid, r.added);
  return ok({ reactions: r.reactions });
}
