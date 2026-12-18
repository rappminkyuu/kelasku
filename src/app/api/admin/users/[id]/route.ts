import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { removeUpload } from '@/lib/files';
import { deleteUser } from '@/lib/mutations';
import { hashPin, validPin } from '@/lib/pin';

// Reset PIN siswa
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const body = await req.json().catch(() => null);
  if (!validPin(body?.pin)) return bad('PIN harus 4–8 angka');

  const done = await sql`update users set pin_hash = ${hashPin(body.pin)} where id = ${params.id} returning 1`;
  return done.length ? ok() : bad('Akun tidak ditemukan', 404);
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
