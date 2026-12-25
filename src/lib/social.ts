import { createHmac, randomUUID } from 'crypto';
import { ensureStories } from './storiesDb';
import { appSecret } from './auth';
import { ensureChatExtras } from './chatExtras';
import { sql } from './db';
import { removeUpload } from './files';
import { GONE, rowMedia, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';
import { ensureHangoutColumn } from './tongkrongan';
import { once } from './once';

let sharedReady: Promise<void> | null = null;
export function ensureSharedPostColumn(): Promise<void> {
  return (sharedReady ??= once('shared-post-1', async () => {
    await sql`alter table messages add column if not exists shared_post_id text references posts(id) on delete set null`;
  }).catch((e) => { sharedReady = null; throw e; }));
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_TEXT = 2000;
export const MAX_GROUP_NAME = 40;
export const MAX_GROUP_MEMBERS = 100;

/* ───────────── Follow ───────────── */

export interface ProfileStats {
  followers: number;
  following: number;
  /** Total suka dari semua postingan dan balasan milik pengguna. */
  likes: number;
  isFollowing: boolean;
  followsMe: boolean;
}

export async function profileStats(meId: string, userId: string): Promise<ProfileStats> {
  const [r] = await sql<Row[]>`
    select
      (select count(*) from follows where followee_id = ${userId})::int as followers,
      (select count(*) from follows where follower_id = ${userId})::int as following,
      ((select count(*) from post_likes l join posts p on p.id = l.post_id where p.author_id = ${userId})
       + (select count(*) from comment_likes l join comments c on c.id = l.comment_id where c.author_id = ${userId} and not c.guest))::int as likes,
      exists(select 1 from follows where follower_id = ${meId} and followee_id = ${userId}) as is_following,
      exists(select 1 from follows where follower_id = ${userId} and followee_id = ${meId}) as follows_me`;
  return r as ProfileStats;
}

export const followingIds = async (meId: string) =>
  (await sql<Row[]>`select followee_id from follows where follower_id = ${meId}`).map((r) => r.followeeId as string);

export async function toggleFollow(meId: string, targetId: string) {
  if (meId === targetId) return null;
  const [t] = await sql`select 1 from users where id = ${targetId}`;
  if (!t) return null;
  const del = await sql`delete from follows where follower_id = ${meId} and followee_id = ${targetId} returning 1`;
  if (!del.length) await sql`insert into follows (follower_id, followee_id, created_at) values (${meId}, ${targetId}, ${Date.now()}) on conflict do nothing`;
  const [c] = await sql`select count(*)::int as n from follows where followee_id = ${targetId}`;
  return { following: !del.length, followers: c.n as number };
}

export interface PersonRow extends PublicUser { following: boolean; isMe: boolean }

export async function listConnections(meId: string, userId: string, kind: 'followers' | 'following'): Promise<PersonRow[]> {
  const [from, to] = kind === 'followers' ? ['follower_id', 'followee_id'] : ['followee_id', 'follower_id'];
  const rows = await sql<Row[]>`
    select ${userCols()},
      exists(select 1 from follows x where x.follower_id = ${meId} and x.followee_id = u.id) as following
    from follows f join users u on u.id = f.${sql(from)}
    where f.${sql(to)} = ${userId}
    order by f.created_at desc`;
  return rows.map((r) => ({ ...rowUser(r), isMe: r.uId === meId, following: r.following }));
}

/* ───────────── Chat ───────────── */

/** Pesan yang dikutip oleh sebuah balasan. */
export interface ReplyRef {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  media: 'image' | 'video' | 'audio' | null;
  sticker: boolean;
  /** Pesan yang dikutip milikmu sendiri. */
  mine: boolean;
  /** Pesan yang dikutip sudah dihapus untuk semua orang. */
  deleted: boolean;
}
export interface ReactionView { emoji: string; count: number; mine: boolean }

export interface MessageView {
  id: string;
  /** Story yang dibalas; media null = story sudah berakhir atau dihapus. */
  story?: {
    id: string;
    /** 'reply' = membalas story, 'mention' = menyebutmu di story. */
    kind: 'reply' | 'mention';
    /** Pemilik story (null kalau story sudah berakhir). */
    ownerId: string | null;
    media: { type: 'image' | 'video'; file: string } | null;
  } | null;
  /** Video/postingan yang dibagikan ke obrolan. */
  sharedPost?: {
    id: string;
    space: 'feed' | 'random';
    text: string;
    authorName: string;
    authorAvatar: string | null;
    media: { type: 'image' | 'video'; file: string } | null;
  } | null;
  /** Pesan yang dibalas (kutipan), kalau ada. */
  replyTo: ReplyRef | null;
  text: string;
  media: Media | null;
  /** Nama file stiker (kalau pesan ini stiker). */
  sticker: string | null;
  system: boolean;
  /** Dihapus untuk semua orang: isi dikosongkan, hanya tersisa penanda. */
  deleted: boolean;
  /** Sudah ditarik dan diganti dengan versi baru. */
  edited?: boolean;
  createdAt: number;
  mine: boolean;
  sender: PublicUser;
}
export interface ChatInfo {
  id: string;
  kind: 'dm' | 'group';
  title: string;
  avatar: string | null;
  creatorId: string;
  members: PublicUser[];
  /** Lawan bicara pada pesan pribadi. */
  other: PublicUser | null;
  /** Ruang tongkrongan: anggota diatur otomatis dari jenis kelamin, tidak bisa diubah manual. */
  locked: boolean;
  /** Identitas Rahasiamu di grup ini (hanya untukmu); null = belum dibuat. */
  myAlias: string | null;
}
export interface Presence {
  /** Status lawan bicara (null di grup). */
  other: { online: boolean; lastSeen: number } | null;
  /** Jumlah anggota yang online, termasuk kamu. */
  onlineCount: number;
  /** Nama anggota lain yang sedang mengetik. */
  typing: string[];
}

export interface ChatSummary {
  online: boolean;
  typing: string | null;
  id: string;
  kind: 'dm' | 'group';
  title: string;
  avatar: string | null;
  other: PublicUser | null;
  memberCount: number;
  preview: string;
  lastAt: number;
  unread: number;
}

const mediaLabel = (m: Media | null) => (m ? (m.type === 'audio' ? 'Pesan suara' : m.type === 'video' ? 'Video' : 'Foto') : '');

export const MAX_ALIAS = 24;

/** Id samaran stabil per (grup, akun); tidak bisa ditebak dari id akun asli karena memakai HMAC rahasia server. */
const pseudoId = (chatId: string, userId: string) =>
  `sx-${createHmac('sha256', appSecret()).update(`${chatId}:${userId}`).digest('hex').slice(0, 12)}`;
const secretUser = (chatId: string, userId: string, alias: string): PublicUser => ({
  id: pseudoId(chatId, userId), role: 'student', name: alias, bio: '', avatar: null, cover: null, username: null, secret: true,
});

/** Kutipan hanya menampilkan isi pesan yang memang boleh dilihat anggota (sejak ia bergabung). */
const replyOf = (r: Row, joinedAt: number, chatId: string, meId: string): ReplyRef | null => {
  if (!r.replyTo) return null;
  const visible = Number(r.rmAt) >= joinedAt;
  const deleted = !!r.rmDeleted;
  const secret = !!r.rmAlias && !!r.rmSender;
  return {
    id: r.replyTo,
    senderId: secret ? pseudoId(chatId, r.rmSender) : r.rmSender ?? '',
    senderName: secret ? r.rmAlias : r.rmName ?? GONE.name,
    text: visible && !deleted ? r.rmText ?? '' : '',
    media: visible && !deleted ? r.rmMedia ?? null : null,
    sticker: visible && !deleted && !!r.rmSticker,
    mine: r.rmSender === meId,
    deleted,
  };
};

const viewMessage = (meId: string, r: Row, joinedAt = 0, chatId = ''): MessageView => {
  const deleted = !!r.deletedAt;
  return {
    id: r.id,
    replyTo: deleted ? null : replyOf(r, joinedAt, chatId, meId),
    story: r.storyId && !deleted
      ? {
          id: r.storyId,
          kind: r.storyKind === 'mention' ? 'mention' : 'reply',
          ownerId: r.storyFile ? r.storyOwner ?? null : null,
          media: r.storyFile ? { type: r.storyType, file: r.storyFile } : null,
        }
      : null,
    sharedPost: r.sharedPostId && r.spId && !deleted
      ? {
          id: r.spId,
          space: r.spSpace === 'random' ? 'random' : 'feed',
          text: r.spSpace === 'random' ? '' : (r.spText ?? ''),
          authorName: r.spSpace === 'random' ? 'Secret' : (r.spAuthorName ?? GONE.name),
          authorAvatar: r.spSpace === 'random' ? null : (r.spAuthorAvatar ?? null),
          media: r.spFile && r.spType ? { type: r.spType, file: r.spFile } : null,
        }
      : null,
    text: deleted ? '' : r.text,
    media: deleted ? null : rowMedia(r),
    sticker: deleted ? null : r.sticker ?? null,
    system: r.system,
    deleted,
    edited: !deleted && !!r.editedAt,
    createdAt: r.createdAt,
    mine: r.senderId === meId,
    sender: r.alias && r.senderId && !r.system ? secretUser(chatId, r.senderId, r.alias) : rowUser(r),
  };
};

function chatInfo(chat: Row, members: PublicUser[], meId: string): ChatInfo {
  const other = chat.kind === 'dm' ? members.find((m) => m.id !== meId) ?? null : null;
  return {
    id: chat.id,
    kind: chat.kind,
    title: chat.kind === 'dm' ? other?.name ?? GONE.name : chat.name,
    avatar: chat.kind === 'group' ? chat.avatar ?? null : null,
    creatorId: chat.creatorId,
    members,
    other,
    locked: !!chat.hangout,
    myAlias: chat.kind === 'group' ? chat.myAlias ?? null : null,
  };
}

export async function listChats(meId: string): Promise<ChatSummary[]> {
  await Promise.all([ensureChatExtras(), ensureSharedPostColumn()]);
  const chats = await sql<Row[]>`
    select c.id, c.kind, c.name, c.avatar, c.creator_id, c.created_at, cm.joined_at, cm.read_at
    from chats c join chat_members cm on cm.chat_id = c.id and cm.user_id = ${meId}`;
  if (!chats.length) return [];
  const ids = chats.map((c) => c.id as string);
  const [members, lasts, unreads, live] = await Promise.all([
    sql<Row[]>`select cm.chat_id, ${userCols()} from chat_members cm join users u on u.id = cm.user_id
               where cm.chat_id in ${sql(ids)} order by cm.joined_at`,
    sql<Row[]>`
      select distinct on (m.chat_id) m.chat_id, m.text, m.system, m.sender_id, m.media_type, m.sticker, m.shared_post_id, m.created_at, m.deleted_at, coalesce(m.alias, u.name) as sender_name
      from messages m
      join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId} and m.created_at >= cm.joined_at
      left join users u on u.id = m.sender_id
      where m.chat_id in ${sql(ids)}
        and not exists (select 1 from message_hidden h where h.message_id = m.id and h.user_id = ${meId})
      order by m.chat_id, m.created_at desc`,
    sql<Row[]>`
      select m.chat_id, count(*)::int as n
      from messages m
      join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId}
      where m.chat_id in ${sql(ids)} and not m.system and m.deleted_at is null and m.sender_id <> ${meId}
        and m.created_at > cm.read_at and m.created_at >= cm.joined_at
      group by m.chat_id`,
    sql<Row[]>`select cm.chat_id, coalesce(cm.typing_as, u.name) as name, u.online_until, cm.typing_until
      from chat_members cm join users u on u.id = cm.user_id
      where cm.chat_id in ${sql(ids)} and u.id <> ${meId}`,
  ]);
  const now = Date.now();
  return chats
    .map((c): ChatSummary => {
      const ms = members.filter((m) => m.chatId === c.id).map(rowUser);
      const info = chatInfo(c, ms, meId);
      const last = lasts.find((l) => l.chatId === c.id);
      let preview = c.kind === 'group' ? 'Grup baru dibuat' : 'Mulai percakapan';
      if (last) {
        const gone = !!last.deletedAt;
        const body = gone
          ? (last.senderId === meId ? 'Kamu menghapus pesan ini' : 'Pesan ini telah dihapus')
          : last.text || (last.sticker ? 'Stiker' : last.sharedPostId ? 'Membagikan kiriman' : mediaLabel(last.mediaType ? { type: last.mediaType, file: '' } : null));
        const who = last.system || gone ? '' : last.senderId === meId ? 'Kamu' : c.kind === 'group' ? String(last.senderName ?? GONE.name).split(' ')[0] : '';
        preview = who ? `${who}: ${body}` : body;
      }
      const here = live.filter((l) => l.chatId === c.id);
      const typer = here.find((l) => l.typingUntil > now);
      return {
        online: c.kind === 'dm' && here.some((l) => l.onlineUntil > now),
        typing: typer ? (c.kind === 'group' ? `${String(typer.name).split(' ')[0]} sedang mengetik…` : 'sedang mengetik…') : null,
        id: c.id, kind: c.kind, title: info.title, avatar: info.avatar, other: info.other, memberCount: ms.length, preview,
        lastAt: last?.createdAt ?? c.createdAt,
        unread: unreads.find((u) => u.chatId === c.id)?.n ?? 0,
      };
    })
    .sort((a, b) => b.lastAt - a.lastAt);
}

export async function unreadTotal(meId: string) {
  await ensureChatExtras();
  const [r] = await sql<Row[]>`
    select count(*)::int as n
    from messages m join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId}
    where not m.system and m.deleted_at is null and m.sender_id <> ${meId} and m.created_at > cm.read_at and m.created_at >= cm.joined_at`;
  return r.n as number;
}

/**
 * Ambil isi chat. `after` = createdAt pesan terakhir yang sudah dimiliki klien;
 * pesan dengan waktu sama ikut dikirim lagi (klien membuang duplikat lewat id).
 */
export async function getChat(meId: string, chatId: string, after = 0) {
  await Promise.all([ensureHangoutColumn(), ensureChatExtras(), ensureSharedPostColumn()]);
  const [chat] = await sql<Row[]>`
    select c.id, c.kind, c.name, c.avatar, c.creator_id, c.hangout, cm.joined_at, cm.alias as my_alias
    from chats c join chat_members cm on cm.chat_id = c.id and cm.user_id = ${meId}
    where c.id = ${chatId}`;
  if (!chat) return null;
  await ensureStories();
  const [members, rows, live] = await Promise.all([
    sql<Row[]>`select ${userCols()} from chat_members cm join users u on u.id = cm.user_id where cm.chat_id = ${chatId} order by cm.joined_at`,
    sql<Row[]>`
      select m.id, m.sender_id, m.text, m.system, m.sticker, m.media_type, m.media_file, m.media_w, m.media_h, m.media_dur, m.media_wave, m.created_at, m.reply_to, m.alias, m.deleted_at, m.edited_at,
        rm.alias as rm_alias, rm.deleted_at as rm_deleted,
        rm.text as rm_text, rm.sticker as rm_sticker, rm.media_type as rm_media, rm.sender_id as rm_sender, rm.created_at as rm_at, ru.name as rm_name,
        m.story_id, m.story_kind, st.author_id as story_owner, st.media_type as story_type, st.media_file as story_file,
        m.shared_post_id, sp.id as sp_id, sp.space as sp_space, sp.text as sp_text, sp.media_type as sp_type, sp.media_file as sp_file, spu.name as sp_author_name, spu.avatar as sp_author_avatar,
        ${userCols()}
      from messages m
      left join users u on u.id = m.sender_id
      left join messages rm on rm.id = m.reply_to
      left join users ru on ru.id = rm.sender_id
      left join stories st on st.id = m.story_id and st.created_at > ${Date.now() - 86_400_000} and st.deleted_at is null
      left join posts sp on sp.id = m.shared_post_id and (sp.expires_at is null or sp.expires_at > ${Date.now()})
      left join users spu on spu.id = sp.author_id
      where m.chat_id = ${chatId} and m.created_at >= ${Math.max(after, chat.joinedAt)}
        and not exists (select 1 from message_hidden h where h.message_id = m.id and h.user_id = ${meId})
      order by m.created_at desc limit 300`,
    sql<Row[]>`select u.id, coalesce(cm.typing_as, u.name) as name, u.last_seen, u.online_until, cm.typing_until
      from chat_members cm join users u on u.id = cm.user_id where cm.chat_id = ${chatId}`,
  ]);
  const now = Date.now();
  const peer = chat.kind === 'dm' ? live.find((l) => l.id !== meId) : null;
  const presence: Presence = {
    other: peer ? { online: peer.onlineUntil > now, lastSeen: peer.lastSeen } : null,
    onlineCount: live.filter((l) => l.id === meId || l.onlineUntil > now).length,
    typing: live.filter((l) => l.id !== meId && l.typingUntil > now).map((l) => l.name as string),
  };
  // Reaksi dikirim untuk semua pesan yang tampil (bukan hanya yang baru), supaya reaksi di pesan lama ikut ter-update lewat polling.
  const reacts = await sql<Row[]>`
    select r.message_id, r.emoji, count(*)::int as n, bool_or(r.user_id = ${meId}) as mine, min(r.created_at) as first_at
    from message_reactions r
    where r.message_id in (
      select id from messages where chat_id = ${chatId} and created_at >= ${chat.joinedAt} order by created_at desc limit 300)
    group by r.message_id, r.emoji
    order by n desc, first_at`;
  // Status pesan lama yang berubah (dihapus untuk semua / disembunyikan olehmu) ikut dikirim tiap polling.
  const [gone, hid, changed] = await Promise.all([
    sql<Row[]>`select id from messages where chat_id = ${chatId} and created_at >= ${chat.joinedAt} and deleted_at is not null order by created_at desc limit 300`,
    sql<Row[]>`select h.message_id from message_hidden h join messages m on m.id = h.message_id
      where h.user_id = ${meId} and m.chat_id = ${chatId} order by m.created_at desc limit 300`,
    sql<Row[]>`select id, text from messages where chat_id = ${chatId} and created_at >= ${chat.joinedAt} and edited_at is not null and deleted_at is null order by edited_at desc limit 300`,
  ]);
  return {
    chat: chatInfo(chat, members.map(rowUser), meId),
    messages: rows.reverse().map((r) => viewMessage(meId, r, chat.joinedAt, chatId)),
    reactions: groupReactions(reacts),
    presence,
    deleted: gone.map((r) => r.id as string),
    hidden: hid.map((r) => r.messageId as string),
    edited: changed.map((r) => ({ id: r.id as string, text: r.text as string })),
  };
}

function groupReactions(rows: Row[]) {
  const out: Record<string, ReactionView[]> = {};
  for (const r of rows) (out[r.messageId] ??= []).push({ emoji: r.emoji, count: r.n, mine: r.mine });
  return out;
}

const segmenter = new Intl.Segmenter();
/** Satu emoji saja (termasuk bendera). Selain itu ditolak. */
export function cleanEmoji(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const e = v.trim();
  if (!e || e.length > 24 || [...segmenter.segment(e)].length !== 1) return null;
  return /^(\p{Extended_Pictographic}|\p{Regional_Indicator}{2})/u.test(e) ? e : null;
}

/**
 * Pasang / ganti / lepas reaksi. emoji null atau sama dengan reaksimu sekarang = lepas.
 * Mengembalikan reaksi terbaru untuk pesan itu, dan `added` (emoji yang baru dipasang, kalau ada).
 */
export async function reactToMessage(meId: string, chatId: string, messageId: string, emoji: string | null) {
  await ensureChatExtras();
  const [m] = await sql<Row[]>`
    select m.id from messages m join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId}
    where m.id = ${messageId} and m.chat_id = ${chatId} and not m.system and m.deleted_at is null and m.created_at >= cm.joined_at`;
  if (!m) return null;
  const [cur] = await sql<Row[]>`select emoji from message_reactions where message_id = ${messageId} and user_id = ${meId}`;
  let added: string | null = null;
  if (!emoji || cur?.emoji === emoji) {
    await sql`delete from message_reactions where message_id = ${messageId} and user_id = ${meId}`;
  } else {
    await sql`
      insert into message_reactions (message_id, user_id, emoji, created_at) values (${messageId}, ${meId}, ${emoji}, ${Date.now()})
      on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = excluded.created_at`;
    added = emoji;
  }
  const rows = await sql<Row[]>`
    select r.message_id, r.emoji, count(*)::int as n, bool_or(r.user_id = ${meId}) as mine, min(r.created_at) as first_at
    from message_reactions r where r.message_id = ${messageId} group by r.message_id, r.emoji order by n desc, first_at`;
  return { reactions: groupReactions(rows)[messageId] ?? [], added };
}

/** Tandai terbaca; hanya menulis kalau memang ada yang belum terbaca. */
export async function markRead(meId: string, chatId: string) {
  await sql`
    update chat_members cm set read_at = ${Date.now()}
    where cm.chat_id = ${chatId} and cm.user_id = ${meId}
      and exists (select 1 from messages m where m.chat_id = cm.chat_id and m.created_at > cm.read_at and m.created_at >= cm.joined_at)`;
}

const cleanText = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, MAX_TEXT) : '');

