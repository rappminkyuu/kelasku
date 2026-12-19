import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { isBlob, removeUpload, saveUpload } from '@/lib/files';

// Admin: pasang / ganti / hapus foto profil akun yang sudah ada. Sampul tetap hanya diatur pemilik akun.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const form = await req.formData();
  const remove = form.get('remove') === '1';
  const file = form.get('avatar');
  if (!remove && !(isBlob(file) && file.size > 0)) return bad('Pilih foto dulu');

  const [old] = await sql`select avatar from users where id = ${params.id}`;
  if (!old) return bad('Akun tidak ditemukan', 404);

  let next: string | null = null;
  if (!remove) {
    try { next = await saveUpload(file as Blob); } catch (e) { return bad((e as Error).message); }
  }
  await sql`update users set avatar = ${next} where id = ${params.id}`;
  await removeUpload(old.avatar);
  return ok();
}
