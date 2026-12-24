import { sql } from './db';
import { once } from './once';

let ready: Promise<void> | null = null;
export function ensureLive(): Promise<void> {
  return (ready ??= once('live-2', async () => {
    await sql`create table if not exists live_events (
      id uuid primary key, title text not null, started_at bigint not null, ended_at bigint)`;
    await sql`create table if not exists live_posts (
      id uuid primary key, event_id uuid not null references live_events(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      text text not null default '', media jsonb, created_at bigint not null)`;
    await sql`create index if not exists live_posts_event on live_posts (event_id, created_at)`;
    await sql`create table if not exists live_comments (
      id uuid primary key, event_id uuid not null references live_events(id) on delete cascade,
      name text not null, text text not null, created_at bigint not null)`;
    await sql`create index if not exists live_comments_event on live_comments (event_id, created_at)`;
    await sql`alter table live_comments enable row level security`;
    await sql`alter table live_events enable row level security`;
    await sql`alter table live_posts enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
}
