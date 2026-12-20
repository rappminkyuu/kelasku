import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import { sql } from './db';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

/** Id channel notifikasi Android. Dibuat di APK (PushRegistrar) dan dipakai server. */
const CHANNEL = 'kelasku';
const ICON = 'ic_stat_kelasku';

let fcm: Messaging | null | undefined;
/** FIREBASE_SERVICE_ACCOUNT = isi JSON service account (boleh juga dalam base64). Kosong -> push mati, aplikasi tetap jalan. */
function messaging(): Messaging | null {
  if (fcm !== undefined) return fcm;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return (fcm = null);
  try {
    const json = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    if (typeof json.private_key === 'string') json.private_key = json.private_key.replace(/\\n/g, '\n');
    const app = getApps()[0] ?? initializeApp({ credential: cert(json) });
    return (fcm = getMessaging(app));
  } catch (e) {
    console.error('FIREBASE_SERVICE_ACCOUNT tidak valid', e);
    return (fcm = null);
  }
}

const clip = (s: string, n = 120) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

interface Msg {
  title: string;
  body: string;
  /** Halaman yang dibuka saat notifikasi diketuk (path internal). */
  url: string;
  /** Notifikasi dengan tag sama saling menggantikan di tray. */
  tag?: string;
}

/** Kirim ke semua perangkat milik userIds. Tidak pernah melempar error: gagal kirim tidak boleh menggagalkan aksi pengguna. */
export async function notifyUsers(userIds: string[], msg: Msg): Promise<void> {
  try {
    const ids = [...new Set(userIds)].filter(Boolean);
    const fm = ids.length ? messaging() : null;
    if (!fm) return;
    const rows = await sql<Row[]>`select token from push_tokens where user_id in ${sql(ids)}`;
    const tokens = rows.map((r) => r.token as string);
    for (let i = 0; i < tokens.length; i += 500) {
      const batch = tokens.slice(i, i + 500);
      const res = await fm.sendEachForMulticast({
        tokens: batch,
        notification: { title: msg.title, body: msg.body },
        data: { url: msg.url },
        android: {
          priority: 'high',
          ttl: 24 * 60 * 60 * 1000,
          notification: { channelId: CHANNEL, icon: ICON, color: '#000000', ...(msg.tag ? { tag: msg.tag } : {}) },
        },
      });
      const dead = batch.filter((_, j) => {
        const c = res.responses[j]?.error?.code;
        return !!c && DEAD.has(c);
      });
      if (dead.length) await sql`delete from push_tokens where token in ${sql(dead)}`;
    }
  } catch (e) {
    console.error('Kirim push gagal', e);
  }
}

/** Nama penonton tamu selalu disamarkan. */
export const actorName = (me: { name: string; role: string }) => (me.role === 'guest' ? 'Seseorang' : me.name);

/* ───────────── Pemicu ───────────── */

/** Pesan baru di chat pribadi / grup -> semua anggota lain. */
export async function pushChatMessage(
  sender: { id: string; name: string },
  chatId: string,
  text: string,
  media: 'image' | 'video' | 'audio' | null,
  sticker: string | null,
  /** Nama samaran (Identitas Rahasia) yang dipakai di notifikasi grup menggantikan nama asli pengirim. */
  aliasName?: string,
) {
  try {
    const [chat] = await sql<Row[]>`select kind, name from chats where id = ${chatId}`;
    if (!chat) return;
    const members = await sql<Row[]>`select user_id from chat_members where chat_id = ${chatId} and user_id <> ${sender.id}`;
    const what = text ? clip(text) : sticker ? 'Stiker' : media === 'audio' ? 'Pesan suara' : media === 'video' ? 'Video' : 'Foto';
    const group = chat.kind === 'group';
    await notifyUsers(
      members.map((m) => m.userId as string),
      {
        title: group ? String(chat.name) : sender.name,
        body: group ? `${(aliasName ?? sender.name).split(' ')[0]}: ${what}` : what,
        url: `/chat/${chatId}`,
        tag: `chat:${chatId}`,
      },
    );
  } catch (e) {
    console.error('pushChatMessage', e);
  }
}

/** Balasan: ke penulis komentar yang dibalas, atau ke pemilik postingan kalau ini komentar langsung. */
export async function pushReply(actor: { id: string; name: string; role: string }, postId: string, parentId: string | null, text: string) {
  try {
    const [r] = parentId
      ? await sql<Row[]>`select author_id from comments where id = ${parentId} and not guest`
      : await sql<Row[]>`select author_id from posts where id = ${postId}`;
    const owner = r?.authorId as string | undefined;
    if (!owner || owner === actor.id) return;
    await notifyUsers([owner], {
      title: `${actorName(actor)} ${parentId ? 'membalas komentarmu' : 'membalas postinganmu'}`,
      body: clip(text),
      url: `/post/${postId}`,
    });
  } catch (e) {
    console.error('pushReply', e);
  }
}

/** Suka (hanya saat menyukai, bukan saat batal). Pemilik tidak diberi tahu soal sukanya sendiri. */
export async function pushLike(actor: { id: string; name: string; role: string }, kind: 'post' | 'comment' | 'story', targetId: string) {
  try {
    let owner: string | undefined;
    let body = '';
    let url = '/';
    let title = '';
    if (kind === 'post') {
      const [r] = await sql<Row[]>`select author_id, text from posts where id = ${targetId}`;
      owner = r?.authorId; body = clip(r?.text ?? ''); url = `/post/${targetId}`; title = 'menyukai postinganmu';
    } else if (kind === 'comment') {
      const [r] = await sql<Row[]>`select author_id, post_id, text from comments where id = ${targetId} and not guest`;
      owner = r?.authorId; body = clip(r?.text ?? ''); url = `/post/${r?.postId}`; title = 'menyukai komentarmu';
    } else {
      const [r] = await sql<Row[]>`select s.author_id, l.emoji from stories s left join story_likes l on l.story_id = s.id and l.user_id = ${actor.id} where s.id = ${targetId}`;
      owner = r?.authorId; url = `/story/${r?.authorId}`; title = `bereaksi ${r?.emoji ?? '❤️'} di story-mu`;
    }
    if (!owner || owner === actor.id) return;
    await notifyUsers([owner], { title: `${actorName(actor)} ${title}`, body, url, tag: `like:${kind}:${targetId}:${actor.id}` });
  } catch (e) {
    console.error('pushLike', e);
  }
}

/** Pengikut baru. */
export async function pushFollow(actor: { id: string; name: string }, targetId: string) {
  await notifyUsers([targetId], { title: `${actor.name} mulai mengikutimu`, body: 'Ketuk untuk melihat profilnya', url: `/u/${actor.id}`, tag: `follow:${actor.id}` });
}

/** Reaksi emoji di pesanmu (hanya saat dipasang, bukan saat dilepas). */
export async function pushReaction(actor: { id: string; name: string }, chatId: string, messageId: string, emoji: string) {
  try {
    const [m] = await sql<Row[]>`select sender_id, text, sticker, media_type from messages where id = ${messageId} and chat_id = ${chatId} and not system`;
    if (!m || m.senderId === actor.id) return;
    const what = m.text ? clip(m.text, 80) : m.sticker ? 'Stiker' : m.mediaType === 'audio' ? 'Pesan suara' : m.mediaType === 'video' ? 'Video' : 'Foto';
    await notifyUsers([m.senderId as string], { title: `${actor.name} bereaksi ${emoji} ke pesanmu`, body: what, url: `/chat/${chatId}`, tag: `react:${messageId}:${actor.id}` });
  } catch (e) {
    console.error('pushReaction', e);
  }
}