type Tx = Parameters<Parameters<typeof sql.begin>[1]>[0];

async function pushMessage(tx: Tx, chatId: string, senderId: string, text: string, system = false, media: Media | null = null, sticker: string | null = null, replyTo: string | null = null, alias: string | null = null) {
  await ensureChatExtras();
  const now = Date.now();
  const id = randomUUID();
  await tx`
    insert into messages (id, chat_id, sender_id, text, system, sticker, media_type, media_file, media_w, media_h, media_dur, media_wave, reply_to, alias, created_at)
    values (${id}, ${chatId}, ${senderId}, ${text}, ${system}, ${sticker}, ${media?.type ?? null}, ${media?.file ?? null}, ${media?.w ?? null}, ${media?.h ?? null}, ${media?.dur ?? null}, ${media?.wave ?? null}, ${replyTo}, ${alias}, ${now})`;
  await tx`update chats set updated_at = ${now} where id = ${chatId}`;
  return { id, createdAt: now };
}

export async function sendMessage(meId: string, chatId: string, rawText: unknown, media: Media | null, sticker: string | null = null, replyToId: string | null = null, storyId: string | null = null, storyKind: 'reply' | 'mention' = 'reply', asSecret = false, sharedPostId: string | null = null): Promise<MessageView | null> {
  await Promise.all([ensureChatExtras(), ensureSharedPostColumn()]);
  const text = sticker ? '' : cleanText(rawText);
  if (!text && !media && !sticker && !sharedPostId) return null;
  return sql.begin(async (tx) => {
    const [mem] = await tx<Row[]>`
      select cm.joined_at, cm.alias, c.kind from chat_members cm join chats c on c.id = cm.chat_id
      where cm.chat_id = ${chatId} and cm.user_id = ${meId}`;
    if (!mem) return null;
    // Identitas Rahasia hanya berlaku di grup dan hanya kalau kamu sudah membuatnya.
    const alias: string | null = asSecret && mem.kind === 'group' && mem.alias ? (mem.alias as string) : null;
    // Hanya pesan biasa di chat yang sama, yang memang terlihat olehmu. Kalau tidak valid, kutipan dibuang saja.
    let replyTo: ReplyRef | null = null;
    if (replyToId) {
      const [rm] = await tx<Row[]>`
        select m.id, m.text, m.sticker, m.media_type, m.sender_id, m.alias, u.name
        from messages m left join users u on u.id = m.sender_id
        where m.id = ${replyToId} and m.chat_id = ${chatId} and not m.system and m.deleted_at is null and m.created_at >= ${mem.joinedAt}
          and not exists (select 1 from message_hidden h where h.message_id = m.id and h.user_id = ${meId})`;
      if (rm) {
        replyTo = {
          id: rm.id, senderId: rm.alias ? pseudoId(chatId, rm.senderId) : rm.senderId, senderName: rm.alias ?? rm.name ?? GONE.name,
          text: rm.text, media: rm.mediaType ?? null, sticker: !!rm.sticker, mine: rm.senderId === meId, deleted: false,
        };
      }
    }
    let sharedPost: MessageView['sharedPost'] = null;
    if (sharedPostId) {
      const [sp] = await tx<Row[]>`
        select p.id, p.space, p.text, p.media_type, p.media_file, u.name as author_name, u.avatar as author_avatar
        from posts p left join users u on u.id = p.author_id
        where p.id = ${sharedPostId} and (p.expires_at is null or p.expires_at > ${Date.now()})`;
      if (!sp) return null;
      sharedPost = {
        id: sp.id,
        space: sp.space === 'random' ? 'random' : 'feed',
        text: sp.space === 'random' ? '' : (sp.text ?? ''),
        authorName: sp.space === 'random' ? 'Secret' : (sp.authorName ?? GONE.name),
        authorAvatar: sp.space === 'random' ? null : (sp.authorAvatar ?? null),
        media: sp.mediaFile && sp.mediaType ? { type: sp.mediaType, file: sp.mediaFile } : null,
      };
    }
    const m = await pushMessage(tx, chatId, meId, text, false, sticker ? null : media, sticker, replyTo?.id ?? null, alias);
    if (storyId) await tx`update messages set story_id = ${storyId}, story_kind = ${storyKind} where id = ${m.id}`;
    if (sharedPostId) await tx`update messages set shared_post_id = ${sharedPostId} where id = ${m.id}`;
    await tx`update chat_members set read_at = ${m.createdAt}, typing_until = 0, typing_as = null where chat_id = ${chatId} and user_id = ${meId}`;
    const [u] = await tx<Row[]>`select ${userCols()} from users u where u.id = ${meId}`;
    return {
      id: m.id, replyTo, sharedPost, text, media: sticker ? null : media, sticker, system: false, deleted: false, createdAt: m.createdAt, mine: true,
      sender: alias ? secretUser(chatId, meId, alias) : rowUser(u ?? {}),
    };
  });
}

