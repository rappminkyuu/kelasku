import { bad, getMeOrNull, needUser, ok } from '@/lib/api';
import { checkMedia } from '@/lib/files';
import { createStory, listRings } from '@/lib/stories';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await getMeOrNull();
  if (!me) return bad('Belum login', 401);
  return ok({ rings: await listRings(me.id) });
}

// Buat story { text?, media: { file, w, h } }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat story', 403);
  const body = await req.json().catch(() => null);
  let media = null;
  try {
    media = await checkMedia(body?.media);
  } catch (e) {
    return bad((e as Error).message);
  }
  const r = await createStory(me.id, body?.text, media);
  return r.id ? ok({ id: r.id }) : bad(r.error ?? 'Gagal membuat story');
}
