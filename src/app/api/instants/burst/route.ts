import { bad, needUser, ok } from '@/lib/api';
import { takeBurst } from '@/lib/instants';

// Reaksi baru untuk diterbangkan di layar pemilik instant.
export async function POST() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ emojis: await takeBurst(me.id) });
}
