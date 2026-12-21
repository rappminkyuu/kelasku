import { once } from './once';
import { sql } from './db';

/** Data induk siswa. Hanya admin yang boleh mengubah; siswa cuma bisa melihat punyanya sendiri. */
export interface StudentDetail {
  birthDate: string | null; // YYYY-MM-DD
  birthPlace: string | null;
  gender: 'L' | 'P' | null;
  nis: string | null;
  nisn: string | null;
}

let ready: Promise<void> | null = null;
/** Menambah kolom kalau belum ada, jadi tidak wajib menjalankan SQL manual. */
export function ensureStudentColumns(): Promise<void> {
  return (ready ??= once('siswa-1', async () => {
    await sql`alter table users add column if not exists birth_date date`;
    await sql`alter table users add column if not exists birth_place text`;
    await sql`alter table users add column if not exists gender text`;
    await sql`alter table users add column if not exists nis text`;
    await sql`alter table users add column if not exists nisn text`;
  }).catch((e) => { ready = null; throw e; }));
}

const SELECT = sql`to_char(birth_date, 'YYYY-MM-DD') as birth_date, birth_place, gender, nis, nisn`;

export async function getDetail(id: string): Promise<StudentDetail> {
  await ensureStudentColumns();
  const [r] = await sql`select ${SELECT} from users where id = ${id}`;
  return toDetail(r);
}

export async function listDetails(): Promise<Record<string, StudentDetail>> {
  await ensureStudentColumns();
  const rows = await sql`select id, ${SELECT} from users`;
  return Object.fromEntries(rows.map((r) => [r.id as string, toDetail(r)]));
}

function toDetail(r: Record<string, unknown> | undefined): StudentDetail {
  return {
    birthDate: (r?.birthDate as string) ?? null,
    birthPlace: (r?.birthPlace as string) ?? null,
    gender: r?.gender === 'L' || r?.gender === 'P' ? r.gender : null,
    nis: (r?.nis as string) ?? null,
    nisn: (r?.nisn as string) ?? null,
  };
}

export function validDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export const formatBirth = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// ---------- impor tempelan tabel ----------

export interface ImportRow extends StudentDetail { name: string; birthDate: string }

/** Satu baris: Nama  NIS(471,24)  L/P  NISN  Tempat lahir  YYYY-MM-DD. Pemisah boleh tab atau spasi. */
const LINE = /^(.+?)\s+(\d{1,4}[,.]\d{1,2})\s+([LPlp])\s+(\d{6,12})\s+(.+?)\s+(\d{4}-\d{2}-\d{2})\s*$/;

export function parseRoster(text: string): { rows: ImportRow[]; bad: string[] } {
  const rows: ImportRow[] = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = LINE.exec(line);
    if (!m || !validDate(m[6])) { bad.push(line); continue; }
    rows.push({
      name: m[1].trim(),
      nis: m[2].replace('.', ','),
      gender: m[3].toUpperCase() as 'L' | 'P',
      nisn: m[4],
      birthPlace: titleCase(m[5].trim()),
      birthDate: m[6],
    });
  }
  return { rows, bad };
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bIii\b/, 'III');
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s: string) => new Set(norm(s).split(' ').filter(Boolean));

export interface AccountRef { id: string; name: string; nisn: string | null }

/** Cocokkan baris ke akun: NISN yang sudah ada → nama persis → nama saling mengandung (harus tepat satu kandidat). */
export function matchAccount(row: ImportRow, accounts: AccountRef[]): { id: string } | { error: 'none' | 'many'; names?: string[] } {
  const byNisn = accounts.find((a) => a.nisn && a.nisn === row.nisn);
  if (byNisn) return { id: byNisn.id };
  const n = norm(row.name);
  const exact = accounts.filter((a) => norm(a.name) === n);
  if (exact.length === 1) return { id: exact[0].id };
  const rt = tokens(row.name);
  const subset = (a: Set<string>, b: Set<string>) => [...a].every((t) => b.has(t));
  const loose = accounts.filter((a) => {
    const at = tokens(a.name);
    return at.size > 0 && (subset(at, rt) || subset(rt, at));
  });
  if (loose.length === 1) return { id: loose[0].id };
  if (loose.length > 1) return { error: 'many', names: loose.map((a) => a.name) };
  return { error: 'none' };
}
