import { bad, needUser, ok } from '@/lib/api';
import { createLetter } from '@/lib/apresiasi';

// Kirim surat apresiasi: { to: userId, text, template }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa mengirim surat', 403);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');
  const res = await createLetter(me, body);
  if ('error' in res) return bad(res.error);
  return ok({ id: res.id });
}
