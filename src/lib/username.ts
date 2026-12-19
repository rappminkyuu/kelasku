import { sql } from './db';

export const USERNAME_RULE = 'Username 3–20 karakter: huruf kecil, angka, titik, atau _';

/** Rapikan input: buang @ dan spasi, huruf kecil. Null kalau tidak valid. */
export function cleanUsername(v: unknown): string | null {
  const s = String(v ?? '').trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9_.]{3,20}$/.test(s) ? s : null;
}

/** Turunan username dari nama, dipakai saat akun dibuat tanpa username. */
export function slugFromName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 16);
  return slug.length >= 3 ? slug : `${slug || 'user'}_id`.slice(0, 16);
}

export async function usernameTaken(username: string, exceptId?: string): Promise<boolean> {
  const [r] = await sql`select 1 from users where lower(username) = ${username} and id <> ${exceptId ?? ''}`;
  return !!r;
}

/** Cari username kosong berdasarkan nama (tambah angka kalau bentrok). */
export async function freeUsername(name: string): Promise<string> {
  const base = slugFromName(name);
  for (let i = 0; i < 50; i++) {
    const cand = i === 0 ? base : `${base.slice(0, 16)}${i + 1}`;
    if (!(await usernameTaken(cand))) return cand;
  }
  return `${base.slice(0, 10)}${Date.now().toString(36).slice(-6)}`;
}
