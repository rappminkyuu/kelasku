import { randomUUID } from 'crypto';
import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { isBlob, removeUpload, saveUpload } from '@/lib/files';
import { hashPin, validPin } from '@/lib/pin';
import { ensureStudentColumns } from '@/lib/siswa';
import { syncHangouts } from '@/lib/tongkrongan';
import { USERNAME_RULE, cleanUsername, freeUsername, usernameTaken } from '@/lib/username';

// Admin membuat akun: nama, PIN awal, dan (opsional) foto akun. Sampul sengaja tidak bisa diatur admin.
export async function POST(req: Request) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);

  const form = await req.formData();
  const name = String(form.get('name') ?? '').trim().slice(0, 40);
  const pin = form.get('pin');
  const role = form.get('role') === 'admin' ? 'admin' : 'student';
  const file = form.get('avatar');
  const gender = form.get('gender') === 'L' || form.get('gender') === 'P' ? (form.get('gender') as string) : null;
  if (!name) return bad('Nama wajib diisi');
  if (role === 'student' && !gender) return bad('Jenis kelamin (L/P) wajib diisi untuk siswa');
  if (!validPin(pin)) return bad('PIN harus 4–8 angka');

  const [dup] = await sql`select 1 from users where lower(name) = ${name.toLowerCase()}`;
  if (dup) return bad('Nama itu sudah dipakai');

  const rawUsername = String(form.get('username') ?? '').trim();
  let username: string;
  if (rawUsername) {
    const u = cleanUsername(rawUsername);
    if (!u) return bad(USERNAME_RULE);
    if (await usernameTaken(u)) return bad('Username itu sudah dipakai');
    username = u;
  } else {
    username = await freeUsername(name);
  }

  await ensureStudentColumns();
  let avatar: string | null = null;
  if (isBlob(file) && file.size > 0) {
    try {
      avatar = await saveUpload(file);
    } catch (e) {
      return bad((e as Error).message);
    }
  }

  try {
    await sql`insert into users (id, role, name, username, bio, avatar, cover, pin_hash, created_at, gender)
      values (${randomUUID()}, ${role}, ${name}, ${username}, '', ${avatar}, null, ${hashPin(pin)}, ${Date.now()}, ${gender})`;
  } catch {
    await removeUpload(avatar);
    return bad('Nama atau username sudah dipakai');
  }
  await syncHangouts(true).catch(() => {});
  return ok();
}
