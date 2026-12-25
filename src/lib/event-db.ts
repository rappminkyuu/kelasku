import { sql } from './db';
import { findReward, SHOP, type Reward } from './coins';
import { EVENTS } from './events';
import { once } from './once';

let ready: Promise<void> | null = null;
export function ensureEvents(): Promise<void> {
  return (ready ??= once('event-2', async () => {
    await sql`create table if not exists event_posts (
      id uuid primary key, event_id text not null, user_id text not null references users(id) on delete cascade,
      caption text not null, media jsonb not null, created_at bigint not null)`;
    await sql`create table if not exists event_claims (
      event_id text not null, user_id text not null references users(id) on delete cascade,
      used boolean not null default true, primary key (event_id, user_id))`;
    await sql`create table if not exists event_equip (
      user_id text primary key references users(id) on delete cascade, frame text, cover text)`;
    await sql`alter table event_equip enable row level security`;
    await sql`alter table event_posts enable row level security`;
    await sql`alter table event_claims enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}

/** Border dan sampul yang sedang dipasang user. */
export async function equipped(userId: string) {
  await ensureEvents();
  const [row] = await sql`select frame, cover from event_equip where user_id = ${userId}`;
  return { frame: findReward(row?.frame ?? '')?.frame ?? null, cover: findReward(row?.cover ?? '')?.cover ?? null };
}

/** Isi inventory: hadiah event yang sudah diklaim + barang yang dibeli di toko. */
export async function inventory(userId: string) {
  await ensureEvents();
  const rows = await sql`select event_id from event_claims where user_id = ${userId}`;
  const [row] = await sql`select frame, cover from event_equip where user_id = ${userId}`;
  return {
    owned: ([...EVENTS, ...SHOP] as Reward[]).filter((e) => rows.some((r) => r.eventId === e.id)),
    frame: (row?.frame ?? null) as string | null,
    cover: (row?.cover ?? null) as string | null,
  };
}

/** Semua border yang sedang dipasang, untuk ditampilkan di mana pun foto profil muncul. */
export async function allFrames() {
  await ensureEvents();
  const rows = await sql`select u.name, u.avatar, q.frame from event_equip q join users u on u.id = q.user_id where q.frame is not null`;
  const out: Record<string, string> = {};
  for (const r of rows) {
    const src = findReward(r.frame)?.frame;
    if (src) out[r.avatar ?? `nama:${r.name}`] = src;
  }
  return out;
}
