import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { sql } from '@/lib/db';
import { checkMedia } from '@/lib/files';
import { ensureMusic, listSongs } from '@/lib/music';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await needUser())) return bad('Belum login', 401);
  return ok({ songs: await listSongs() });
}

export async function POST(req: Request) {
  if ((await needUser())?.role !== 'admin') return bad('Khusus admin', 403);
  const b = await req.json().catch(() => null);
  const title = String(b?.title ?? '').trim().slice(0, 100);
  const artist = String(b?.artist ?? '').trim().slice(0, 100);
  if (!title || !artist) return bad('Judul dan artis wajib diisi');
  try {
    const cover = await checkMedia({ file: b.cover });
    const audio = await checkMedia({ file: b.audio }, { audio: true });
    if (cover?.type !== 'image' || !audio || audio.type === 'image') return bad('Cover harus gambar, lagu harus audio');
    await ensureMusic();
    await sql`insert into songs values (${randomUUID()}, ${title}, ${artist}, ${cover.file}, ${audio.file}, ${Date.now()})`;
  } catch (e) {
    return bad((e as Error).message);
  }
  return ok();
}

export async function DELETE(req: Request) {
  if ((await needUser())?.role !== 'admin') return bad('Khusus admin', 403);
  await ensureMusic();
  // File di R2 sengaja tidak dihapus: postingan lama masih memakainya.
  await sql`delete from songs where id = ${new URL(req.url).searchParams.get('id') ?? ''}`;
  return ok();
}
