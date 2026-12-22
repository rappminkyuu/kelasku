import { sql } from './db';
import { once } from './once';

let ready: Promise<void> | null = null;
/** Kolom arsip (hapus lembut) dan lagu untuk story. */
export const ensureStories = () =>
  (ready ??= once('stories-1', async () => {
    await sql`alter table stories add column if not exists deleted_at bigint`;
    await sql`alter table stories add column if not exists music jsonb`;
  }).catch((e) => { ready = null; throw e; }));
