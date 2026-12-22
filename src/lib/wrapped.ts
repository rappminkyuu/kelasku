import { ensureStories } from './storiesDb';
import { sql } from './db';
import { ensureExtras } from './extras';
import { GONE, rowMedia, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const WIB = 7 * 3600_000;

/** Tahun berjalan menurut WIB. */
export const currentYear = () => new Date(Date.now() + WIB).getUTCFullYear();

/** Batas tahun [awal, akhir) dalam ms, dihitung menurut WIB. */
const yearRange = (y: number): [number, number] => [Date.UTC(y, 0, 1) - WIB, Date.UTC(y + 1, 0, 1) - WIB];

export interface ActiveStudent { user: PublicUser; total: number; posts: number; comments: number; stories: number }
export interface TopPhoto { id: string; media: Media; author: PublicUser; text: string; total: number; reactions: { emoji: string; count: number }[] }
export interface TopReel { id: string; media: Media; author: PublicUser; text: string; likes: number; comments: number }
export interface ReelMaker { user: PublicUser; count: number }
export interface WrappedData {
  year: number;
  totals: { posts: number; comments: number; stories: number; reels: number };
  active: ActiveStudent[];
  storyMaker: { user: PublicUser; count: number } | null;
  storyMakers: number;
  photo: TopPhoto | null;
  reel: TopReel | null;
  reelMaker: ReelMaker | null;
  /** Jumlah penonton (satu orang satu kali per foto/video): postingan, reels, dan story. */
  views: { photos: number; videos: number; total: number };
}

/** Ringkasan satu tahun: siswa paling aktif, foto dengan reaksi terbanyak, jumlah story, dan reels terbanyak. */
export async function getWrapped(year: number): Promise<WrappedData> {
  await ensureExtras();
  await ensureStories();
  const [from, to] = yearRange(year);
  const now = Date.now();
  const live = sql`(p.expires_at is null or p.expires_at > ${now}) and not p.hidden and not p.private and p.space <> 'info'`;

  const [totals, active, storyAgg, photoRows, reelRows, makers, viewRows] = await Promise.all([
    sql<Row[]>`select
      (select count(*) from posts p where p.created_at >= ${from} and p.created_at < ${to} and ${live})::int as posts,
      (select count(*) from comments c where c.created_at >= ${from} and c.created_at < ${to} and not c.guest)::int as comments,
      (select count(*) from stories s where s.created_at >= ${from} and s.created_at < ${to} and s.deleted_at is null)::int as stories,
      (select count(*) from posts p where p.created_at >= ${from} and p.created_at < ${to} and p.media_type = 'video' and ${live})::int as reels`,
    sql<Row[]>`
      select ${userCols()},
        count(*) filter (where x.k = 'post')::int as posts,
        count(*) filter (where x.k = 'comment')::int as comments,
        count(*) filter (where x.k = 'story')::int as stories,
        count(*)::int as total
      from (
        select p.author_id as uid, 'post' as k from posts p where p.created_at >= ${from} and p.created_at < ${to} and ${live}
        union all
        select c.author_id, 'comment' from comments c where c.created_at >= ${from} and c.created_at < ${to} and not c.guest
        union all
        select s.author_id, 'story' from stories s where s.created_at >= ${from} and s.created_at < ${to} and s.deleted_at is null
      ) x join users u on u.id = x.uid
      group by u.id order by total desc, u.name asc limit 5`,
    sql<Row[]>`
      select ${userCols()}, count(*)::int as n, (select count(distinct author_id) from stories where created_at >= ${from} and created_at < ${to} and deleted_at is null)::int as makers
      from stories s join users u on u.id = s.author_id
      where s.created_at >= ${from} and s.created_at < ${to} and s.deleted_at is null
      group by u.id order by n desc, u.name asc limit 1`,
    sql<Row[]>`
      select p.id, p.text, p.media_type, p.media_file, p.media_w, p.media_h, ${userCols()},
        ((select count(*) from post_likes l where l.post_id = p.id) + (select count(*) from post_reactions r where r.post_id = p.id))::int as total
      from posts p left join users u on u.id = p.author_id
      where p.created_at >= ${from} and p.created_at < ${to} and p.media_type = 'image' and ${live}
      order by total desc, p.created_at asc limit 1`,
    sql<Row[]>`
      select p.id, p.text, p.media_type, p.media_file, p.media_w, p.media_h, ${userCols()},
        (select count(*) from post_likes l where l.post_id = p.id)::int as likes,
        (select count(*) from comments c where c.post_id = p.id)::int as comments
      from posts p left join users u on u.id = p.author_id
      where p.created_at >= ${from} and p.created_at < ${to} and p.media_type = 'video' and ${live}
      order by (select count(*) from post_likes l where l.post_id = p.id) + (select count(*) from comments c where c.post_id = p.id) desc, p.created_at asc limit 1`,
    sql<Row[]>`
      select ${userCols()}, count(*)::int as n
      from posts p join users u on u.id = p.author_id
      where p.created_at >= ${from} and p.created_at < ${to} and p.media_type = 'video' and ${live}
      group by u.id order by n desc, u.name asc limit 1`,
    sql<Row[]>`
      select t, count(*)::int as n from (
        select p.media_type as t from post_views v join posts p on p.id = v.post_id
          where v.viewed_at >= ${from} and v.viewed_at < ${to} and p.media_type is not null
        union all
        select s.media_type from story_views v join stories s on s.id = v.story_id
          where v.viewed_at >= ${from} and v.viewed_at < ${to} and s.deleted_at is null
      ) x group by t`,
  ]);
  const viewOf = (t: string) => Number(viewRows.find((r) => r.t === t)?.n ?? 0);
  const photos = viewOf('image'), videos = viewOf('video');

  const photo = photoRows[0];
  const photoReacts = photo
    ? await sql<Row[]>`select emoji, count(*)::int as n from post_reactions where post_id = ${photo.id} group by emoji order by n desc`
    : [];
  const photoLikes = photo
    ? (await sql<Row[]>`select count(*)::int as n from post_likes where post_id = ${photo.id}`)[0]?.n ?? 0
    : 0;
  const reel = reelRows[0];

  return {
    year,
    totals: totals[0] as WrappedData['totals'],
    active: active.map((r) => ({ user: rowUser(r), total: r.total, posts: r.posts, comments: r.comments, stories: r.stories })),
    storyMaker: storyAgg[0] ? { user: rowUser(storyAgg[0]), count: storyAgg[0].n } : null,
    storyMakers: storyAgg[0]?.makers ?? 0,
    photo: photo && photo.total > 0
      ? {
          id: photo.id, media: rowMedia(photo)!, author: photo.uId ? rowUser(photo) : GONE, text: photo.text, total: photo.total,
          reactions: [...(photoLikes ? [{ emoji: '❤️', count: photoLikes }] : []), ...photoReacts.map((r) => ({ emoji: r.emoji as string, count: r.n as number }))],
        }
      : null,
    reel: reel ? { id: reel.id, media: rowMedia(reel)!, author: reel.uId ? rowUser(reel) : GONE, text: reel.text, likes: reel.likes, comments: reel.comments } : null,
    reelMaker: makers[0] ? { user: rowUser(makers[0]), count: makers[0].n } : null,
    views: { photos, videos, total: photos + videos },
  };
}
