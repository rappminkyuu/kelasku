import { randomUUID } from 'crypto';
import { bad, getMeOrNull, needAdmin, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { checkMedia } from '@/lib/files';
import { ensureLive } from '@/lib/live';
import { closeRoom } from '@/lib/livekit';

export const dynamic = 'force-dynamic';

// GET ?event=<id> : daftar acara + dokumentasi acara terpilih (default: yang terbaru)
export async function GET(req: Request) {
  if (!(await getMeOrNull())) return bad('Login dulu', 401);
  await ensureLive();
  const events = await sql`select id, title, started_at, ended_at from live_events order by started_at desc limit 30`;
  const wanted = new URL(req.url).searchParams.get('event');
  const event = events.find((e) => e.id === wanted) ?? events[0] ?? null;
  const posts = event
    ? await sql`select p.id, p.user_id, p.text, p.media, p.created_at, u.name
        from live_posts p join users u on u.id = p.user_id
        where p.event_id = ${event.id} order by p.created_at desc limit 500`
    : [];
  return ok({ events, event, posts });
}

// Kirim dokumentasi: { text, media } ke acara yang sedang berlangsung
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu hanya bisa melihat', 403);
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 500) : '';
  let media;
  try { media = await checkMedia(body?.media); } catch (e) { return bad((e as Error).message); }
  if (!text && !media) return bad('Isi teks atau pilih foto/video');
  await ensureLive();
  const [event] = await sql`select id from live_events where ended_at is null order by started_at desc limit 1`;
  if (!event || event.id !== body?.event) return bad('Acara ini sudah selesai', 409);
  await sql`insert into live_posts (id, event_id, user_id, text, media, created_at)
    values (${randomUUID()}, ${event.id}, ${me.id}, ${text}, ${media ? sql.json({ ...media }) : null}, ${Date.now()})`;
  return ok();
}

// Admin: { title } memulai acara baru, { end: true } mengakhiri acara
export async function PUT(req: Request) {
  if (!(await needAdmin())) return bad('Khusus admin', 403);
  const body = await req.json().catch(() => null);
  const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 80) : '';
  if (!body?.end && !title) return bad('Isi nama acara');
  await ensureLive();
  const ended = await sql`update live_events set ended_at = ${Date.now()} where ended_at is null returning id`;
  await Promise.all(ended.map((e) => closeRoom(e.id)));
  if (!body.end) await sql`insert into live_events (id, title, started_at) values (${randomUUID()}, ${title}, ${Date.now()})`;
  return ok();
}
