import { bad, needUser, ok } from '@/lib/api';
import { getChannel, getMessages, deleteChannel, editChannel, postMessage, type ChannelOp } from '@/lib/channels';
import { checkAvatarKey, checkMedia } from '@/lib/files';
import { cleanSticker } from '@/lib/stickers';

export const dynamic = 'force-dynamic';

// Ambil info + pesan (dipolling klien). Hanya untuk anggota saluran.
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const [channel, messages] = await Promise.all([getChannel(me.id, params.id), getMessages(me.id, params.id)]);
  if (!channel) return bad('Saluran tidak ditemukan', 404);
  if (!messages) return bad('Kamu belum mengikuti saluran ini', 403);
  return ok({ channel, messages });
}

// Kirim pesan { text?, media?: { file, w, h } }. Khusus admin saluran. Pengirim tidak disimpan (anonim).
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  let media = null;
  try {
    media = await checkMedia(body?.media);
  } catch (e) {
    return bad((e as Error).message);
  }
  let sticker: string | null = null;
  try {
    sticker = await cleanSticker(body?.sticker);
  } catch (e) {
    return bad((e as Error).message);
  }
  const msg = await postMessage(me.id, params.id, body?.text, media, sticker);
  return msg ? ok({ message: msg }) : bad('Pesan tidak terkirim. Hanya admin saluran yang bisa mengirim.', 403);
}

// Kelola: { op: 'follow' | 'unfollow' | 'invite' | 'invite_admin' | 'edit' | 'avatar', ... }
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  if (!body || !['follow', 'unfollow', 'invite', 'invite_admin', 'edit', 'avatar'].includes(body.op)) return bad('Permintaan tidak valid');
  if (body.op === 'avatar') {
    try {
      body.avatar = await checkAvatarKey(body.avatar ?? null);
    } catch (e) {
      return bad((e as Error).message);
    }
  }
  const r = await editChannel(me.id, params.id, body as ChannelOp);
  return r.error ? bad(r.error, r.status ?? 400) : ok();
}

// Hapus saluran beserta semua pesannya.
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return (await deleteChannel(me, params.id)) ? ok() : bad('Tidak bisa menghapus saluran ini', 403);
}
