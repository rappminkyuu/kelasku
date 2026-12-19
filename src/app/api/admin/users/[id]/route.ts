import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';
import { deleteUser } from '@/lib/mutations';
import { hashPin, validPin } from '@/lib/pin';
import { USERNAME_RULE, cleanUsername, usernameTaken } from '@/lib/username';

// Admin: ganti nama (usn) dan/atau reset PIN akun mana pun, termasuk sesama admin
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');

  const hasName = typeof body.name === 'string';
  const hasPin = body.pin !== undefined;
  const hasUsername = typeof body.username === 'string';
  if (!hasName && !hasPin && !hasUsername) return bad('Tidak ada yang diubah');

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