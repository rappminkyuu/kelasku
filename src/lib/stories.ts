import { randomUUID } from 'crypto';
import { sql } from './db';
import { removeUpload } from './files';
import { rowMedia, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const STORY_TTL = 24 * 60 * 60 * 1000;
export const MAX_STORY_TEXT = 200;

export interface StoryItem {
  id: string;
  media: Media;
  text: string;
  createdAt: number;
  /** Masih tampil di beranda (kurang dari 24 jam). */
  active: boolean;
  mine: boolean;
  liked: boolean;
  /** Reaksimu di story ini (null = belum). */
  reaction: string | null;
  /** Jumlah hanya diisi untuk pemilik story. */
  viewCount: number;
  likeCount: number;
}
export interface StoryRing { user: PublicUser; count: number; latestAt: number; allSeen: boolean; isMe: boolean }
export interface StoryViewer { user: PublicUser; at: number; reaction: string | null }

const cutoff = () => Date.now() - STORY_TTL;

/** Daftar orang yang punya story aktif: milikmu dulu, lalu yang belum kamu lihat, lalu yang terbaru. */
export async function listRings(meId: string): Promise<StoryRing[]> {
  const cut = cutoff();
  const rows = await sql<Row[]>`
    select ${userCols()}, count(*)::int as n, max(s.created_at) as latest,
      bool_and(exists(select 1 from story_views v where v.story_id = s.id and v.user_id = ${meId})) as all_seen
    from stories s join users u on u.id = s.author_id
    where s.created_at > ${cut}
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
  const cut = onlyActive ? cutoff() : 0;
  const mine = meId === userId;
  const rows = await sql<Row[]>`
    select s.id, s.text, s.media_type, s.media_file, s.media_w, s.media_h, s.created_at,
      exists(select 1 from story_likes l where l.story_id = s.id and l.user_id = ${meId}) as liked,
      (select emoji from story_likes l where l.story_id = s.id and l.user_id = ${meId}) as reaction,
      (select count(*) from story_views v where v.story_id = s.id)::int as view_count,
      (select count(*) from story_likes l where l.story_id = s.id)::int as like_count
    from stories s where s.author_id = ${userId} and s.created_at > ${cut}
    order by s.created_at asc`;
  const live = cutoff();
  return rows.map((r): StoryItem => ({
    id: r.id,
    media: rowMedia(r)!,
    text: r.text,
    createdAt: Number(r.createdAt),
    active: Number(r.createdAt) > live,
    mine,
    liked: r.liked,
    reaction: r.reaction ?? null,
    viewCount: mine ? r.viewCount : 0,
    likeCount: mine ? r.likeCount : 0,
  }));
}

export async function createStory(meId: string, rawText: unknown, media: Media | null) {
  if (!media) return { error: 'Pilih foto atau video dulu' } as const;
  const text = typeof rawText === 'string' ? rawText.replace(/\r\n/g, '\n').trim().slice(0, MAX_STORY_TEXT) : '';
  const id = randomUUID();
  await sql`
    insert into stories (id, author_id, text, media_type, media_file, media_w, media_h, created_at)
    values (${id}, ${meId}, ${text}, ${media.type}, ${media.file}, ${media.w ?? null}, ${media.h ?? null}, ${Date.now()})`;
  return { id } as const;
}

export async function deleteStory(me: PublicUser, id: string) {
  const [s] = await sql<Row[]>`select author_id, media_file from stories where id = ${id}`;
  if (!s || (s.authorId !== me.id && me.role !== 'admin')) return false;
  await sql`delete from stories where id = ${id}`;
  await removeUpload(s.mediaFile);
  return true;
}

/** Catat bahwa kamu sudah melihat story orang lain (yang masih aktif). */
export async function markViewed(meId: string, id: string) {
  await sql`
    insert into story_views (story_id, user_id, viewed_at)
    select ${id}, ${meId}, ${Date.now()}
    where exists (select 1 from stories where id = ${id} and author_id <> ${meId} and created_at > ${cutoff()})
    on conflict do nothing`;
}

/** Pasang / ganti / lepas reaksi (emoji sama = lepas). Mengembalikan null kalau tidak boleh. */
export async function reactToStory(meId: string, id: string, emoji: string) {
  const [s] = await sql<Row[]>`select author_id, created_at from stories where id = ${id}`;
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
  const [s] = await sql<Row[]>`select author_id from stories where id = ${id} and author_id <> ${meId} and created_at > ${cutoff()}`;
  return s?.authorId ?? null;
}

/** Siapa saja yang melihat / menyukai. Hanya untuk pemilik story. */
export async function getViewers(meId: string, id: string): Promise<StoryViewer[] | null> {
  const [s] = await sql`select 1 from stories where id = ${id} and author_id = ${meId}`;
  if (!s) return null;
  const rows = await sql<Row[]>`
    select v.viewed_at, ${userCols()},
      (select emoji from story_likes l where l.story_id = v.story_id and l.user_id = v.user_id) as reaction
    from story_views v join users u on u.id = v.user_id
    where v.story_id = ${id} order by v.viewed_at desc`;
  return rows.map((r) => ({ user: rowUser(r), at: Number(r.viewedAt), reaction: r.reaction ?? null }));
}
