/** Galeri: nama acara dan tag orang di foto. */
import { sql } from './db';
import { once } from './once';
import { rowUser, userCols } from './queries';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_ALBUM = 40;

let ready: Promise<void> | null = null;
export const ensureGallery = () =>
  (ready ??= once('gallery-1', async () => {
    await sql`alter table films add column if not exists album text`;
    await sql`create table if not exists film_tags (
      film_id text not null references films(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      tagged_by text not null,
      primary key (film_id, user_id))`;
    await sql`alter table film_tags enable row level security`;
  }).catch((e) => { ready = null; throw e; }));

/** Acara dan orang yang dipakai sebagai saringan di halaman Galeri. */
export async function galleryIndex() {
  await ensureGallery();
  const [albums, people, albumOf, tagOf] = await Promise.all([
    sql<Row[]>`select album, count(*)::int as n from films where kind = 'galeri' and album is not null group by album order by max(created_at) desc`,
    sql<Row[]>`select ${userCols()}, count(*)::int as n from film_tags t join users u on u.id = t.user_id join films f on f.id = t.film_id and f.kind = 'galeri' group by u.id order by n desc, u.name`,
    sql<Row[]>`select id, album from films where kind = 'galeri' and album is not null`,
    sql<Row[]>`select film_id, user_id from film_tags`,
  ]);
  return {
    albums: albums.map((a) => ({ name: a.album as string, count: a.n as number })),
    people: people.map((p) => ({ user: rowUser(p), count: p.n as number })),
    inAlbum: (name: string) => new Set(albumOf.filter((r) => r.album === name).map((r) => r.id as string)),
    withUser: (id: string) => new Set(tagOf.filter((r) => r.userId === id).map((r) => r.filmId as string)),
  };
}

export async function photoMeta(filmId: string): Promise<{ album: string; tags: { user: PublicUser; by: string }[] }> {
  await ensureGallery();
  const [[film], tags] = await Promise.all([
    sql<Row[]>`select album from films where id = ${filmId}`,
    sql<Row[]>`select t.tagged_by, ${userCols()} from film_tags t join users u on u.id = t.user_id where t.film_id = ${filmId} order by u.name`,
  ]);
  return { album: film?.album ?? '', tags: tags.map((t) => ({ user: rowUser(t), by: t.taggedBy as string })) };
}
