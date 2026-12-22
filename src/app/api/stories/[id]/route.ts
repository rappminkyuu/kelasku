import { bad, needUser, ok } from '@/lib/api';
import { deleteStory } from '@/lib/stories';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const result = await deleteStory(me, params.id);
  return result ? ok({ result }) : bad('Tidak bisa menghapus story ini', 403);
}
