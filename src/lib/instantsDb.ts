import { sql } from './db';
import { once } from './once';

let ready: Promise<void> | null = null;
/** Tabel foto instant (sama dengan supabase/instants.sql). */
export const ensureInstants = () =>
  (ready ??= once('instants-1', async () => {
    await sql`create table if not exists instants (
        id text primary key,
        author_id text not null references users(id) on delete cascade,
        caption text not null default '',
        file text not null,
        created_at bigint not null
      )`;
    await sql`create index if not exists instants_author_idx on instants (author_id, created_at desc)`;
    await sql`create index if not exists instants_created_idx on instants (created_at desc)`;
    await sql`create table if not exists instant_views (
        instant_id text not null references instants(id) on delete cascade,
        user_id text not null references users(id) on delete cascade,
        viewed_at bigint not null,
        primary key (instant_id, user_id)
      )`;
    await sql`create table if not exists instant_reactions (
        instant_id text not null references instants(id) on delete cascade,
        user_id text not null references users(id) on delete cascade,
        emoji text not null,
        created_at bigint not null,
        shown boolean not null default false,
        primary key (instant_id, user_id, emoji)
      )`;
    await sql`create table if not exists instant_comments (
        id text primary key,
        instant_id text not null references instants(id) on delete cascade,
        user_id text not null references users(id) on delete cascade,
        text text not null,
        created_at bigint not null
      )`;
    await sql`create index if not exists instant_comments_idx on instant_comments (instant_id, created_at)`;
    await sql`alter table instants enable row level security`;
    await sql`alter table instant_views enable row level security`;
    await sql`alter table instant_reactions enable row level security`;
    await sql`alter table instant_comments enable row level security`;
  }).catch((e) => { ready = null; throw e; }));
