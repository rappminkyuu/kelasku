import { randomUUID } from 'crypto';
import { AccessToken } from 'livekit-server-sdk';
import { bad, getMeOrNull, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureLive } from '@/lib/live';
import { livekitEnv } from '@/lib/livekit';

// Tiket masuk ruang siaran: { event, publish }. Tamu hanya bisa menonton.
export async function POST(req: Request) {
  const me = await getMeOrNull();
  if (!me) return bad('Login dulu', 401);
  const env = livekitEnv();
  if (!env) return bad('Siaran kamera belum diatur (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)', 503);
  const body = await req.json().catch(() => null);
  const publish = body?.publish === true;
  if (publish && me.role === 'guest') return bad('Tamu hanya bisa menonton', 403);
  await ensureLive();
  const [event] = await sql`select id from live_events where ended_at is null order by started_at desc limit 1`;
  if (!event || event.id !== body?.event) return bad('Acara ini sudah selesai', 409);
  const at = new AccessToken(env.key, env.secret, { identity: `${me.id}:${randomUUID()}`, name: me.name, ttl: '4h' });
  at.addGrant({ roomJoin: true, room: event.id, canPublish: publish, canPublishData: false, canSubscribe: true, canUpdateOwnMetadata: publish });
  return ok({ url: env.url, token: await at.toJwt() });
}
