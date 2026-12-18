import { randomUUID } from 'crypto';
import { sql } from './db';
import { removeUpload } from './files';
import { rowMedia, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_CHANNEL_NAME = 50;
export const MAX_CHANNEL_DESC = 300;
export const MAX_CHANNEL_TEXT = 2000;

export type ChannelRole = 'admin' | 'follower';

export interface ChannelSummary {
  id: string;
  name: string;
  description: string;
  avatar: string | null;
  members: number;
  /** Peran kamu di saluran ini; null = belum mengikuti. */
  role: ChannelRole | null;
  preview: string;
  lastAt: number;
}
/**
 * Pesan saluran ANONIM: sengaja tidak ada data pengirim, baik di database maupun di tampilan.
 */
export interface ChannelMessage { id: string; text: string; media: Media | null; sticker: string | null; createdAt: number }
export interface ChannelMember { user: PublicUser; role: ChannelRole }
export interface ChannelInfo {
  id: string;
  name: string;
  description: string;
  avatar: string | null;
  members: number;
  role: ChannelRole | null;
  /** Daftar anggota hanya dikirim ke admin saluran (untuk mengundang); pengikut tidak melihatnya. */
  roster: ChannelMember[] | null;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');

export async function listChannels(meId: string): Promise<ChannelSummary[]> {
  const rows = await sql<Row[]>`
    select c.id, c.name, c.description, c.avatar, c.updated_at, me.role as my_role,
      (select count(*) from channel_members x where x.channel_id = c.id)::int as members,
      lm.text as last_text, lm.media_type as last_media, lm.sticker as last_sticker, lm.created_at as last_at
    from channels c
    left join channel_members me on me.channel_id = c.id and me.user_id = ${meId}
    left join lateral (
      select text, media_type, sticker, created_at from channel_messages m where m.channel_id = c.id order by created_at desc limit 1
    ) lm on true
    order by coalesce(lm.created_at, c.created_at) desc`;
  return rows.map((r): ChannelSummary => ({
    id: r.id,
    name: r.name,
    description: r.description,
    avatar: r.avatar ?? null,
    members: r.members,
    role: r.myRole ?? null,
    preview: r.lastText || (r.lastSticker ? 'Stiker' : r.lastMedia ? (r.lastMedia === 'video' ? 'Video' : 'Foto') : 'Belum ada pesan'),
    lastAt: r.lastAt ?? r.updatedAt,
  }));
}

export async function getChannel(meId: string, id: string): Promise<ChannelInfo | null> {
  const [c] = await sql<Row[]>`
    select c.id, c.name, c.description, c.avatar, me.role as my_role,
      (select count(*) from channel_members x where x.channel_id = c.id)::int as members
    from channels c left join channel_members me on me.channel_id = c.id and me.user_id = ${meId}
    where c.id = ${id}`;
  if (!c) return null;
  let roster: ChannelMember[] | null = null;
  if (c.myRole === 'admin') {
    const rows = await sql<Row[]>`
      select cm.role, ${userCols()} from channel_members cm join users u on u.id = cm.user_id
      where cm.channel_id = ${id} order by cm.role, cm.joined_at`;
    roster = rows.map((r) => ({ user: rowUser(r), role: r.role }));
  }
  return { id: c.id, name: c.name, description: c.description, avatar: c.avatar ?? null, members: c.members, role: c.myRole ?? null, roster };
}

/** Pesan terbaru (maks 200). Hanya untuk anggota; mengembalikan null kalau bukan anggota. */
export async function getMessages(meId: string, id: string): Promise<ChannelMessage[] | null> {
  const [mem] = await sql`select 1 from channel_members where channel_id = ${id} and user_id = ${meId}`;
  if (!mem) return null;
  const rows = await sql<Row[]>`
    select id, text, sticker, media_type, media_file, media_w, media_h, created_at
    from channel_messages where channel_id = ${id} order by created_at desc limit 200`;
  return rows.reverse().map((r) => ({ id: r.id, text: r.text, media: rowMedia(r), sticker: r.sticker ?? null, createdAt: r.createdAt }));
}

const isAdmin = async (meId: string, id: string) =>
  !!(await sql`select 1 from channel_members where channel_id = ${id} and user_id = ${meId} and role = 'admin'`).length;

export async function createChannel(meId: string, rawName: unknown, rawDesc: unknown) {
  const name = clean(rawName, MAX_CHANNEL_NAME);
  if (!name) return { error: 'Nama saluran tidak boleh kosong' } as const;
  const description = clean(rawDesc, MAX_CHANNEL_DESC);
  const id = randomUUID();
  const now = Date.now();
  await sql.begin(async (tx) => {
    await tx`insert into channels (id, name, description, created_at, updated_at) values (${id}, ${name}, ${description}, ${now}, ${now})`;
    await tx`insert into channel_members (channel_id, user_id, role, joined_at) values (${id}, ${meId}, 'admin', ${now})`;
  });
  return { id } as const;
}

export async function postMessage(meId: string, id: string, rawText: unknown, media: Media | null, sticker: string | null = null): Promise<ChannelMessage | null> {
  const text = sticker ? '' : clean(rawText, MAX_CHANNEL_TEXT);
  if (sticker) media = null;
  if (!text && !media && !sticker) return null;
  if (!(await isAdmin(meId, id))) return null;
  const msg: ChannelMessage = { id: randomUUID(), text, media, sticker, createdAt: Date.now() };
  await sql.begin(async (tx) => {
    await tx`
      insert into channel_messages (id, channel_id, text, media_type, media_file, media_w, media_h, sticker, created_at)
      values (${msg.id}, ${id}, ${text}, ${media?.type ?? null}, ${media?.file ?? null}, ${media?.w ?? null}, ${media?.h ?? null}, ${sticker}, ${msg.createdAt})`;
    await tx`update channels set updated_at = ${msg.createdAt} where id = ${id}`;
  });
  return msg;
}

export async function deleteMessage(meId: string, id: string, messageId: string) {
  if (!(await isAdmin(meId, id))) return false;
  const [m] = await sql`delete from channel_messages where id = ${messageId} and channel_id = ${id} returning media_file`;
  if (!m) return false;
  await removeUpload(m.mediaFile);
  return true;
}

export type ChannelOp =
  | { op: 'follow' }
  | { op: 'unfollow' }
  | { op: 'invite'; userIds: unknown }
  | { op: 'invite_admin'; userIds: unknown }
  | { op: 'edit'; name: unknown; description: unknown }
  | { op: 'avatar'; avatar: string | null };

type Result = { ok: true; error?: undefined; status?: undefined } | { error: string; status: number; ok?: undefined };
const strings = (v: unknown) => [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])];

