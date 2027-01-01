import { randomUUID } from 'crypto';
import { sql } from './db';
import { removeUpload } from './files';
import { INSTANT_TTL, MAX_INSTANT_CAPTION, MAX_INSTANT_COMMENT } from './instantShared';
import { ensureInstants } from './instantsDb';
import { notifyUsers } from './push';
import { rowUser, userCols } from './queries';
import { getObjectBytes, putObject } from './r2';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export interface InstantCard { id: string; author: PublicUser; caption: string; createdAt: number }
export interface InstantMine { id: string; caption: string; createdAt: number; viewCount: number; reactionCount: number; commentCount: number }
export interface InstantReaction { user: PublicUser; emoji: string; at: number }
export interface InstantComment { id: string; user: PublicUser; text: string; createdAt: number }
export interface InstantDetail {
  id: string; caption: string; createdAt: number;
  viewers: { user: PublicUser; at: number }[];
  reactions: InstantReaction[];
  comments: InstantComment[];
}

const cutoff = () => Date.now() - INSTANT_TTL;

/**
 * Foto disimpan dengan nama acak yang TIDAK pernah dikirim ke browser mana pun.
 * Satu-satunya jalan melihatnya adalah lewat API, yang memeriksa hak akses dulu.
 */
export async function createInstant(meId: string, bytes: Buffer, rawCaption: unknown) {
  await ensureInstants();
  const id = randomUUID();
  const file = `instant-${randomUUID()}.jpg`;
  const caption = typeof rawCaption === 'string' ? rawCaption.replace(/\s+/g, ' ').trim().slice(0, MAX_INSTANT_CAPTION) : '';
  await putObject(file, bytes, 'image/jpeg');
  await sql`insert into instants (id, author_id, caption, file, created_at) values (${id}, ${meId}, ${caption}, ${file}, ${Date.now()})`;
  return id;
}

/** Tumpukan foto orang lain yang belum kamu lihat dan belum lewat 24 jam. */
export async function listInbox(meId: string): Promise<InstantCard[]> {
  await ensureInstants();
  const rows = await sql<Row[]>`
    select i.id, i.caption, i.created_at, ${userCols()}
    from instants i join users u on u.id = i.author_id
    where i.created_at > ${cutoff()} and i.author_id <> ${meId}
      and not exists(select 1 from instant_views v where v.instant_id = i.id and v.user_id = ${meId})
    order by i.created_at desc limit 50`;
  return rows.map((r) => ({ id: r.id, author: rowUser(r), caption: r.caption, createdAt: Number(r.createdAt) }));
}

/** Sekali lihat: hanya permintaan PERTAMA yang mendapat isi foto. null = sudah dilihat / berakhir / bukan untukmu. */
export async function openInstant(meId: string, id: string): Promise<Uint8Array | null> {
  await ensureInstants();
  const [i] = await sql<Row[]>`
    select i.file from instants i
    where i.id = ${id} and i.author_id <> ${meId} and i.created_at > ${cutoff()}
      and not exists(select 1 from instant_views v where v.instant_id = i.id and v.user_id = ${meId})`;
  if (!i) return null;
  // Ambil dulu, baru tandai: kalau penyimpanan sedang gagal, kesempatan lihatnya tidak hangus.
  const bytes = await getObjectBytes(i.file);
  const first = await sql`
    insert into instant_views (instant_id, user_id, viewed_at) values (${id}, ${meId}, ${Date.now()})
    on conflict do nothing returning 1`;
  return first.length ? bytes : null;
}

/** Bereaksi / berkomentar hanya boleh oleh orang yang sudah membuka fotonya. Mengembalikan pemilik foto. */
async function viewedOwner(meId: string, id: string): Promise<string | null> {
  await ensureInstants();
  const [i] = await sql<Row[]>`
    select i.author_id from instants i join instant_views v on v.instant_id = i.id and v.user_id = ${meId}
    where i.id = ${id} and i.created_at > ${cutoff()}`;
  return i?.authorId ?? null;
}

export async function reactInstant(me: PublicUser, id: string, emoji: string) {
  const owner = await viewedOwner(me.id, id);
  if (!owner) return false;
  // Emoji yang sama diketuk lagi = terbang lagi di layar pemilik.
  await sql`
    insert into instant_reactions (instant_id, user_id, emoji, created_at) values (${id}, ${me.id}, ${emoji}, ${Date.now()})
    on conflict (instant_id, user_id, emoji) do update set created_at = excluded.created_at, shown = false`;
  await notifyUsers([owner], { title: `${me.name} bereaksi ${emoji} di instant-mu`, body: 'Ketuk untuk melihat', url: '/instant/arsip', tag: `instant-react:${id}:${me.id}` });
  return true;
}

