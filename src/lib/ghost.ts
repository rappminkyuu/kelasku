import { sql } from './db';
import { once } from './once';
import { ensureStories } from './storiesDb';

/**
 * Ghost Mode: melihat konten tanpa status online / terakhir dilihat, dan tanpa masuk daftar penonton story.
 * SQL yang sama ada di supabase/ghost-mode.sql.
 */
let ready: Promise<void> | null = null;
export function ensureGhost(): Promise<void> {
  return (ready ??= (async () => {
    await ensureStories();
    await once('ghost-1', async () => {
      await sql`alter table users add column if not exists ghost_mode boolean not null default false`;
      await sql`alter table story_views add column if not exists ghost boolean not null default false`;
    });
  })().catch((e) => { ready = null; throw e; }));
}

export async function isGhost(userId: string): Promise<boolean> {
  await ensureGhost();
  const [r] = await sql`select 1 from users where id = ${userId} and ghost_mode`;
  return !!r;
}

/** Saat dinyalakan, status online dan "terakhir dilihat" yang sudah tercatat ikut dihapus. */
export async function setGhost(userId: string, on: boolean) {
  await ensureGhost();
  if (on) await sql`update users set ghost_mode = true, online_until = 0, last_seen = 0 where id = ${userId}`;
  else await sql`update users set ghost_mode = false where id = ${userId}`;
}
