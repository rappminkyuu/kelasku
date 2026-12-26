import { ensureMusic, type PostMusic } from './music';
import { ensureSeed, sql } from './db';
import { ensureExtras } from './extras';
import type { ReactionCount } from './reactions';
import { toPublic, type Media, type PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export interface PollOption { id: string; label: string; votes: number }
export interface PollView {
  options: PollOption[];
  total: number;
  myVote: string | null;
  endsAt: number;
  ended: boolean;
}
export interface PostView {
  music?: PostMusic | null;
  id: string;
  space: 'feed' | 'random' | 'info';
  album: string | null;
  expiresAt: number | null;
  text: string;
  media: Media | null;
  poll: PollView | null;
  createdAt: number;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  repostCount: number;
  reposted: boolean;
  canRepost: boolean;
  author: PublicUser;
  canDelete: boolean;
  /** Reaksi emoji (RANDOM PICTURE). */
  reactions: ReactionCount[];
  myReaction: string | null;
  /** Moderasi: disembunyikan oleh admin/laporan, jumlah laporan (hanya admin yang melihat angkanya). */
  hidden: boolean;
  reportCount: number;
  canReport: boolean;
  canModerate: boolean;
  /** Postingan privat: hanya pemiliknya yang melihat. Like-nya tetap dihitung di profil pemilik. */
  isPrivate: boolean;
  canPrivate: boolean;
  /** Foto RANDOM PICTURE yang ditandai POTO FUNNY. */
  funny: boolean;
  /** Foto RANDOM PICTURE yang ditandai POTO AIB. */
  aib: boolean;
}
export interface CommentView {
  sticker: string | null;
  id: string;
  postId: string;
  parentId: string | null;
  /** Nama pemilik postingan/komentar yang sedang dibalas. */
  replyToName: string;
  text: string;
  createdAt: number;
  author: PublicUser;
  likeCount: number;
  liked: boolean;
  replyCount: number;
  repostCount: number;
  reposted: boolean;
  canRepost: boolean;
  canDelete: boolean;
}
export type RepostEntry =
  | { kind: 'post'; id: string; at: number; post: PostView }
  | { kind: 'comment'; id: string; at: number; comment: CommentView };

export const GONE: PublicUser = { id: 'gone', role: 'student', name: 'Akun dihapus', bio: '', avatar: null, cover: null };
const SOMEONE: PublicUser = { id: 'guest', role: 'guest', name: 'Someone', bio: '', avatar: null, cover: null };

/** Kolom pengguna (alias u_*) untuk di-join; dibaca lewat rowUser(). */
export const userCols = () =>
  sql`u.id as u_id, u.role as u_role, u.name as u_name, u.bio as u_bio, u.avatar as u_avatar, u.cover as u_cover, u.username as u_username`;
export const rowUser = (r: Row): PublicUser =>
  r.uId ? toPublic({ id: r.uId, role: r.uRole, name: r.uName, bio: r.uBio, avatar: r.uAvatar, cover: r.uCover, username: r.uUsername }) : GONE;
export const rowMedia = (r: Row): Media | null =>
  r.mediaFile ? { type: r.mediaType, file: r.mediaFile, w: r.mediaW ?? undefined, h: r.mediaH ?? undefined, dur: r.mediaDur ?? undefined, wave: r.mediaWave ?? undefined } : null;

/* ───────────── Polling ───────────── */

async function loadPolls(meId: string, postIds: string[]): Promise<Map<string, PollView>> {
  const out = new Map<string, PollView>();
  if (!postIds.length) return out;
  const [polls, options, votes] = await Promise.all([
    sql<Row[]>`select post_id, ends_at from polls where post_id in ${sql(postIds)}`,
    sql<Row[]>`
      select o.id, o.post_id, o.label,
             (select count(*) from poll_votes v where v.option_id = o.id)::int as votes
      from poll_options o where o.post_id in ${sql(postIds)} order by o.post_id, o.position`,
    sql<Row[]>`select post_id, option_id from poll_votes where user_id = ${meId} and post_id in ${sql(postIds)}`,
  ]);
  const now = Date.now();
  for (const p of polls) {
    const opts = options.filter((o) => o.postId === p.postId).map((o) => ({ id: o.id, label: o.label, votes: o.votes }));
    out.set(p.postId, {
      options: opts,
      total: opts.reduce((n, o) => n + o.votes, 0),
      myVote: votes.find((v) => v.postId === p.postId)?.optionId ?? null,
      endsAt: p.endsAt,
      ended: now >= p.endsAt,
    });
  }
  return out;
}

export const getPoll = async (meId: string, postId: string) => (await loadPolls(meId, [postId])).get(postId) ?? null;

/* ───────────── Postingan ───────────── */

async function selectPosts(me: PublicUser, o: { authorId?: string; id?: string; ids?: string[]; limit?: number; video?: boolean; space?: 'feed' | 'random' | 'info'; anySpace?: boolean; memory?: { mmdd: string; before: number } }) {
  if (o.ids && !o.ids.length) return [];
  // Migrasi ringan agar fitur RANDOM PICTURE, reaksi, laporan, dan moderasi bisa dipakai pada database lama.
  await ensureExtras();
  await ensureMusic();
  const isAdmin = me.role === 'admin';
  const now = Date.now();
  // Postingan privat hanya tampil di profil sendiri atau lewat tautan langsung milik sendiri (tidak di beranda, reels, atau profil orang lain).
  const ownerView = (!!o.authorId && o.authorId === me.id) || !!o.id;
  const rows = await sql<Row[]>`
    select p.id, p.space, p.album, p.expires_at, p.hidden, p.private, p.funny, p.aib, p.text, p.author_id, p.created_at, p.media_type, p.media_file, p.media_w, p.media_h, p.music, ${userCols()},
      (select count(*) from post_reports x where x.post_id = p.id)::int as report_count,
      (select count(*) from post_likes x where x.post_id = p.id)::int as like_count,
      exists(select 1 from post_likes x where x.post_id = p.id and x.user_id = ${me.id}) as liked,
      (select count(*) from comments x where x.post_id = p.id)::int as comment_count,
      (select count(*) from reposts x where x.post_id = p.id)::int as repost_count,
      exists(select 1 from reposts x where x.post_id = p.id and x.user_id = ${me.id}) as reposted
    from posts p left join users u on u.id = p.author_id
    where (p.expires_at is null or p.expires_at > ${now})
      ${isAdmin ? sql`` : sql`and not p.hidden`}
      ${ownerView ? sql`and (not p.private or p.author_id = ${me.id})` : sql`and not p.private`}
      ${o.authorId ? sql`and p.author_id = ${o.authorId}` : sql``}
      ${o.id ? sql`and p.id = ${o.id}` : sql``}
      ${o.ids ? sql`and p.id in ${sql(o.ids)}` : sql``}
      ${o.video ? sql`and (p.media_type = 'video' or (p.media_type = 'image' and p.music is not null))` : sql``}
      ${o.memory ? sql`and p.created_at < ${o.memory.before} and to_char(to_timestamp((p.created_at + 25200000) / 1000.0) at time zone 'UTC', 'MM-DD') = ${o.memory.mmdd}` : sql``}
      ${o.anySpace ? sql`` : sql`and p.space = ${o.space ?? 'feed'}`}
    order by p.created_at desc limit ${o.limit ?? 100}`;
  const polls = await loadPolls(me.id, rows.map((r) => r.id));
  const randomIds = rows.filter((r) => r.space === 'random').map((r) => r.id as string);
  const reacts = randomIds.length
    ? await sql<Row[]>`select post_id, emoji, count(*)::int as n, bool_or(user_id = ${me.id}) as mine
        from post_reactions where post_id in ${sql(randomIds)} group by post_id, emoji`
    : [];
  return rows.map((r): PostView => ({
    id: r.id,
    space: r.space === 'random' ? 'random' : r.space === 'info' ? 'info' : 'feed',
    album: r.album ?? null,
    expiresAt: r.expiresAt ?? null,
    text: r.text,
    media: rowMedia(r),
    music: (r.music as PostMusic | null) ?? null,
    poll: polls.get(r.id) ?? null,
    createdAt: r.createdAt,
    likeCount: r.likeCount,
    liked: r.liked,
    commentCount: r.commentCount,
    repostCount: r.repostCount,
    reposted: r.reposted,
    canRepost: me.role !== 'guest',
    author: rowUser(r),
    canDelete: me.role === 'admin' || r.authorId === me.id,
    reactions: reacts.filter((x) => x.postId === r.id).map((x) => ({ emoji: x.emoji as string, count: x.n as number })),
    myReaction: reacts.find((x) => x.postId === r.id && x.mine)?.emoji ?? null,
    hidden: !!r.hidden,
    reportCount: isAdmin ? r.reportCount : 0,
    canReport: me.role !== 'guest' && r.authorId !== me.id,
    canModerate: isAdmin,
    isPrivate: !!r.private,
    canPrivate: r.space !== 'random' && r.authorId === me.id,
    funny: !!r.funny,
    aib: !!r.aib,
  }));
}

/* ───────────── Komentar ───────────── */

async function selectComments(me: PublicUser, o: { postId?: string; ids?: string[] }) {
  if (o.ids && !o.ids.length) return [];
  const rows = await sql<Row[]>`
    select c.id, c.post_id, c.parent_id, c.author_id, c.guest, c.text, c.sticker, c.created_at, ${userCols()},
      case when c.parent_id is not null
        then (case when pc.guest then 'Someone' else coalesce(pu.name, 'Akun dihapus') end)
        else coalesce(ou.name, 'Akun dihapus') end as reply_to_name,
      (select count(*) from comment_likes x where x.comment_id = c.id)::int as like_count,
      exists(select 1 from comment_likes x where x.comment_id = c.id and x.user_id = ${me.id}) as liked,
      (select count(*) from comments x where x.parent_id = c.id)::int as reply_count,
      (select count(*) from reposts x where x.comment_id = c.id)::int as repost_count,
      exists(select 1 from reposts x where x.comment_id = c.id and x.user_id = ${me.id}) as reposted
    from comments c
    left join users u on u.id = c.author_id and not c.guest
    left join comments pc on pc.id = c.parent_id
    left join users pu on pu.id = pc.author_id and not pc.guest
    left join posts pp on pp.id = c.post_id
    left join users ou on ou.id = pp.author_id
    where true
      ${o.postId ? sql`and c.post_id = ${o.postId}` : sql``}
      ${o.ids ? sql`and c.id in ${sql(o.ids)}` : sql``}
    order by c.created_at`;
  return rows.map((r): CommentView => ({
    id: r.id,
    sticker: r.sticker ?? null,
    postId: r.postId,
    parentId: r.parentId ?? null,
    replyToName: r.replyToName,
    text: r.text,
    createdAt: r.createdAt,
    author: r.guest ? SOMEONE : rowUser(r),
    likeCount: r.likeCount,
    liked: r.liked,
    replyCount: r.replyCount,
    repostCount: r.repostCount,
    reposted: r.reposted,
    canRepost: me.role !== 'guest',
    canDelete: me.role === 'admin' || r.authorId === me.id,
  }));
}

export const listPosts = (me: PublicUser, authorId?: string) => selectPosts(me, { authorId, space: 'feed' });
/** Kenangan Hari Ini: postingan beranda yang diunggah pada tanggal (bulan-hari, WIB) yang sama di tahun-tahun lalu. */
export const listMemoryPosts = (me: PublicUser, memory: { mmdd: string; before: number }, limit = 60) => selectPosts(me, { space: 'feed', memory, limit });

/** Pengumuman: hanya admin yang membuatnya (halaman /pengumuman). */
export const listAnnouncements = (me: PublicUser, limit = 100) => selectPosts(me, { space: 'info', limit });
// Semua foto yang masih tayang (tanpa batas 100), supaya tab Semua, Funny, Aib, dan Album lengkap.
export const listRandomPictures = (me: PublicUser, limit = 100_000) => selectPosts(me, { space: 'random', limit });

/** Reels = semua postingan video, plus foto yang diberi lagu, terbaru dulu. */
export const listReels = (me: PublicUser, limit = 60) => selectPosts(me, { video: true, limit });

export const listComments = (me: PublicUser, postId: string) => selectComments(me, { postId });

export async function getPost(me: PublicUser, id: string) {
  const [post] = await selectPosts(me, { id, anySpace: true });
  if (!post) return null;
  return { post, comments: await selectComments(me, { postId: id }) };
}

/** Semua yang di-posting ulang oleh satu pengguna, terbaru dulu. */
export async function listReposts(me: PublicUser, userId: string) {
  const rows = await sql<Row[]>`
    select id, post_id, comment_id, created_at from reposts where user_id = ${userId} order by created_at desc`;
  const [posts, comments] = await Promise.all([
    selectPosts(me, { ids: rows.filter((r) => r.postId).map((r) => r.postId), limit: 1000, anySpace: true }),
    selectComments(me, { ids: rows.filter((r) => r.commentId).map((r) => r.commentId) }),
  ]);
  const out: RepostEntry[] = [];
  for (const r of rows) {
    if (r.postId) {
      const post = posts.find((p) => p.id === r.postId);
      if (post) out.push({ kind: 'post', id: r.id, at: r.createdAt, post });
    } else {
      const comment = comments.find((c) => c.id === r.commentId);
      if (comment) out.push({ kind: 'comment', id: r.id, at: r.createdAt, comment });
    }
  }
  return out;
}

/* ───────────── Pengguna ───────────── */

export async function listUsers() {
  await ensureSeed();
  const rows = await sql<Row[]>`select id, role, name, bio, avatar, cover, username from users`;
  return rows
    .map((r) => toPublic(r as never))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1));
}

export async function getUser(id: string) {
  const [r] = await sql<Row[]>`select id, role, name, bio, avatar, cover, username from users where id = ${id}`;
  return r ? toPublic(r as never) : null;
}

export async function getStats() {
  const [r] = await sql<Row[]>`
    select (select count(*) from users where role = 'student')::int as students,
           (select count(*) from posts)::int as posts,
           (select count(*) from comments)::int as comments`;
  return r as { students: number; posts: number; comments: number };
}