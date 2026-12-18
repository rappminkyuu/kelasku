import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { checkPin, hashPin, validPin } from '@/lib/pin';

export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);

  const body = await req.json().catch(() => null);
  if (!validPin(body?.newPin)) return bad('PIN baru harus 4–8 angka');
  if (typeof body?.oldPin !== 'string') return bad('PIN lama wajib diisi');

  const [u] = await sql`select pin_hash from users where id = ${me.id}`;
  if (!u) return bad('Akun tidak ditemukan', 404);
  if (!checkPin(body.oldPin, u.pinHash)) return bad('PIN lama salah', 403);
  await sql`update users set pin_hash = ${hashPin(body.newPin)} where id = ${me.id}`;
  return ok();
}
