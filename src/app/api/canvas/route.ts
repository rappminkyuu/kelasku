import { randomUUID } from 'crypto';
import { bad, needUser, ok, getMeOrNull } from '@/lib/api';
import { ensureCanvas } from '@/lib/canvas';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

const color = (c: unknown) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#000000');
const num = (n: unknown, max = 2000) => Math.max(-200, Math.min(max, Math.round(Number(n)) || 0));

/** Hanya bentuk yang dikenal yang disimpan. */
function clean(d: any) {
  if (d?.t === 'line' && Array.isArray(d.p) && d.p.length >= 2 && d.p.length <= 2000)
    return { t: 'line', c: color(d.c), w: num(d.w, 100), p: d.p.map((n: unknown) => num(n)) };
  if (d?.t === 'fill')
    return { t: 'fill', c: color(d.c), w: 0, x: num(d.x), y: num(d.y) };
  if (d?.t === 'text' && typeof d.s === 'string' && d.s.trim())
    return { t: 'text', c: color(d.c), w: num(d.w, 200), x: num(d.x), y: num(d.y), s: d.s.trim().slice(0, 120) };
  if (d?.t === 'img' && /^[\w-]+\.(jpe?g|png|webp|gif|avif)$/i.test(d.f))
    return { t: 'img', f: d.f, x: num(d.x), y: num(d.y), w: num(d.w), h: num(d.h) };
  return null;
}

export async function GET(req: Request) {
  if (!(await getMeOrNull())) return bad('Login dulu', 401);
  await ensureCanvas();
  const after = Number(new URL(req.url).searchParams.get('after')) || 0;
  // data null = sudah dihapus
  const items = await sql`select id, user_id, data, rev, created_at from canvas_items
    where rev > ${after} order by rev limit 500`;
  return ok({ items });
}

export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu hanya bisa melihat', 403);
  const data = clean((await req.json().catch(() => null))?.data);
  if (!data) return bad('Data tidak valid');
  await ensureCanvas();
  await sql`insert into canvas_items (id, user_id, data, created_at)
    values (${randomUUID()}, ${me.id}, ${sql.json(data)}, ${Date.now()})`;
  return ok();
}

/** Geser atau ubah ukuran foto: { id, x, y, w, h } */
export async function PATCH(req: Request) {
  if (!(await needUser())) return bad('Tamu hanya bisa melihat', 403);
  const b = await req.json().catch(() => null);
  if (typeof b?.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(b.id)) return bad('Data tidak valid');
  await ensureCanvas();
  const box = { x: num(b.x), y: num(b.y), w: Math.max(40, num(b.w)), h: Math.max(40, num(b.h)) };
  const rows = await sql`update canvas_items set data = data || ${sql.json(box)}, rev = nextval('canvas_rev')
    where id = ${b.id} and data->>'t' = 'img' returning id`;
  return rows.length ? ok() : bad('Foto sudah dihapus', 404);
}

/** ?all=1 (admin) membersihkan kanvas; tanpa itu membatalkan coretan terakhir milik sendiri. */
export async function DELETE(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu hanya bisa melihat', 403);
  await ensureCanvas();
  if (new URL(req.url).searchParams.get('all')) {
    if (me.role !== 'admin') return bad('Khusus admin', 403);
    await sql`update canvas_items set data = null, rev = nextval('canvas_rev') where data is not null`;
  } else {
    await sql`update canvas_items set data = null, rev = nextval('canvas_rev') where id =
      (select id from canvas_items where user_id = ${me.id} and data is not null order by created_at desc limit 1)`;
  }
  return ok();
}
