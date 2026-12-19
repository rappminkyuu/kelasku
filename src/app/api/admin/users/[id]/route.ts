import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';
import { deleteUser } from '@/lib/mutations';
import { hashPin, validPin } from '@/lib/pin';
import { ensureStudentColumns, validDate } from '@/lib/siswa';
import { syncHangouts } from '@/lib/tongkrongan';
import { USERNAME_RULE, cleanUsername, usernameTaken } from '@/lib/username';

// Admin: ganti nama (usn) dan/atau reset PIN akun mana pun, termasuk sesama admin
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');

  const hasName = typeof body.name === 'string';
  const hasPin = body.pin !== undefined;
  const hasUsername = typeof body.username === 'string';
  const hasDetail = ['birthDate', 'birthPlace', 'gender', 'nis', 'nisn'].some((k) => body[k] !== undefined);
  if (!hasName && !hasPin && !hasUsername && !hasDetail) return bad('Tidak ada yang diubah');

  // Data induk siswa (tanggal lahir dkk): hanya admin yang bisa mengubah, kosong = hapus
  if (hasDetail) {
    await ensureStudentColumns();
    const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
    if (body.birthDate !== undefined && body.birthDate !== '' && !validDate(body.birthDate)) return bad('Tanggal lahir tidak valid');
    if (body.gender !== undefined && body.gender !== '' && body.gender !== 'L' && body.gender !== 'P') return bad('Jenis kelamin harus L atau P');
    const [cur] = await sql`select to_char(birth_date, 'YYYY-MM-DD') as birth_date, birth_place, gender, nis, nisn from users where id = ${params.id}`;
    if (!cur) return bad('Akun tidak ditemukan', 404);
    const pick = <T,>(k: string, make: (v: unknown) => T, old: T) => (body[k] === undefined ? old : make(body[k]));
    await sql`update users set
      birth_date = ${pick('birthDate', (v) => (v ? (v as string) : null), cur.birthDate)},
      birth_place = ${pick('birthPlace', (v) => text(v, 60), cur.birthPlace)},
      gender = ${pick('gender', (v) => (v ? (v as string) : null), cur.gender)},
      nis = ${pick('nis', (v) => text(v, 20), cur.nis)},
      nisn = ${pick('nisn', (v) => text(v, 20), cur.nisn)}
      where id = ${params.id}`;
    if (body.gender !== undefined) await syncHangouts(true).catch(() => {});
  }

  if (hasName) {
    const name = body.name.trim().slice(0, 40);
    if (!name) return bad('Nama tidak boleh kosong');
    const [dup] = await sql`select 1 from users where lower(name) = ${name.toLowerCase()} and id <> ${params.id}`;
    if (dup) return bad('Nama itu sudah dipakai');
    try {
      const done = await sql`update users set name = ${name} where id = ${params.id} returning 1`;
      if (!done.length) return bad('Akun tidak ditemukan', 404);
    } catch {
      return bad('Nama itu sudah dipakai');
    }
  }

  if (hasUsername) {
    const username = cleanUsername(body.username);
    if (!username) return bad(USERNAME_RULE);
    if (await usernameTaken(username, params.id)) return bad('Username itu sudah dipakai');
    try {
      const done = await sql`update users set username = ${username} where id = ${params.id} returning 1`;
      if (!done.length) return bad('Akun tidak ditemukan', 404);
    } catch {
      return bad('Username itu sudah dipakai');
    }
  }

  if (hasPin) {
    if (!validPin(body.pin)) return bad('PIN harus 4–8 angka');
    const done = await sql`update users set pin_hash = ${hashPin(body.pin)} where id = ${params.id} returning 1`;
    if (!done.length) return bad('Akun tidak ditemukan', 404);
  }
  return ok();
}

// Hapus akun beserta postingan dan komentarnya
export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needAdmin();
  if (!me) return bad('Khusus admin', 403);
  if (me.id === params.id) return bad('Tidak bisa menghapus akunmu sendiri');

  const files = await deleteUser(params.id);
  if (!files) return bad('Akun tidak ditemukan', 404);
  await Promise.all(files.map(removeUpload));
  return ok();
}