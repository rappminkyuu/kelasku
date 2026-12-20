import { sql } from './db';

/** Migrasi ringan (sekali per instance) untuk fitur RANDOM PICTURE lanjutan, Kotak Saran, dan Kapsul Waktu. */
let done: Promise<void> | null = null;
export function ensureExtras(): Promise<void> {
  return (done ??= (async () => {
    await sql`alter table posts
      add column if not exists space text not null default 'feed',
      add column if not exists expires_at bigint,
      add column if not exists album text,
      add column if not exists hidden boolean not null default false`;
    await sql`create table if not exists post_reactions (
      post_id text not null references posts(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      emoji text not null,
      created_at bigint not null,
      primary key (post_id, user_id))`;
    await sql`create table if not exists post_reports (
      post_id text not null references posts(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      created_at bigint not null,
      primary key (post_id, user_id))`;
    await sql`create table if not exists saran (
      id text primary key,
      text text not null,
      created_at bigint not null)`;
    await sql`create table if not exists kapsul (
      id text primary key,
      author_id text not null references users(id) on delete cascade,
      text text not null default '',
      media_file text,
      media_w int,
      media_h int,
      open_at bigint not null,
      created_at bigint not null)`;
    await sql`alter table post_reactions enable row level security`;
    await sql`alter table post_reports enable row level security`;
    await sql`alter table saran enable row level security`;
    await sql`alter table kapsul enable row level security`;
  })().catch((e) => { done = null; throw e; }));
}

/** Hapus foto RANDOM PICTURE yang masa tayangnya habis (baris database + file di R2). */
export async function purgeExpired(): Promise<number> {
  await ensureExtras();
  const { removeUpload } = await import('./files');
  const gone = await sql`delete from posts where expires_at is not null and expires_at <= ${Date.now()} returning media_file`;
  await Promise.all(gone.map((g) => removeUpload(g.mediaFile as string | null)));
  return gone.length;
}
