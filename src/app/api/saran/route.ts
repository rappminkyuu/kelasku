import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

// Kotak saran anonim: harus login supaya tidak disalahgunakan orang luar, tetapi pengirimnya TIDAK disimpan.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa mengirim saran', 403);
  const body = await req.json().catch(() => null);
  const text = String(body?.text ?? '').trim().slice(0, 1000);
  if (text.length < 3) return bad('Tulis sarannya dulu');
  await ensureExtras();
  await sql`insert into saran (id, text, created_at) values (${randomUUID()}, ${text}, ${Date.now()})`;
  return ok();
}
