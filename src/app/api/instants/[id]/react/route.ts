import { bad, needUser, ok } from '@/lib/api';
import { reactInstant } from '@/lib/instants';
import { cleanEmoji } from '@/lib/social';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa bereaksi', 403);
  const body = await req.json().catch(() => null);
  const emoji = cleanEmoji(body?.emoji);
  if (!emoji) return bad('Emoji tidak valid');
  return (await reactInstant(me, params.id, emoji)) ? ok() : bad('Instant sudah berakhir', 404);
}
