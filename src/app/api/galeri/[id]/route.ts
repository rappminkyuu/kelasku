import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { ensureGallery, MAX_ALBUM } from '@/lib/galleryDb';
import { notifyUsers } from '@/lib/push';

// { album } (admin) atau { tag: userId } atau { untag: userId }
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa mengubah foto', 403);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');
  await ensureGallery();
  const [film] = await sql`select 1 from films where id = ${params.id} and kind = 'galeri'`;
  if (!film) return bad('Foto tidak ditemukan', 404);

  if (typeof body.album === 'string') {
    if (me.role !== 'admin') return bad('Hanya admin yang bisa mengatur acara', 403);
    const album = body.album.replace(/\s+/g, ' ').trim().slice(0, MAX_ALBUM);
    await sql`update films set album = ${album || null} where id = ${params.id}`;
  } else if (typeof body.tag === 'string') {
    const added = await sql`
      insert into film_tags (film_id, user_id, tagged_by)
      select ${params.id}, id, ${me.id} from users where id = ${body.tag}
      on conflict do nothing returning 1`;
    if (added.length && body.tag !== me.id) {
      await notifyUsers([body.tag], { title: `${me.name} menandaimu di foto`, body: 'Ketuk untuk melihat', url: `/galeri/${params.id}`, tag: `gallery-tag:${params.id}` });
    }
  } else if (typeof body.untag === 'string') {
    // Boleh dilepas oleh yang ditandai, yang menandai, atau admin.
    await sql`
      delete from film_tags where film_id = ${params.id} and user_id = ${body.untag}
      ${me.role === 'admin' || body.untag === me.id ? sql`` : sql`and tagged_by = ${me.id}`}`;
  } else return bad('Permintaan tidak valid');
  return ok();
}
