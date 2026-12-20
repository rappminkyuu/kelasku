import { bad, needAdmin, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!(await needAdmin())) return bad('Hanya admin', 403);
  await ensureExtras();
  await sql`delete from saran where id = ${params.id}`;
  return ok();
}