export async function openDm(meId: string, otherId: string) {
  if (meId === otherId) return null;
  const [u] = await sql`select 1 from users where id = ${otherId}`;
  if (!u) return null;
  const [found] = await sql<Row[]>`
    select c.id from chats c
    where c.kind = 'dm'
      and exists (select 1 from chat_members where chat_id = c.id and user_id = ${meId})
      and exists (select 1 from chat_members where chat_id = c.id and user_id = ${otherId})
    limit 1`;
  if (found) return found.id as string;
  const id = randomUUID();
  const now = Date.now();
  await sql.begin(async (tx) => {
    await tx`insert into chats (id, kind, name, creator_id, created_at, updated_at) values (${id}, 'dm', '', ${meId}, ${now}, ${now})`;
    await tx`insert into chat_members (chat_id, user_id, joined_at, read_at) values (${id}, ${meId}, ${now}, ${now}), (${id}, ${otherId}, ${now}, ${now})`;
  });
  return id;
}

const existingUsers = async (ids: string[], db: typeof sql | Tx = sql) =>
  ids.length ? await (db as typeof sql)<Row[]>`select id, name from users where id in ${(db as typeof sql)(ids)}` : [];
const strings = (v: unknown) => [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])];

export async function createGroup(meId: string, rawName: unknown, memberIds: unknown) {
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, MAX_GROUP_NAME) : '';
  if (!name) return { error: 'Nama grup tidak boleh kosong' } as const;
  const ids = (await existingUsers(strings(memberIds).filter((id) => id !== meId))).map((u) => u.id as string);
  if (ids.length < 1) return { error: 'Pilih minimal satu teman' } as const;
  if (ids.length + 1 > MAX_GROUP_MEMBERS) return { error: `Maksimal ${MAX_GROUP_MEMBERS} anggota` } as const;
  const [me] = await existingUsers([meId]);
  const id = randomUUID();
  const now = Date.now();
  await sql.begin(async (tx) => {
    await tx`insert into chats (id, kind, name, creator_id, created_at, updated_at) values (${id}, 'group', ${name}, ${meId}, ${now}, ${now})`;
    const members = [meId, ...ids].map((userId) => ({ chat_id: id, user_id: userId, joined_at: now, read_at: userId === meId ? now : 0 }));
    await tx`insert into chat_members ${tx(members)}`;
    await pushMessage(tx, id, meId, `${me?.name ?? 'Seseorang'} membuat grup “${name}”`, true);
  });
  return { id } as const;
}

