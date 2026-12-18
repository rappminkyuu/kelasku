import { bad, needUser, ok } from '@/lib/api';
import { pushChatMessage } from '@/lib/push';
import { openDm, sendMessage } from '@/lib/social';
import { replyTarget } from '@/lib/stories';

// { text } — balasan masuk ke DM pemilik story.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membalas story', 403);
  const body = await req.json().catch(() => null);
  if (typeof body?.text !== 'string' || !body.text.trim()) return bad('Balasan kosong');
  const owner = await replyTarget(me.id, params.id);
  if (!owner) return bad('Story sudah berakhir', 404);
  const chatId = await openDm(me.id, owner);
  const msg = chatId ? await sendMessage(me.id, chatId, body.text, null, null, null, params.id) : null;
  if (!chatId || !msg) return bad('Balasan tidak terkirim');
  await pushChatMessage(me, chatId, msg.text, null, null);
  return ok({ chatId });
}
