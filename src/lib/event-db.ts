import { sql } from './db';
import { findEvent } from './events';
import { once } from './once';

let ready: Promise<void> | null = null;
export function ensureEvents(): Promise<void> {
  return (ready ??= once('event-1', async () => {
    await sql`create table if not exists event_posts (
      id uuid primary key, event_id text not null, user_id text not null references users(id) on delete cascade,
      caption text not null, media jsonb not null, created_at bigint not null)`;
    await sql`create table if not exists event_claims (
      event_id text not null, user_id text not null references users(id) on delete cascade,
      used boolean not null default true, primary key (event_id, user_id))`;
    await sql`alter table event_posts enable row level security`;
    await sql`alter table event_claims enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}

/** Hadiah event yang sedang dipakai user (bingkai + sampul), atau null. */
export async function usedReward(userId: string) {
  await ensureEvents();
  const [row] = await sql`select event_id from event_claims where user_id = ${userId} and used limit 1`;
  const e = row && findEvent(row.eventId);
  return e ? { frame: e.frame, cover: e.cover } : null;
}
