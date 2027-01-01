import { bad, needUser, ok } from '@/lib/api';
import { commentInstant } from '@/lib/instants';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa berkomentar', 403);
  const body = await req.json().catch(() => null);
  const comment = await commentInstant(me, params.id, body?.text);
  return comment ? ok({ comment }) : bad('Komentar tidak terkirim');
}
