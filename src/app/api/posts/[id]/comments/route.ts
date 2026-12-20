import { randomUUID } from 'crypto';
import { bad, ok } from '@/lib/api';
import { recordCommentActivity } from '@/lib/activity';
import { cleanSticker } from '@/lib/stickers';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { pushReply } from '@/lib/push';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);

  const body = await req.json().catch(() => null);
  let sticker: string | null = null;
  try {
    sticker = await cleanSticker(body?.sticker);
  } catch (e) {
    return bad((e as Error).message);
  }
  const text = sticker ? '' : String(body?.text ?? '').trim().slice(0, 280);
  if (!text && !sticker) return bad('Balasan tidak boleh kosong');
  const parentId = typeof body?.parentId === 'string' ? body.parentId : null;

  const [post] = await sql`select 1 from posts where id = ${params.id}`;
  if (!post) return bad('Postingan tidak ditemukan', 404);
  if (parentId) {
    const [parent] = await sql`select 1 from comments where id = ${parentId} and post_id = ${params.id}`;
    if (!parent) return bad('Balasan yang dituju sudah dihapus', 404);
  }
  const commentId = randomUUID();
  await sql`
    insert into comments (id, post_id, parent_id, author_id, guest, text, sticker, created_at)
    values (${commentId}, ${params.id}, ${parentId}, ${me.id}, ${me.role === 'guest'}, ${text}, ${sticker}, ${Date.now()})`;
  await Promise.all([
    pushReply(me, params.id, parentId, text || 'Stiker'),
    recordCommentActivity(me, params.id, commentId, parentId, text || 'Stiker'),
  ]);
  return ok();
}
