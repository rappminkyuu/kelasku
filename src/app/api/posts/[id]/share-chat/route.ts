import { recordShareActivity } from '@/lib/activity';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { pushChatMessage } from '@/lib/push';
import { openDm, sendMessage } from '@/lib/social';

// Bagikan video/postingan ke 1 atau beberapa obrolan/teman: { chatIds?: string[], userIds?: string[], text?: string }
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membagikan ke pesan', 403);

  const [post] = await sql`
    select id, media_type from posts
    where id = ${params.id} and (expires_at is null or expires_at > ${Date.now()})`;
  if (!post) return bad('Postingan tidak ditemukan', 404);

  const body = await req.json().catch(() => null);
  const rawChats: string[] = Array.isArray(body?.chatIds) ? body.chatIds.filter((x: unknown): x is string => typeof x === 'string') : [];
  const rawUsers: string[] = Array.isArray(body?.userIds) ? body.userIds.filter((x: unknown): x is string => typeof x === 'string') : [];
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 500) : '';

  const targets = new Set<string>(rawChats.slice(0, 20));
  for (const uid of Array.from(new Set<string>(rawUsers)).slice(0, 20)) {
    if (uid === me.id) continue;
    const dmId = await openDm(me.id, uid);
    if (dmId) targets.add(dmId);
  }
  if (!targets.size) return bad('Pilih minimal 1 teman atau grup');

  let sent = 0;
  for (const chatId of targets) {
    const msg = await sendMessage(me.id, chatId, text, null, null, null, null, 'reply', false, params.id);
    if (msg) {
      sent++;
      const pushLabel = msg.text || (post.mediaType === 'video' ? 'Membagikan video' : 'Membagikan postingan');
      await pushChatMessage(me, chatId, pushLabel, null, null);
    }
  }
  if (!sent) return bad('Gagal membagikan ke pesan', 400);
  await recordShareActivity(me, params.id);
  return ok({ sent });
}