export async function commentInstant(me: PublicUser, id: string, raw: unknown): Promise<InstantComment | null> {
  const text = typeof raw === 'string' ? raw.trim().slice(0, MAX_INSTANT_COMMENT) : '';
  if (!text) return null;
  const owner = await viewedOwner(me.id, id);
  if (!owner) return null;
  const c = { id: randomUUID(), user: me, text, createdAt: Date.now() };
  await sql`insert into instant_comments (id, instant_id, user_id, text, created_at) values (${c.id}, ${id}, ${me.id}, ${text}, ${c.createdAt})`;
  await notifyUsers([owner], { title: `${me.name} mengomentari instant-mu`, body: text.slice(0, 120), url: '/instant/arsip', tag: `instant-comment:${id}` });
  return c;
}

/* ───────────── Khusus pemilik (tempat simpan) ───────────── */

export async function listMine(meId: string): Promise<InstantMine[]> {
  await ensureInstants();
  const rows = await sql<Row[]>`
    select i.id, i.caption, i.created_at,
      (select count(*) from instant_views v where v.instant_id = i.id)::int as view_count,
      (select count(*) from instant_reactions r where r.instant_id = i.id)::int as reaction_count,
      (select count(*) from instant_comments c where c.instant_id = i.id)::int as comment_count
    from instants i where i.author_id = ${meId} order by i.created_at desc`;
  return rows.map((r) => ({ id: r.id, caption: r.caption, createdAt: Number(r.createdAt), viewCount: r.viewCount, reactionCount: r.reactionCount, commentCount: r.commentCount }));
}

export async function ownPhoto(meId: string, id: string): Promise<Uint8Array | null> {
  await ensureInstants();
  const [i] = await sql<Row[]>`select file from instants where id = ${id} and author_id = ${meId}`;
  return i ? getObjectBytes(i.file) : null;
}

export async function getDetail(meId: string, id: string): Promise<InstantDetail | null> {
  await ensureInstants();
  const [i] = await sql<Row[]>`select id, caption, created_at from instants where id = ${id} and author_id = ${meId}`;
  if (!i) return null;
  const [viewers, reactions, comments] = await Promise.all([
    sql<Row[]>`select v.viewed_at, ${userCols()} from instant_views v join users u on u.id = v.user_id where v.instant_id = ${id} order by v.viewed_at desc`,
    sql<Row[]>`select r.emoji, r.created_at, ${userCols()} from instant_reactions r join users u on u.id = r.user_id where r.instant_id = ${id} order by r.created_at`,
    sql<Row[]>`select c.id as c_id, c.text, c.created_at, ${userCols()} from instant_comments c join users u on u.id = c.user_id where c.instant_id = ${id} order by c.created_at`,
  ]);
  await sql`update instant_reactions set shown = true where instant_id = ${id} and not shown`;
  return {
    id: i.id, caption: i.caption, createdAt: Number(i.createdAt),
    viewers: viewers.map((r) => ({ user: rowUser(r), at: Number(r.viewedAt) })),
    reactions: reactions.map((r) => ({ user: rowUser(r), emoji: r.emoji, at: Number(r.createdAt) })),
    comments: comments.map((r) => ({ id: r.cId, user: rowUser(r), text: r.text, createdAt: Number(r.createdAt) })),
  };
}

/** Reaksi baru di semua instant-mu yang belum sempat "diterbangkan". */
export async function takeBurst(meId: string): Promise<string[]> {
  await ensureInstants();
  const rows = await sql<Row[]>`
    update instant_reactions r set shown = true from instants i
    where i.id = r.instant_id and i.author_id = ${meId} and not r.shown
    returning r.emoji`;
  return rows.map((r) => r.emoji as string);
}

export async function deleteInstant(me: PublicUser, id: string) {
  await ensureInstants();
  const done = await sql<Row[]>`
    delete from instants where id = ${id} ${me.role === 'admin' ? sql`` : sql`and author_id = ${me.id}`} returning file`;
  if (!done.length) return false;
  await removeUpload(done[0].file);
  return true;
}