export type GroupOp =
  | { op: 'rename'; name: unknown }
  | { op: 'add'; userIds: unknown }
  | { op: 'remove'; userId: unknown }
  | { op: 'avatar'; avatar: string | null }
  | { op: 'leave' };

type GroupResult = { ok: true; error?: undefined; status?: undefined } | { error: string; status: number; ok?: undefined };

/** Aturan: siapa pun boleh menambah & keluar; hanya pembuat grup yang boleh mengganti nama / mengeluarkan orang. */
export async function editGroup(meId: string, chatId: string, action: GroupOp): Promise<GroupResult> {
  await ensureHangoutColumn();
  const orphanFiles: string[] = [];
  const result = await sql.begin(async (tx): Promise<GroupResult> => {
    const [chat] = await tx<Row[]>`
      select c.id, c.creator_id, c.avatar, c.hangout from chats c join chat_members cm on cm.chat_id = c.id and cm.user_id = ${meId}
      where c.id = ${chatId} and c.kind = 'group' for update of c`;
    if (!chat) return { error: 'Grup tidak ditemukan', status: 404 };
    if (chat.hangout) return { error: 'Anggota tongkrongan diatur otomatis dari jenis kelamin', status: 403 };
    const isOwner = chat.creatorId === meId;
    const [{ name: me }] = await tx<Row[]>`select name from users where id = ${meId}`;
    const nameOf = async (id: string) => (await tx<Row[]>`select name from users where id = ${id}`)[0]?.name ?? GONE.name;

    if (action.op === 'rename') {
      if (!isOwner) return { error: 'Hanya pembuat grup yang bisa mengganti nama', status: 403 };
      const name = typeof action.name === 'string' ? action.name.trim().slice(0, MAX_GROUP_NAME) : '';
      if (!name) return { error: 'Nama grup tidak boleh kosong', status: 400 };
      await tx`update chats set name = ${name} where id = ${chatId}`;
      await pushMessage(tx, chatId, meId, `${me} mengganti nama grup menjadi “${name}”`, true);
      return { ok: true };
    }

    if (action.op === 'avatar') {
      if (!isOwner) return { error: 'Hanya pembuat grup yang bisa mengganti foto', status: 403 };
      await tx`update chats set avatar = ${action.avatar} where id = ${chatId}`;
      if (chat.avatar && chat.avatar !== action.avatar) orphanFiles.push(chat.avatar as string);
      await pushMessage(tx, chatId, meId, action.avatar ? `${me} mengganti foto grup` : `${me} menghapus foto grup`, true);
      return { ok: true };
    }

    if (action.op === 'add') {
      const have = new Set((await tx<Row[]>`select user_id from chat_members where chat_id = ${chatId}`).map((r) => r.userId as string));
      const users = (await existingUsers(strings(action.userIds), tx)).filter((u) => !have.has(u.id));
      if (!users.length) return { error: 'Tidak ada teman yang bisa ditambahkan', status: 400 };
      if (have.size + users.length > MAX_GROUP_MEMBERS) return { error: `Maksimal ${MAX_GROUP_MEMBERS} anggota`, status: 400 };
      // Anggota baru hanya melihat pesan sejak pengumuman "ditambahkan" ini.
      const note = await pushMessage(tx, chatId, meId, `${me} menambahkan ${users.map((u) => u.name).join(', ')}`, true);
      await tx`insert into chat_members ${tx(users.map((u) => ({ chat_id: chatId, user_id: u.id, joined_at: note.createdAt, read_at: note.createdAt })))}`;
      return { ok: true };
    }

    if (action.op === 'remove') {
      const id = typeof action.userId === 'string' ? action.userId : '';
      if (!isOwner) return { error: 'Hanya pembuat grup yang bisa mengeluarkan anggota', status: 403 };
      const [m] = await tx`select 1 from chat_members where chat_id = ${chatId} and user_id = ${id}`;
      if (id === meId || !m) return { error: 'Anggota tidak ditemukan', status: 400 };
      await pushMessage(tx, chatId, meId, `${me} mengeluarkan ${await nameOf(id)}`, true);
      await tx`delete from chat_members where chat_id = ${chatId} and user_id = ${id}`;
      return { ok: true };
    }

    // leave
    await pushMessage(tx, chatId, meId, `${me} keluar dari grup`, true);
    await tx`delete from chat_members where chat_id = ${chatId} and user_id = ${meId}`;
    const [next] = await tx<Row[]>`select user_id from chat_members where chat_id = ${chatId} order by joined_at limit 1`;
    if (!next) {
      const mm = await tx<Row[]>`select media_file from messages where chat_id = ${chatId} and media_file is not null`;
      orphanFiles.push(...mm.map((r) => r.mediaFile as string));
      if (chat.avatar) orphanFiles.push(chat.avatar as string);
      await tx`delete from chats where id = ${chatId}`;
    } else if (isOwner) {
      await tx`update chats set creator_id = ${next.userId} where id = ${chatId}`;
    }
    return { ok: true };
  });
  await Promise.all(orphanFiles.map(removeUpload));
  return result;
}
type SimpleResult = { ok: true; error?: undefined; status?: undefined } | { error: string; status: number; ok?: undefined };

