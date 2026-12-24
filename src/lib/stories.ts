import { randomUUID } from 'crypto';
import { sql } from './db';
import { ensureGhost } from './ghost';
import { removeUpload } from './files';
import type { PostMusic } from './music';
import { pushChatMessage } from './push';
import { GONE, rowMedia, rowUser, userCols } from './queries';
import { openDm, sendMessage } from './social';
import { ensureStories } from './storiesDb';
import type { Media, PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const STORY_TTL = 24 * 60 * 60 * 1000;
export const MAX_STORY_TEXT = 200;
export const MAX_MENTIONS = 10;

export interface StoryItem {
  id: string;
  media: Media;
  text: string;
  createdAt: number;
  music: PostMusic | null;
  /** Sudah dihapus pemiliknya sebelum 24 jam: hanya ada di arsip. */
  deleted: boolean;
  /** Masih tampil di beranda (kurang dari 24 jam). */
  active: boolean;
  mine: boolean;
  liked: boolean;
  /** Reaksimu di story ini (null = belum). */
  reaction: string | null;
  /** Jumlah hanya diisi untuk pemilik story. */
  viewCount: number;
  likeCount: number;
  /** Orang yang disebut. Untuk orang lain kosong kalau pemilik menyembunyikannya; pemilik selalu melihat daftar penuh. */
  mentions: PublicUser[];
  mentionsHidden: boolean;
  /** Kamu disebut di story ini. */
  mentionedMe: boolean;
  /** Kamu sudah menambahkan story ini ke story-mu. */
  sharedByMe: boolean;
  /** Kalau ini story hasil "Tambahkan ke story-mu": pemilik story aslinya (tampilan kartu). */
  reshareFrom: PublicUser | null;
}
export interface StoryRing { user: PublicUser; count: number; latestAt: number; allSeen: boolean; isMe: boolean }
export interface StoryViewer { user: PublicUser; at: number; reaction: string | null }

const cutoff = () => Date.now() - STORY_TTL;

/** Daftar orang yang punya story aktif: milikmu dulu, lalu yang belum kamu lihat, lalu yang terbaru. */
export async function listRings(meId: string): Promise<StoryRing[]> {
  await ensureStories();
  const cut = cutoff();
  const rows = await sql<Row[]>`
    select ${userCols()}, count(*)::int as n, max(s.created_at) as latest,
      bool_and(exists(select 1 from story_views v where v.story_id = s.id and v.user_id = ${meId})) as all_seen
    from stories s join users u on u.id = s.author_id
    where s.created_at > ${cut} and s.deleted_at is null
    group by u.id`;
  return rows
    .map((r): StoryRing => {
      const user = rowUser(r);
      const isMe = user.id === meId;
      return { user, count: r.n, latestAt: Number(r.latest), allSeen: isMe || r.allSeen, isMe };
    })
    .sort((a, b) => Number(b.isMe) - Number(a.isMe) || Number(a.allSeen) - Number(b.allSeen) || b.latestAt - a.latestAt);
}

/** Story satu orang, terlama dulu. onlyActive=false dipakai untuk arsip milik sendiri. */
export async function getStories(meId: string, userId: string, onlyActive = true): Promise<StoryItem[]> {
  await ensureStories();
  const cut = onlyActive ? cutoff() : 0;
  const mine = meId === userId;
  await ensureGhost();
  const rows = await sql<Row[]>`
    select s.id, s.text, s.media_type, s.media_file, s.media_w, s.media_h, s.created_at,
      s.mentions_hidden, s.reshare_of, s.reshare_user, s.music, s.deleted_at,
      exists(select 1 from story_mentions m where m.story_id = s.id and m.user_id = ${meId}) as mentioned_me,
      exists(select 1 from stories x where x.reshare_of = s.id and x.author_id = ${meId} and x.deleted_at is null) as shared_by_me,
      exists(select 1 from story_likes l where l.story_id = s.id and l.user_id = ${meId}) as liked,
      (select emoji from story_likes l where l.story_id = s.id and l.user_id = ${meId}) as reaction,
      (select count(*) from story_views v where v.story_id = s.id and not v.ghost)::int as view_count,
      (select count(*) from story_likes l where l.story_id = s.id)::int as like_count
    from stories s where s.author_id = ${userId} and s.created_at > ${cut}
      ${onlyActive ? sql`and s.deleted_at is null` : sql``}
    order by s.created_at asc`;
  const ids = rows.map((r) => r.id as string);
  const fromIds = [...new Set(rows.map((r) => r.reshareUser as string | null).filter((x): x is string => !!x))];
  const [ments, froms] = await Promise.all([
    ids.length
      ? sql<Row[]>`select m.story_id, ${userCols()} from story_mentions m join users u on u.id = m.user_id where m.story_id in ${sql(ids)} order by m.created_at`
      : Promise.resolve([] as Row[]),
    fromIds.length ? sql<Row[]>`select ${userCols()} from users u where u.id in ${sql(fromIds)}` : Promise.resolve([] as Row[]),
  ]);
  const fromMap = new Map(froms.map((f) => [f.uId as string, rowUser(f)]));
  const live = cutoff();
  return rows.map((r): StoryItem => ({
    id: r.id,
    media: rowMedia(r)!,
    text: r.text,
    createdAt: Number(r.createdAt),
    active: Number(r.createdAt) > live && !r.deletedAt,
    deleted: !!r.deletedAt,
    music: (r.music as PostMusic | null) ?? null,
    mine,
    liked: r.liked,
    reaction: r.reaction ?? null,
    viewCount: mine ? r.viewCount : 0,
    likeCount: mine ? r.likeCount : 0,
    mentions: mine || !r.mentionsHidden ? ments.filter((m) => m.storyId === r.id).map(rowUser) : [],
    mentionsHidden: !!r.mentionsHidden,
    mentionedMe: !!r.mentionedMe,
    sharedByMe: !!r.sharedByMe,
    reshareFrom: r.reshareOf ? fromMap.get(r.reshareUser) ?? GONE : null,
  }));
}

export async function createStory(meId: string, rawText: unknown, media: Media | null, rawMentions: unknown = [], music: PostMusic | null = null) {
  await ensureStories();
  if (!media) return { error: 'Pilih foto atau video dulu' } as const;
  const text = typeof rawText === 'string' ? rawText.replace(/\r\n/g, '\n').trim().slice(0, MAX_STORY_TEXT) : '';
  const id = randomUUID();
  const wanted = [...new Set(Array.isArray(rawMentions) ? rawMentions.filter((x): x is string => typeof x === 'string' && x !== meId) : [])].slice(0, MAX_MENTIONS);
  const valid = wanted.length ? (await sql<Row[]>`select id from users where id in ${sql(wanted)}`).map((u) => u.id as string) : [];
  const now = Date.now();
  await sql.begin(async (tx) => {
    await tx`
      insert into stories (id, author_id, text, media_type, media_file, media_w, media_h, created_at, music)
      values (${id}, ${meId}, ${text}, ${media.type}, ${media.file}, ${media.w ?? null}, ${media.h ?? null}, ${now}, ${music ? tx.json(music as never) : null})`;
    for (const uid of valid) {
      await tx`insert into story_mentions (story_id, user_id, created_at) values (${id}, ${uid}, ${now}) on conflict do nothing`;
    }
  });
  return { id, mentioned: valid } as const;
}

/** Orang yang disebut dapat pesan di DM (kartu story + tombol "Tambahkan ke story-mu"). */
export async function sendMentionDms(me: { id: string; name: string }, storyId: string, userIds: string[]) {
  for (const uid of userIds) {
    try {
      const chatId = await openDm(me.id, uid);
      if (!chatId) continue;
      const msg = await sendMessage(me.id, chatId, 'Menyebutmu di ceritanya', null, null, null, storyId, 'mention');
      if (msg) await pushChatMessage(me, chatId, `${me.name} menyebutmu di ceritanya`, null, null);
    } catch (e) {
      console.error('sendMentionDms', e);
    }
  }
}

type Fail = { error: string; status: number };

/** "Tambahkan ke story-mu": salin story yang menyebutmu jadi story baru milikmu (tampilan kartu). */
export async function shareMention(me: PublicUser, id: string): Promise<{ id: string } | Fail> {
  await ensureStories();
  const [s] = await sql<Row[]>`select author_id, media_type, media_file, media_w, media_h, created_at, music, deleted_at from stories where id = ${id}`;
  if (!s || s.deletedAt || Number(s.createdAt) <= cutoff()) return { error: 'Story sudah berakhir', status: 404 };
  if (s.authorId === me.id) return { error: 'Ini story-mu sendiri', status: 400 };
  const [m] = await sql`select 1 from story_mentions where story_id = ${id} and user_id = ${me.id}`;
  if (!m) return { error: 'Hanya orang yang disebut yang bisa menambahkan story ini', status: 403 };
  const [dup] = await sql`select 1 from stories where reshare_of = ${id} and author_id = ${me.id} and deleted_at is null`;
  if (dup) return { error: 'Sudah ada di story-mu', status: 409 };
  const newId = randomUUID();
  await sql`
    insert into stories (id, author_id, text, media_type, media_file, media_w, media_h, created_at, reshare_of, reshare_user, music)
    values (${newId}, ${me.id}, '', ${s.mediaType}, ${s.mediaFile}, ${s.mediaW}, ${s.mediaH}, ${Date.now()}, ${id}, ${s.authorId}, ${s.music ? sql.json(s.music as never) : null})`;
  return { id: newId };
}

/** Pemilik menyembunyikan / menampilkan label mention di story-nya. */
export async function setMentionsHidden(meId: string, id: string, hidden: boolean) {
  const done = await sql`update stories set mentions_hidden = ${hidden} where id = ${id} and author_id = ${meId} returning 1`;
  return done.length > 0;
}

/** Hapus satu mention: oleh pemilik story, atau oleh orang yang disebut itu sendiri. */
export async function removeMention(meId: string, id: string, userId: string) {
  const [own] = await sql`select 1 from stories where id = ${id} and author_id = ${meId}`;
  if (!own && userId !== meId) return false;
  const done = await sql`delete from story_mentions where story_id = ${id} and user_id = ${userId} returning 1`;
  return done.length > 0;
}

export async function deleteStory(me: PublicUser, id: string) {
  await ensureStories();
  const [s] = await sql<Row[]>`select author_id, media_file, created_at, deleted_at from stories where id = ${id}`;
  if (!s || (s.authorId !== me.id && me.role !== 'admin')) return false;
  // Pemilik menghapus story yang belum 24 jam: cukup disembunyikan, tetap ada di arsip.
  // Hapus dari arsip, atau dihapus admin (moderasi), baru benar-benar hilang.
  if (s.authorId === me.id && !s.deletedAt && Number(s.createdAt) > cutoff()) {
    await sql`update stories set deleted_at = ${Date.now()} where id = ${id}`;
    return 'archived' as const;
  }
  await sql`delete from stories where id = ${id}`;
  // File dipakai bersama oleh story hasil "Tambahkan ke story-mu", jadi hapus hanya kalau sudah tidak dipakai.
  const [used] = await sql`select 1 from stories where media_file = ${s.mediaFile} limit 1`;
  if (!used) await removeUpload(s.mediaFile);
  return 'removed' as const;
}

/** Catat bahwa kamu sudah melihat story orang lain (yang masih aktif). */
export async function markViewed(meId: string, id: string, ghost = false) {
  await ensureGhost();
  await sql`
    insert into story_views (story_id, user_id, viewed_at, ghost)
    select ${id}, ${meId}, ${Date.now()}, ${ghost}::boolean
    where exists (select 1 from stories where id = ${id} and author_id <> ${meId} and created_at > ${cutoff()} and deleted_at is null)
    on conflict (story_id, user_id) do update set ghost = false where story_views.ghost and not excluded.ghost`;
}

/** Pasang / ganti / lepas reaksi (emoji sama = lepas). Mengembalikan null kalau tidak boleh. */
export async function reactToStory(meId: string, id: string, emoji: string) {
  await ensureStories();
  const [s] = await sql<Row[]>`select author_id, created_at from stories where id = ${id} and deleted_at is null`;
  if (!s || s.authorId === meId || Number(s.createdAt) <= cutoff()) return null;
  const del = await sql`delete from story_likes where story_id = ${id} and user_id = ${meId} and emoji = ${emoji} returning 1`;
  if (del.length) return { reaction: null };
  await sql`
    insert into story_likes (story_id, user_id, emoji, created_at) values (${id}, ${meId}, ${emoji}, ${Date.now()})
    on conflict (story_id, user_id) do update set emoji = excluded.emoji, created_at = excluded.created_at`;
  await markViewed(meId, id);
  return { reaction: emoji };
}

/** Pemilik story aktif milik orang lain, atau null. */
export async function replyTarget(meId: string, id: string): Promise<string | null> {
  await ensureStories();
  const [s] = await sql<Row[]>`select author_id from stories where id = ${id} and author_id <> ${meId} and created_at > ${cutoff()} and deleted_at is null`;
  return s?.authorId ?? null;
}

/** Siapa saja yang melihat / menyukai. Hanya untuk pemilik story. */
export async function getViewers(meId: string, id: string): Promise<StoryViewer[] | null> {
  await ensureGhost();
  const [s] = await sql`select 1 from stories where id = ${id} and author_id = ${meId}`;
  if (!s) return null;
  const rows = await sql<Row[]>`
    select v.viewed_at, ${userCols()},
      (select emoji from story_likes l where l.story_id = v.story_id and l.user_id = v.user_id) as reaction
    from story_views v join users u on u.id = v.user_id
    where v.story_id = ${id} and not v.ghost order by v.viewed_at desc`;
  return rows.map((r) => ({ user: rowUser(r), at: Number(r.viewedAt), reaction: r.reaction ?? null }));
}