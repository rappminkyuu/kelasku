import { randomUUID } from 'crypto';
import { bad, ok } from '@/lib/api';
import { setSession } from '@/lib/auth';
import { ensureSeed, sql } from '@/lib/db';
import { checkPin } from '@/lib/pin';

const fails = new Map<string, { n: number; until: number }>();
const MAX_TRIES = 5;
const LOCK_MS = 60_000;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');

  if (body.kind === 'guest') {
    setSession(`g_${randomUUID()}`, 'guest');
    return ok();
  }

  if (body.kind === 'user' && typeof body.id === 'string' && typeof body.pin === 'string') {
    const f = fails.get(body.id);
    if (f && f.n >= MAX_TRIES && f.until > Date.now()) {
      const sec = Math.ceil((f.until - Date.now()) / 1000);
      return bad(`Terlalu banyak percobaan. Coba lagi dalam ${sec} detik.`, 429);
    }
    await ensureSeed();
    const [user] = await sql`select id, role, pin_hash from users where id = ${body.id}`;
    if (!user || !checkPin(body.pin, user.pinHash)) {
      const n = (f && f.until > Date.now() ? f.n : 0) + 1;
      fails.set(body.id, { n, until: Date.now() + LOCK_MS });
      return bad('PIN salah', 401);
    }
    fails.delete(body.id);
    setSession(user.id, user.role as 'admin' | 'student');
    return ok();
  }
  return bad('Permintaan tidak valid');
}