/**
 * Hapus pesan. scope 'all' = untuk semua orang (hanya pengirim): isi dikosongkan, penanda "dihapus" tetap tampil.
 * scope 'me' = hanya disembunyikan dari tampilanmu; anggota lain tetap melihatnya.
 */
export async function deleteMessage(meId: string, chatId: string, messageId: string, scope: 'me' | 'all'): Promise<SimpleResult> {
  await ensureChatExtras();
  const [m] = await sql<Row[]>`
    select m.id, m.sender_id, m.media_file, m.deleted_at
    from messages m join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId}
    where m.id = ${messageId} and m.chat_id = ${chatId} and not m.system and m.created_at >= cm.joined_at`;
  if (!m) return { error: 'Pesan tidak ditemukan', status: 404 };
  if (scope === 'all') {
    if (m.senderId !== meId) return { error: 'Hanya pengirim yang bisa menghapus untuk semua orang', status: 403 };
    if (!m.deletedAt) {
      await sql.begin(async (tx) => {
        await tx`
          update messages set deleted_at = ${Date.now()}, text = '', sticker = null, media_type = null, media_file = null,
            media_w = null, media_h = null, media_dur = null, media_wave = null, story_id = null
          where id = ${messageId}`;
        await tx`delete from message_reactions where message_id = ${messageId}`;
      });
      await removeUpload(m.mediaFile);
    }
    return { ok: true };
  }
  await sql`insert into message_hidden (message_id, user_id, created_at) values (${messageId}, ${meId}, ${Date.now()}) on conflict do nothing`;
  return { ok: true };
}

