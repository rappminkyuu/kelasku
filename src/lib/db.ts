import postgres from 'postgres';
import { randomUUID } from 'crypto';
import { hashPin } from './pin';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL belum diatur');

const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

export const sql =
  (g.__sql ??= postgres(url, {
    prepare: false, // wajib untuk pooler mode transaksi
    max: 3, // beberapa koneksi per instance, supaya query paralel dalam satu halaman benar-benar paralel
    idle_timeout: 20,
    transform: postgres.camel,
    // bigint (waktu dalam ms & count) dibaca sebagai number biasa
    types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
  }));

let seeded = false;
/** Buat akun admin pertama (PIN 123456) kalau tabel users masih kosong. */
export async function ensureSeed() {
  if (seeded) return;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from users`;
  if (n === 0) {
    await sql`insert into users (id, role, name, bio, pin_hash, created_at)
      values (${randomUUID()}, 'admin', 'Admin', 'Pengelola kelas', ${hashPin('123456')}, ${Date.now()})
      on conflict do nothing`;
  }
  seeded = true;
}