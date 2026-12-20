import { bad, needUser, ok } from '@/lib/api';
import { checkAvatarKey, checkMedia, checkStickerKey } from '@/lib/files';
import { pushChatMessage } from '@/lib/push';
import { editGroup, getChat, markRead, sendMessage } from '@/lib/social';
import { stickerExists } from '@/lib/stickers';

export const dynamic = 'force-dynamic';

// Ambil pesan (dipolling klien). ?after=<createdAt pesan terakhir yang sudah dimiliki>
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const after = Number(new URL(req.url).searchParams.get('after')) || 0;
  const data = await getChat(me.id, params.id, after);
  if (!data) return bad('Percakapan tidak ditemukan', 404);
  await markRead(me.id, params.id);
  return ok(data);
}

// Kirim pesan { text?, media?: { file, w, h }, sticker?, replyTo?: id pesan yang dibalas }
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  let media = null;
  try {
    media = await checkMedia(body?.media, { audio: true });
  } catch (e) {
    return bad((e as Error).message);
  }
  let sticker: string | null = null;
  if (body?.sticker) {
    try {
      sticker = await checkStickerKey(body.sticker);
    } catch (e) {
      return bad((e as Error).message);
    }
    if (!(await stickerExists(sticker))) return bad('Stiker tidak ditemukan');
  }
  const replyTo = typeof body?.replyTo === 'string' ? body.replyTo : null;
  const msg = await sendMessage(me.id, params.id, body?.text, media, sticker, replyTo, null, 'reply', body?.secret === true);
  if (!msg) return bad('Pesan tidak terkirim', 400);
  await pushChatMessage(me, params.id, msg.text, msg.media?.type ?? null, msg.sticker, msg.sender.secret ? msg.sender.name : undefined);
  return ok({ message: msg });
}

// Kelola grup: { op: 'rename' | 'add' | 'remove' | 'leave' | 'avatar', ... }
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (!body || !['rename', 'add', 'remove', 'leave', 'avatar'].includes(body.op)) return bad('Permintaan tidak valid');
  if (body.op === 'avatar') {
    try {
      body.avatar = await checkAvatarKey(body.avatar ?? null);
    } catch (e) {
      return bad((e as Error).message);
    }
  }
  const r = await editGroup(me.id, params.id, body);
  return r.error ? bad(r.error, r.status ?? 400) : ok();
}
