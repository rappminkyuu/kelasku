import { once } from './once';
import { sql } from './db';

export interface Song { id: string; title: string; artist: string; cover: string; audio: string }
/** start/dur = potongan lagu (detik, dur 0 = sampai habis), orig = suara asli video, vs/ve = potongan video. */
export interface PostMusic extends Song { start: number; dur: number; orig: boolean; vs: number; ve: number }

let ready: Promise<void> | null = null;
export const ensureMusic = () =>
  (ready ??= once('music-1', async () => {
    await sql`create table if not exists songs (id text primary key, title text not null, artist text not null, cover text not null, audio text not null, created_at bigint not null)`;
    await sql`alter table songs enable row level security`;
    await sql`alter table posts add column if not exists music jsonb`;
  }).catch((e) => { ready = null; throw e; }));

export async function listSongs() {
  await ensureMusic();
  return sql<Song[]>`select id, title, artist, cover, audio from songs order by created_at desc`;
}

export async function checkMusic(raw: any): Promise<PostMusic | null> {
  if (!raw?.id) return null;
  const [s] = await sql<Song[]>`select id, title, artist, cover, audio from songs where id = ${String(raw.id)}`;
  if (!s) throw new Error('Lagu tidak ditemukan');
  const n = (v: unknown) => Math.max(0, Number(v) || 0);
  return { ...s, start: n(raw.start), dur: n(raw.dur), orig: raw.orig === true, vs: n(raw.vs), ve: n(raw.ve) };
}
