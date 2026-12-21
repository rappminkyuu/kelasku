import { sql } from './db';

/**
 * Jalankan migrasi ringan SEKALI per database, bukan tiap server baru menyala.
 * Kalau isi migrasinya diubah, naikkan angka di namanya (mis. extras-1 -> extras-2).
 */
export async function once(name: string, migrate: () => Promise<unknown>): Promise<void> {
  // Error di sini berarti tabel penandanya belum ada.
  const found = await sql`select 1 from app_migrations where name = ${name}`.catch(() => null);
  if (found?.length) return;
  await migrate();
  await sql`create table if not exists app_migrations (name text primary key)`;
  await sql`alter table app_migrations enable row level security`;
  await sql`insert into app_migrations (name) values (${name}) on conflict do nothing`;
}
