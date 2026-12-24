import { randomUUID } from 'crypto';
import { bad, getMeOrNull, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureLive } from '@/lib/live';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await getMeOrNull())) return bad('Login dulu', 401);
  await ensureLive();
  const event = new URL(req.url).searchParams.get('event') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(event)) return bad('Acara tidak valid');
  const rows = await sql`select id, name, text from live_comments where event_id = ${event} order by created_at desc limit 50`;
  return ok({ comments: [...rows].reverse() });
}

// Tamu boleh komentar, namanya Someone (sama seperti komentar lain di KelasKu)
export async function POST(req: Request) {
  const me = await getMeOrNull();
  if (!me) return bad('Login dulu', 401);
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 200) : '';
  if (!text) return bad('Komentar kosong');
  await ensureLive();
  const [event] = await sql`select id from live_events where ended_at is null order by started_at desc limit 1`;
  if (!event || event.id !== body?.event) return bad('Acara ini sudah selesai', 409);
  await sql`insert into live_comments (id, event_id, name, text, created_at)
    values (${randomUUID()}, ${event.id}, ${me.role === 'guest' ? 'Someone' : me.name}, ${text}, ${Date.now()})`;
  return ok();
}
