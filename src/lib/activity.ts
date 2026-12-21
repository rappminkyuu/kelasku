import { once } from './once';
import { randomUUID } from 'crypto';
import { sql } from './db';
import { rowUser, userCols } from './queries';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export type ActivityKind =
  | 'like'
  | 'repost'
  | 'share'
  | 'comment'
  | 'reply'
  | 'like_repost'
  | 'repost_same'
  | 'follow';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actor: PublicUser;
  postId: string | null;
  commentId: string | null;
  text: string;
  createdAt: number;
  isVideo: boolean;
  thumb: string | null;
  isFollowing: boolean;
  unread: boolean;
}

const SOMEONE: PublicUser = { id: 'guest', role: 'guest', name: 'Someone', bio: '', avatar: null, cover: null };

let ready: Promise<void> | null = null;
export function ensureActivities(): Promise<void> {
  return (ready ??= once('activity-1', async () => {
    await sql`alter table users add column if not exists activity_read_at bigint not null default 0`;
    await sql`create table if not exists activities (
      id text primary key,
      recipient_id text not null references users(id) on delete cascade,
      actor_id text references users(id) on delete cascade,
      guest boolean not null default false,
      kind text not null check (kind in ('like','repost','share','comment','reply','like_repost','repost_same','follow')),
      post_id text references posts(id) on delete cascade,
      comment_id text references comments(id) on delete cascade,
      text text not null default '',
      created_at bigint not null
    )`;
    await sql`create index if not exists activities_recipient_idx on activities (recipient_id, created_at desc)`;
    await sql`create index if not exists activities_lookup_idx on activities (actor_id, post_id, kind)`;
    await sql`alter table activities enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}

const clip = (s: string, n = 140) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

interface Actor { id: string; role: string }

async function insertRow(o: {
  recipientId: string;
  actorId: string | null;
  guest?: boolean;
  kind: ActivityKind;
  postId?: string | null;
  commentId?: string | null;
  text?: string;
}) {
  if (!o.recipientId || (o.actorId && o.recipientId === o.actorId)) return;
  await sql`
    insert into activities (id, recipient_id, actor_id, guest, kind, post_id, comment_id, text, created_at)
    values (${randomUUID()}, ${o.recipientId}, ${o.guest ? null : o.actorId}, ${!!o.guest}, ${o.kind}, ${o.postId ?? null}, ${o.commentId ?? null}, ${clip(o.text ?? '')}, ${Date.now()})`;
}

/** Suka video/postingan -> beri tahu pemilik + orang lain yang memposting ulang video yang sama. */
export async function recordLikeActivity(actor: Actor, postId: string) {
  try {
    await ensureActivities();
    const [p] = await sql<Row[]>`select author_id from posts where id = ${postId}`;
    if (!p) return;
    const owner = p.authorId as string;
    const guest = actor.role === 'guest';
    const actorId = guest ? null : actor.id;
    await sql`delete from activities where actor_id is not distinct from ${actorId} and guest = ${guest} and post_id = ${postId} and kind in ('like','like_repost')`;
    if (guest || owner !== actor.id) {
      await insertRow({ recipientId: owner, actorId, guest, kind: 'like', postId });
    }
    const reposters = await sql<Row[]>`
      select distinct user_id from reposts
      where post_id = ${postId} and user_id <> ${owner} ${actorId ? sql`and user_id <> ${actorId}` : sql``}`;
    await Promise.all(reposters.map((r) =>
      insertRow({ recipientId: r.userId as string, actorId, guest, kind: 'like_repost', postId }),
    ));
  } catch (e) {
    console.error('recordLikeActivity', e);
  }
}

export async function removeLikeActivity(actor: Actor, postId: string) {
  try {
    await ensureActivities();
    if (actor.role === 'guest') return;
    await sql`delete from activities where actor_id = ${actor.id} and post_id = ${postId} and kind in ('like','like_repost')`;
  } catch (e) {
    console.error('removeLikeActivity', e);
  }
}

/** Posting ulang video/postingan -> beri tahu pemilik + orang lain yang sudah memposting ulang video yang sama. */
export async function recordRepostActivity(actor: Actor, postId: string) {
  try {
    await ensureActivities();
    const [p] = await sql<Row[]>`select author_id from posts where id = ${postId}`;
    if (!p) return;
    const owner = p.authorId as string;
    await sql`delete from activities where actor_id = ${actor.id} and post_id = ${postId} and kind in ('repost','repost_same')`;
    if (owner !== actor.id) {
      await insertRow({ recipientId: owner, actorId: actor.id, kind: 'repost', postId });
    }
    const others = await sql<Row[]>`
      select distinct user_id from reposts
      where post_id = ${postId} and user_id <> ${actor.id} and user_id <> ${owner}`;
    await Promise.all(others.map((r) =>
      insertRow({ recipientId: r.userId as string, actorId: actor.id, kind: 'repost_same', postId }),
    ));
  } catch (e) {
    console.error('recordRepostActivity', e);
  }
}

export async function removeRepostActivity(actorId: string, postId: string) {
  try {
    await ensureActivities();
    await sql`delete from activities where actor_id = ${actorId} and post_id = ${postId} and kind in ('repost','repost_same')`;
  } catch (e) {
    console.error('removeRepostActivity', e);
  }
}

/** Bagikan video/postingan -> beri tahu pemilik (anti-spam: jeda 60 detik per pengguna+postingan). */
export async function recordShareActivity(actor: Actor, postId: string) {
  try {
    await ensureActivities();
    const [p] = await sql<Row[]>`select author_id from posts where id = ${postId}`;
    if (!p) return;
    const owner = p.authorId as string;
    const guest = actor.role === 'guest';
    const actorId = guest ? null : actor.id;
    if (!guest && owner === actor.id) return;
    const [dup] = await sql<Row[]>`
      select 1 from activities
      where recipient_id = ${owner} and actor_id is not distinct from ${actorId} and guest = ${guest}
        and post_id = ${postId} and kind = 'share' and created_at > ${Date.now() - 60_000}
      limit 1`;
    if (dup) return;
    await insertRow({ recipientId: owner, actorId, guest, kind: 'share', postId });
  } catch (e) {
    console.error('recordShareActivity', e);
  }
}

/** Komentar / balasan -> beri tahu pemilik postingan (dan penulis komentar induk bila membalas). */
export async function recordCommentActivity(actor: Actor, postId: string, commentId: string, parentId: string | null, text: string) {
  try {
    await ensureActivities();
    const [p] = await sql<Row[]>`select author_id from posts where id = ${postId}`;
    if (!p) return;
    const owner = p.authorId as string;
    const guest = actor.role === 'guest';
    const actorId = guest ? null : actor.id;
    if (guest || owner !== actor.id) {
      await insertRow({ recipientId: owner, actorId, guest, kind: 'comment', postId, commentId, text });
    }
    if (parentId) {
      const [parent] = await sql<Row[]>`select author_id, guest from comments where id = ${parentId}`;
      const pOwner = parent && !parent.guest ? (parent.authorId as string) : null;
      if (pOwner && pOwner !== owner && (guest || pOwner !== actor.id)) {
        await insertRow({ recipientId: pOwner, actorId, guest, kind: 'reply', postId, commentId, text });
      }
    }
  } catch (e) {
    console.error('recordCommentActivity', e);
  }
}

/** Pengikut baru. */
export async function recordFollowActivity(actorId: string, targetId: string) {
  try {
    await ensureActivities();
    if (actorId === targetId) return;
    await sql`delete from activities where actor_id = ${actorId} and recipient_id = ${targetId} and kind = 'follow'`;
    await insertRow({ recipientId: targetId, actorId, kind: 'follow' });
  } catch (e) {
    console.error('recordFollowActivity', e);
  }
}

export async function removeFollowActivity(actorId: string, targetId: string) {
  try {
    await ensureActivities();
    await sql`delete from activities where actor_id = ${actorId} and recipient_id = ${targetId} and kind = 'follow'`;
  } catch (e) {
    console.error('removeFollowActivity', e);
  }
}

export async function listActivities(meId: string, limit = 50): Promise<{ items: ActivityItem[]; unread: number }> {
  await ensureActivities();
  const [meRow] = await sql<Row[]>`select activity_read_at from users where id = ${meId}`;
  const readAt = (meRow?.activityReadAt as number) ?? 0;

  const [rows, countRow] = await Promise.all([
    sql<Row[]>`
      select a.id, a.kind, a.guest, a.post_id, a.comment_id, a.text, a.created_at,
        p.media_type, p.media_file,
        exists(select 1 from follows f where f.follower_id = ${meId} and f.followee_id = u.id) as is_following,
        ${userCols()}
      from activities a
      left join users u on u.id = a.actor_id and not a.guest
      left join posts p on p.id = a.post_id
      where a.recipient_id = ${meId}
      order by a.created_at desc
      limit ${limit}`,
    sql<Row[]>`select count(*)::int as n from activities where recipient_id = ${meId} and created_at > ${readAt}`,
  ]);

  const items: ActivityItem[] = rows.map((r) => ({
    id: r.id,
    kind: r.kind as ActivityKind,
    actor: r.guest ? SOMEONE : rowUser(r),
    postId: r.postId ?? null,
    commentId: r.commentId ?? null,
    text: r.text ?? '',
    createdAt: r.createdAt,
    isVideo: r.mediaType === 'video',
    thumb: r.mediaFile ?? null,
    isFollowing: !!r.isFollowing,
    unread: r.createdAt > readAt,
  }));
  return { items, unread: (countRow[0]?.n as number) ?? 0 };
}

export async function markActivitiesRead(meId: string) {
  await ensureActivities();
  await sql`update users set activity_read_at = ${Date.now()} where id = ${meId}`;
}

/** Jumlah aktivitas yang belum dibuka (untuk bubble di navbar Pesan). */
export async function activityUnread(meId: string): Promise<number> {
  await ensureActivities();
  const [r] = await sql<Row[]>`
    select count(*)::int as n from activities a join users u on u.id = a.recipient_id
    where a.recipient_id = ${meId} and a.created_at > u.activity_read_at`;
  return (r?.n as number) ?? 0;
}
