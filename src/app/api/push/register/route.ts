import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';

// Daftarkan token FCM perangkat ini untuk akun yang sedang login { token }.
// Satu token = satu perangkat: kalau akun lain login di HP yang sama, token pindah ke akun itu.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (token.length < 20 || token.length > 4096) return bad('Token tidak valid');
  const now = Date.now();
  await sql`
    insert into push_tokens (token, user_id, created_at, updated_at) values (${token}, ${me.id}, ${now}, ${now})
    on conflict (token) do update set user_id = excluded.user_id, updated_at = excluded.updated_at`;
  return ok();
}

// Lepas token saat keluar akun { token }.
export async function DELETE(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === 'string' ? body.token : '';
  if (token) await sql`delete from push_tokens where token = ${token} and user_id = ${me.id}`;
  return ok();
}
