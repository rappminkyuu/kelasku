import { randomInt } from 'crypto';
import { sql } from '../db';
import { once } from '../once';
import type { PublicUser } from '../types';
import { addPlayer, createRoom, due, getP, removePlayer, tick, viewOf, type Msg, type Result, type Room } from './engine';

/** Tabel khusus Werewolf. Chat game terpisah total dari Pesan sehari-hari. */
let ready: Promise<void> | null = null;
export function ensureWw(): Promise<void> {
  return (ready ??= once('werewolf-1', async () => {
    await sql`create table if not exists ww_rooms (
      code text primary key, state text not null, uids text[] not null, is_public boolean not null,
      in_game boolean not null, updated_at bigint not null)`;
    await sql`create table if not exists ww_seen (
      code text not null, user_id text not null, seen_at bigint not null, primary key (code, user_id))`;
    await sql`create table if not exists ww_messages (
      id bigserial primary key, code text not null, round integer not null, vis text[], data text not null)`;
    await sql`create index if not exists ww_messages_room on ww_messages (code, round, id)`;
    await sql`create table if not exists ww_games (
      id text primary key, ended_at bigint not null, uids text[] not null, data text not null)`;
    await sql`create table if not exists ww_stats (
      user_id text primary key references users(id) on delete cascade, games integer not null default 0, wins integer not null default 0,
      wolf_games integer not null default 0, wolf_wins integer not null default 0, survived integer not null default 0)`;
    await sql`alter table ww_rooms enable row level security`;
    await sql`alter table ww_seen enable row level security`;
    await sql`alter table ww_messages enable row level security`;
    await sql`alter table ww_games enable row level security`;
    await sql`alter table ww_stats enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}

const ONLINE_MS = 15000;
const LOBBY_GONE_MS = 90000; // pemain lobby yang menutup halaman dikeluarkan
const GAME_GONE_MS = 180000; // game yang semua pemainnya pergi dibubarkan

type Tx = any;
const pack = (room: Room) => JSON.stringify({ ...room, now: 0, out: [], finished: undefined });
const unpack = (s: string): Room => ({ ...(JSON.parse(s) as Room), now: Date.now(), out: [] });
const members = (room: Room) => room.players.filter((p) => !p.left).map((p) => p.uid);

async function seenMap(q: Tx, code: string) {
  const rows = await q`select user_id, seen_at from ww_seen where code = ${code}`;
  return new Map<string, number>(rows.map((r: any) => [r.userId, Number(r.seenAt)]));
}
export const touch = (code: string, uid: string) =>
  sql`insert into ww_seen (code, user_id, seen_at) values (${code}, ${uid}, ${Date.now()})
      on conflict (code, user_id) do update set seen_at = excluded.seen_at`;

const gone = (room: Room, seen: Map<string, number>, uid: string, ms: number) => room.now - (seen.get(uid) ?? 0) > ms;
const needsSweep = (room: Room, seen: Map<string, number>) =>
  room.step === 'lobby'
    ? room.players.some((p) => gone(room, seen, p.uid, LOBBY_GONE_MS))
    : room.players.every((p) => p.left || gone(room, seen, p.uid, GAME_GONE_MS));

async function dropRoom(q: Tx, code: string) {
  await q`delete from ww_rooms where code = ${code}`;
  await q`delete from ww_messages where code = ${code}`;
  await q`delete from ww_seen where code = ${code}`;
}

async function insertMsgs(q: Tx, code: string, round: number, list: Msg[]) {
  for (const { vis, ...m } of list) {
    await q`insert into ww_messages (code, round, vis, data) values (${code}, ${round}, ${vis}, ${JSON.stringify(m)})`;
  }
}

/** Game selesai: simpan riwayat + replay, catat statistik, kosongkan chat game. */
async function archive(q: Tx, room: Room, res: Result) {
  const old = await q`select data from ww_messages where code = ${room.code} and round = ${room.round} order by id`;
  const log = [...old.map((r: any) => JSON.parse(r.data)), ...room.out.map(({ vis: _v, ...m }) => m)];
  const uids = res.players.map((p) => p.uid);
  await q`insert into ww_games (id, ended_at, uids, data) values (${res.id}, ${res.endedAt}, ${uids}, ${JSON.stringify({ ...res, log })})
    on conflict do nothing`;
  for (const p of res.players) {
    const wolf = p.team0 === 'wolf';
    await q`insert into ww_stats (user_id, games, wins, wolf_games, wolf_wins, survived)
      select id, 1, ${p.win ? 1 : 0}, ${wolf ? 1 : 0}, ${wolf && p.win ? 1 : 0}, ${p.alive ? 1 : 0} from users where id = ${p.uid}
      on conflict (user_id) do update set games = ww_stats.games + excluded.games, wins = ww_stats.wins + excluded.wins,
        wolf_games = ww_stats.wolf_games + excluded.wolf_games, wolf_wins = ww_stats.wolf_wins + excluded.wolf_wins,
        survived = ww_stats.survived + excluded.survived`;
  }
  await q`delete from ww_messages where code = ${room.code}`;
  // ronde baru untuk lobby: chat mulai bersih
  room.round++;
  room.out = [{ ch: 'main', kind: 'sys', text: `${res.title}\n\n🎭 *Role semua pemain*\n${res.reveal}`, vis: null, t: room.now, phase: 'lobby', night: 0 }];
}

/**
 * Semua perubahan room lewat sini: baris room dikunci, fase yang waktunya habis dimajukan,
 * perubahan dijalankan, lalu disimpan. Jadi aksi bersamaan dari banyak HP tidak saling menimpa.
 * Mengembalikan null kalau room tidak ada.
 */
export async function withRoom<T>(code: string, fn: (room: Room, q: Tx) => T | Promise<T>): Promise<{ value: T } | null> {
  await ensureWw();
  const result = await sql.begin(async (q: Tx) => {
    const [row] = await q`select state from ww_rooms where code = ${code} for update`;
    if (!row) return null;
    const room = unpack(row.state);
    const seen = await seenMap(q, code);
    if (room.step === 'lobby') {
      for (const p of [...room.players]) if (gone(room, seen, p.uid, LOBBY_GONE_MS)) removePlayer(room, p.uid);
    } else if (needsSweep(room, seen)) {
      await dropRoom(q, code);
      return null;
    }
    tick(room);
    const value = await fn(room, q);
    if (!room.players.some((p) => !p.left)) {
      if (room.finished) await archive(q, room, room.finished);
      await dropRoom(q, code);
      return { value };
    }
    if (room.finished) await archive(q, room, room.finished);
    await q`update ww_rooms set state = ${pack(room)}, uids = ${members(room)}, is_public = ${room.isPublic},
      in_game = ${room.step !== 'lobby'}, updated_at = ${room.now} where code = ${code}`;
    await insertMsgs(q, code, room.round, room.out);
    return { value };
  });
  return result as { value: T } | null;
}

export async function roomOfUser(uid: string): Promise<string | null> {
  await ensureWw();
  const [row] = await sql`select code from ww_rooms where ${uid} = any(uids) limit 1`;
  return row?.code ?? null;
}

export async function newRoom(me: PublicUser, isPublic: boolean): Promise<string> {
  await ensureWw();
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 10; i++) {
    const code = Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join('');
    const room = createRoom(code, isPublic, Date.now());
    addPlayer(room, me);
    await touch(code, me.id);
    const rows = await sql`insert into ww_rooms (code, state, uids, is_public, in_game, updated_at)
      values (${code}, ${pack(room)}, ${members(room)}, ${isPublic}, false, ${room.now}) on conflict do nothing returning code`;
    if (rows.length) return code;
  }
  throw new Error('Gagal membuat room, coba lagi');
}

/** Dipanggil tiap polling. */
export async function readRoom(code: string, uid: string, after: number, round: number) {
  await ensureWw();
  let [row] = await sql`select state from ww_rooms where code = ${code}`;
  if (!row) return null;
  let room = unpack(row.state);
  if (!getP(room, uid) || getP(room, uid)!.left) return null;
  await touch(code, uid);
  let seen = await seenMap(sql, code);
  if (due(room, room.now) || needsSweep(room, seen)) {
    if (!(await withRoom(code, () => {}))) return null;
    [row] = await sql`select state from ww_rooms where code = ${code}`;
    if (!row) return null;
    room = unpack(row.state);
    if (!getP(room, uid)) return null;
    seen = await seenMap(sql, code);
  }
  const from = round === room.round ? after : 0;
  const rows = await sql`select id, data from (
      select id, data from ww_messages where code = ${code} and round = ${room.round} and id > ${from}
        and (vis is null or ${uid} = any(vis)) order by id desc limit 300) x order by id`;
  return {
    view: viewOf(room, uid, (u) => room.now - (seen.get(u) ?? 0) < ONLINE_MS),
    messages: rows.map((r: any) => ({ id: Number(r.id), ...(JSON.parse(r.data) as Omit<Msg, 'vis'>) })),
  };
}

export async function overview(uid: string) {
  await ensureWw();
  const fresh = Date.now() - LOBBY_GONE_MS;
  // room yang sudah ditinggalkan semua orang dibersihkan di sini
  const dead = await sql`select r.code from ww_rooms r where not exists (
    select 1 from ww_seen s where s.code = r.code and s.seen_at > ${Date.now() - GAME_GONE_MS})`;
  for (const r of dead) await dropRoom(sql, r.code);
  const [rows, mine, top, games] = await Promise.all([
    sql`select r.code, r.state from ww_rooms r where r.is_public and not r.in_game
      and exists (select 1 from ww_seen s where s.code = r.code and s.seen_at > ${fresh}) order by r.updated_at desc limit 20`,
    roomOfUser(uid),
    sql`select s.*, u.name, u.avatar from ww_stats s join users u on u.id = s.user_id`,
    sql`select data from ww_games where ${uid} = any(uids) order by ended_at desc limit 30`,
  ]);
  return {
    mine,
    rooms: rows.map((r: any) => {
      const room = JSON.parse(r.state) as Room;
      return { code: r.code as string, host: room.players.find((p) => p.uid === room.host)?.name ?? '?', count: room.players.length };
    }),
    stats: top.map((s: any) => ({ id: s.userId as string, name: s.name as string, avatar: s.avatar as string | null, games: s.games as number, wins: s.wins as number, wolfWins: s.wolfWins as number })),
    history: games.map((g: any) => {
      const { log: _l, ...r } = JSON.parse(g.data) as Result & { log: unknown };
      return r;
    }),
  };
}

export async function getGame(id: string, uid: string) {
  await ensureWw();
  const [row] = await sql`select data from ww_games where id = ${id} and ${uid} = any(uids)`;
  return row ? (JSON.parse(row.data) as Result & { log: Omit<Msg, 'vis'>[] }) : null;
}
