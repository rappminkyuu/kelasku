import { bad, ok } from '@/lib/api';
import { getMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

export const dynamic = 'force-dynamic';

// Satu foto RANDOM PICTURE acak. ?not=<id> supaya tidak mengulang foto yang baru tampil.
export async function GET(req: Request) {
  const me = await getMe();
  if (!me) return bad('Belum login', 401);
  await ensureExtras();
  const not = new URL(req.url).searchParams.get('not') ?? '';
  const [p] = await sql`
    select id, media_file, media_w, media_h from posts
    where space = 'random' and media_type = 'image' and not hidden
      and (expires_at is null or expires_at > ${Date.now()})
      ${/^[\w-]+$/.test(not) ? sql`and id <> ${not}` : sql``}
    order by random() limit 1`;
  if (!p) return ok({ post: null });
  return ok({ post: { id: p.id, file: p.mediaFile, w: p.mediaW, h: p.mediaH } });
}
