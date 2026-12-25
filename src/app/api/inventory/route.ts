import { bad, needUser, ok } from '@/lib/api';
import { findReward } from '@/lib/coins';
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
  if (event && !findReward(event)?.[slot as 'frame' | 'cover']) return bad('Barang ini tidak cocok untuk slot itu');
  await ensureEvents();
  if (event) {
    const [owned] = await sql`select 1 from event_claims where event_id = ${event} and user_id = ${me.id}`;
    if (!owned) return bad('Barang ini belum kamu miliki', 403);
  }
  await sql`insert into event_equip (user_id) values (${me.id}) on conflict (user_id) do nothing`;
  if (slot === 'frame') await sql`update event_equip set frame = ${event} where user_id = ${me.id}`;
  else await sql`update event_equip set cover = ${event} where user_id = ${me.id}`;
  return ok();
}