/** Pengikut & admin tanpa batas jumlah. Mengundang admin hanya boleh dilakukan admin saluran. */
export async function editChannel(meId: string, id: string, a: ChannelOp): Promise<Result> {
  const [c] = await sql`select 1 from channels where id = ${id}`;
  if (!c) return { error: 'Saluran tidak ditemukan', status: 404 };
  const now = Date.now();

  if (a.op === 'follow') {
    await sql`insert into channel_members (channel_id, user_id, role, joined_at) values (${id}, ${meId}, 'follower', ${now}) on conflict do nothing`;
    return { ok: true };
  }

  if (a.op === 'unfollow') {
    return sql.begin(async (tx): Promise<Result> => {
      const [mem] = await tx`select role from channel_members where channel_id = ${id} and user_id = ${meId} for update`;
      if (!mem) return { ok: true };
      if (mem.role === 'admin') {
        const [other] = await tx`select 1 from channel_members where channel_id = ${id} and role = 'admin' and user_id <> ${meId}`;
        if (!other) return { error: 'Kamu admin terakhir. Jadikan orang lain admin dulu, atau hapus saluran.', status: 400 };
      }
      await tx`delete from channel_members where channel_id = ${id} and user_id = ${meId}`;
      return { ok: true };
    });
  }

  if (!(await isAdmin(meId, id))) return { error: 'Khusus admin saluran', status: 403 };

  if (a.op === 'edit') {
    const name = clean(a.name, MAX_CHANNEL_NAME);
    if (!name) return { error: 'Nama saluran tidak boleh kosong', status: 400 };
    await sql`update channels set name = ${name}, description = ${clean(a.description, MAX_CHANNEL_DESC)} where id = ${id}`;
    return { ok: true };
  }

  if (a.op === 'avatar') {
    const [old] = await sql`select avatar from channels where id = ${id}`;
    await sql`update channels set avatar = ${a.avatar} where id = ${id}`;
    if (old?.avatar && old.avatar !== a.avatar) await removeUpload(old.avatar);
    return { ok: true };
  }

  const ids = strings(a.userIds);
  if (!ids.length) return { error: 'Pilih minimal satu orang', status: 400 };
  const users = await sql`select id from users where id in ${sql(ids)}`;
  if (!users.length) return { error: 'Pengguna tidak ditemukan', status: 400 };
  const rows = users.map((u) => ({ channel_id: id, user_id: u.id as string, role: a.op === 'invite_admin' ? 'admin' : 'follower', joined_at: now }));
  if (a.op === 'invite_admin') {
    await sql`insert into channel_members ${sql(rows)} on conflict (channel_id, user_id) do update set role = 'admin'`;
  } else {
    await sql`insert into channel_members ${sql(rows)} on conflict do nothing`; // admin tidak diturunkan jadi pengikut
  }
  return { ok: true };
}

/** Hapus saluran: admin saluran atau admin aplikasi. Mengembalikan false kalau tidak berhak / tidak ada. */
export async function deleteChannel(me: PublicUser, id: string) {
  if (me.role !== 'admin' && !(await isAdmin(me.id, id))) return false;
  const files = await sql<Row[]>`select media_file from channel_messages where channel_id = ${id} and media_file is not null`;
  const [ch] = await sql`select avatar from channels where id = ${id}`;
  const del = await sql`delete from channels where id = ${id} returning 1`;
  if (!del.length) return false;
  await Promise.all([...files.map((r) => removeUpload(r.mediaFile)), removeUpload(ch?.avatar)]);
  return true;
}
