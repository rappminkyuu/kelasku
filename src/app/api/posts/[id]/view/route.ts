import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

// Catat penonton foto/video. Satu orang dihitung sekali; penonton dari pemilik postingan sendiri tidak dihitung.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  await ensureExtras();
  await sql`insert into post_views (post_id, user_id, viewed_at)
    select ${params.id}, ${me.id}, ${Date.now()}
    where exists (select 1 from posts where id = ${params.id} and media_type is not null and not private and author_id <> ${me.id})
    on conflict do nothing`;
  return ok();
}
