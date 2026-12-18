import { bad, needUser, ok } from '@/lib/api';
import { shareMention } from '@/lib/stories';

// Orang yang disebut menambahkan story itu ke story-nya sendiri.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa menambahkan story', 403);
  const r = await shareMention(me, params.id);
  return 'error' in r ? bad(r.error, r.status) : ok({ id: r.id });
}