/** Tarik versi lama dan ganti teksnya. Hanya pengirim; versi lama tidak disimpan. */
export async function replaceMessage(meId: string, chatId: string, messageId: string, rawText: unknown): Promise<SimpleResult> {
  await ensureChatExtras();
  const text = cleanText(rawText);
  if (!text) return { error: 'Versi baru tidak boleh kosong', status: 400 };
  const [m] = await sql<Row[]>`
    select m.sender_id, m.sticker, m.media_type, m.story_kind, m.deleted_at, m.text
    from messages m join chat_members cm on cm.chat_id = m.chat_id and cm.user_id = ${meId}
    where m.id = ${messageId} and m.chat_id = ${chatId} and not m.system and m.created_at >= cm.joined_at`;
  if (!m || m.deletedAt) return { error: 'Pesan tidak ditemukan', status: 404 };
  if (m.senderId !== meId) return { error: 'Hanya pengirim yang bisa mengganti pesan', status: 403 };
  if (m.sticker || m.mediaType === 'audio' || m.storyKind === 'mention') return { error: 'Pesan ini tidak bisa diganti', status: 400 };
  if (m.text !== text) await sql`update messages set text = ${text}, edited_at = ${Date.now()} where id = ${messageId} and deleted_at is null`;
  return { ok: true };
}

