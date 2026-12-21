import { once } from './once';
import { sql } from './db';
import { rowUser, userCols } from './queries';
import type { PublicUser } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_CAST = 30;

/** Migrasi ringan (sekali per instance): tabel pemeran film dibuat otomatis. */
let done: Promise<void> | null = null;
export function ensureFilmCast(): Promise<void> {
  return (done ??= once('filmCast-1', async () => {
    await sql`create table if not exists film_cast (
      film_id text not null references films(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      created_at bigint not null,
      primary key (film_id, user_id))`;
    await sql`create index if not exists film_cast_user_idx on film_cast (user_id)`;
    await sql`alter table film_cast enable row level security`;
  }).catch((e) => { done = null; throw e; }));
}

/** Pemeran tiap film (siswa terdaftar), urut sesuai waktu ditambahkan. */
export async function castOf(filmIds: string[]): Promise<Map<string, PublicUser[]>> {
  const out = new Map<string, PublicUser[]>();
  if (!filmIds.length) return out;
  await ensureFilmCast();
  const rows = await sql<Row[]>`
    select c.film_id, ${userCols()}
    from film_cast c join users u on u.id = c.user_id
    where c.film_id in ${sql(filmIds)}
    order by c.created_at, u.name`;
  for (const r of rows) {
    const list = out.get(r.filmId) ?? [];
    list.push(rowUser(r));
    out.set(r.filmId, list);
  }
  return out;
}

/** Ganti seluruh daftar pemeran satu film. Hanya id siswa yang benar-benar terdaftar yang disimpan. */
export async function setCast(filmId: string, input: unknown): Promise<void> {
  await ensureFilmCast();
  const ids = Array.isArray(input)
    ? Array.from(new Set(input.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 100))).slice(0, MAX_CAST)
    : [];
  await sql.begin(async (tx) => {
    await tx`delete from film_cast where film_id = ${filmId}`;
    if (!ids.length) return;
    const now = Date.now();
    await tx`
      insert into film_cast (film_id, user_id, created_at)
      select ${filmId}, id, ${now} from users where id in ${tx(ids)}
      on conflict do nothing`;
  });
}
