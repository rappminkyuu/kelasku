import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureStudentColumns, matchAccount, parseRoster, type AccountRef } from '@/lib/siswa';
import { syncHangouts } from '@/lib/tongkrongan';

// Admin: tempel tabel data siswa, cocokkan ke akun yang sudah ada, isi tanggal lahir dkk sekaligus.
// dryRun = true hanya memeriksa (tidak menyimpan apa pun).
export async function POST(req: Request) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text : '';
  if (!text.trim()) return bad('Tempel dulu datanya');
  if (text.length > 200_000) return bad('Data terlalu besar');

  await ensureStudentColumns();
  const { rows, bad: badLines } = parseRoster(text);
  const accounts = (await sql`select id, name, nisn from users`) as unknown as AccountRef[];

  const matched: { id: string; name: string; account: string }[] = [];
  const unmatched: string[] = [];
  const ambiguous: { name: string; candidates: string[] }[] = [];
  const used = new Set<string>();
  const updates: { id: string; row: (typeof rows)[number] }[] = [];

  for (const row of rows) {
    const m = matchAccount(row, accounts);
    if ('id' in m) {
      if (used.has(m.id)) { ambiguous.push({ name: row.name, candidates: ['Akun yang sama sudah dipakai baris lain'] }); continue; }
      used.add(m.id);
      updates.push({ id: m.id, row });
      matched.push({ id: m.id, name: row.name, account: accounts.find((a) => a.id === m.id)!.name });
    } else if (m.error === 'many') ambiguous.push({ name: row.name, candidates: m.names ?? [] });
    else unmatched.push(row.name);
  }

  if (body?.dryRun !== true && updates.length) {
    await sql.begin(async (tx) => {
      for (const { id, row } of updates) {
        await tx`update users set birth_date = ${row.birthDate}, birth_place = ${row.birthPlace}, gender = ${row.gender},
          nis = ${row.nis}, nisn = ${row.nisn} where id = ${id}`;
      }
    });
  }
  if (body?.dryRun !== true && updates.length) await syncHangouts(true).catch(() => {});
  return ok({ dryRun: body?.dryRun === true, total: rows.length, matched, unmatched, ambiguous, badLines });
}