const normName = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Atur Identitas Rahasia di sebuah grup (alias kosong / null = hapus).
 * Pesan lama tetap memakai nama samaran yang tersimpan di pesan itu. Nama tidak boleh sama dengan
 * nama asli anggota, alias anggota lain, atau alias yang pernah dipakai orang lain di grup ini.
 */
export async function setAlias(meId: string, chatId: string, raw: unknown): Promise<{ alias: string | null; error?: undefined; status?: undefined } | { error: string; status: number; alias?: undefined }> {
  await ensureChatExtras();
  const [mem] = await sql<Row[]>`
    select c.kind from chat_members cm join chats c on c.id = cm.chat_id where cm.chat_id = ${chatId} and cm.user_id = ${meId}`;
  if (!mem) return { error: 'Grup tidak ditemukan', status: 404 };
  if (mem.kind !== 'group') return { error: 'Identitas Rahasia hanya ada di grup', status: 400 };
  const alias = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_ALIAS) : '';
  if (!alias) {
    await sql`update chat_members set alias = null, typing_as = null where chat_id = ${chatId} and user_id = ${meId}`;
    return { alias: null };
  }
  if (alias.length < 2) return { error: 'Nama rahasia minimal 2 karakter', status: 400 };
  const want = normName(alias);
  if (['kamu', 'admin', 'sistem', 'system', 'seseorang', 'someone'].includes(want)) return { error: 'Nama itu tidak bisa dipakai', status: 400 };
  const taken = await sql<Row[]>`
    select u.name as name, cm.alias as alias from chat_members cm join users u on u.id = cm.user_id where cm.chat_id = ${chatId} and cm.user_id <> ${meId}
    union all
    select '' as name, m.alias as alias from messages m where m.chat_id = ${chatId} and m.alias is not null and m.sender_id <> ${meId}`;
  if (taken.some((t) => normName(String(t.name ?? '')) === want || (t.alias && normName(String(t.alias)) === want))) {
    return { error: 'Nama itu sudah dipakai di grup ini, coba yang lain', status: 409 };
  }
  await sql`update chat_members set alias = ${alias} where chat_id = ${chatId} and user_id = ${meId}`;
  return { alias };
}
