import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureEvents } from '@/lib/event-db';
import { findEvent } from '@/lib/events';
import { checkMedia, removeUpload } from '@/lib/files';

type Ctx = { params: { id: string } };

// Kirim foto: { caption, media }
export async function POST(req: Request, { params }: Ctx) {
  const me = await needUser();
  if (!me) return bad('Tamu hanya bisa melihat', 403);
  const event = findEvent(params.id);
  if (!event?.open) return bad('Event sudah ditutup', 409);
  const body = await req.json().catch(() => null);
  const caption = typeof body?.caption === 'string' ? body.caption.trim().slice(0, 300) : '';
  if (!caption.toLowerCase().split(/\s+/).includes(event.hashtag)) return bad(`Tulis hashtag ${event.hashtag}`);
  let media;
  try { media = await checkMedia(body?.media); } catch (e) { return bad((e as Error).message); }
  if (!media || media.type !== 'image') return bad('Pilih 1 foto');
  await ensureEvents();
  await sql`insert into event_posts (id, event_id, user_id, caption, media, created_at)
    values (${randomUUID()}, ${event.id}, ${me.id}, ${caption}, ${sql.json({ ...media })}, ${Date.now()})`;
  return ok();
}

// Klaim / pakai / lepas hadiah: { use }
export async function PUT(req: Request, { params }: Ctx) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa klaim', 403);
  const event = findEvent(params.id);
  if (!event) return bad('Event tidak ditemukan', 404);
  const use = (await req.json().catch(() => null))?.use !== false;
  await ensureEvents();
  const [owned] = await sql`select 1 from event_claims where event_id = ${event.id} and user_id = ${me.id}`;
  if (!owned) {
    const [posted] = await sql`select 1 from event_posts where event_id = ${event.id} and user_id = ${me.id} limit 1`;
    if (!posted) return bad(`Posting dulu 1 foto dengan ${event.hashtag}`);
  }
  if (use) await sql`update event_claims set used = false where user_id = ${me.id}`;
  await sql`insert into event_claims (event_id, user_id, used) values (${event.id}, ${me.id}, ${use})
    on conflict (event_id, user_id) do update set used = ${use}`;
  return ok();
}

// Hapus foto: ?post=<id> (pemilik atau admin)
export async function DELETE(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const post = new URL(req.url).searchParams.get('post') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(post)) return bad('Tidak ditemukan', 404);
  await ensureEvents();
  const [row] = await sql`delete from event_posts where id = ${post}
    and (user_id = ${me.id} or ${me.role === 'admin'}) returning media`;
  if (!row) return bad('Tidak ditemukan', 404);
  await removeUpload(row.media?.file);
  return ok();
}
