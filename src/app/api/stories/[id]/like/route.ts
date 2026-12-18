import { bad, needUser, ok } from '@/lib/api';
import { pushLike } from '@/lib/push';
import { cleanEmoji } from '@/lib/social';
import { reactToStory } from '@/lib/stories';

// { emoji?: string } — tanpa emoji dianggap hati.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa bereaksi di story', 403);
  const body = await req.json().catch(() => null);
  const emoji = cleanEmoji(body?.emoji ?? '❤️');
  if (!emoji) return bad('Emoji tidak valid');
  const r = await reactToStory(me.id, params.id, emoji);
  if (!r) return bad('Story tidak bisa direaksi', 400);
  if (r.reaction) await pushLike(me, 'story', params.id);
  return ok(r);
}
