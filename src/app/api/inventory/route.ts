import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureEvents } from '@/lib/event-db';

// Pasang atau lepas: { slot: 'frame' | 'cover', event: id | null }
export async function PUT(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak punya inventory', 403);
  const body = await req.json().catch(() => null);
  const slot = body?.slot;
  const event = typeof body?.event === 'string' ? body.event : null;
  if (slot !== 'frame' && slot !== 'cover') return bad('Data tidak valid');
  await ensureEvents();
  if (event) {
    const [owned] = await sql`select 1 from event_claims where event_id = ${event} and user_id = ${me.id}`;
    if (!owned) return bad('Hadiah ini belum diklaim', 403);
  }
  await sql`insert into event_equip (user_id) values (${me.id}) on conflict (user_id) do nothing`;
  if (slot === 'frame') await sql`update event_equip set frame = ${event} where user_id = ${me.id}`;
  else await sql`update event_equip set cover = ${event} where user_id = ${me.id}`;
  return ok();
}
