import { bad, getMeOrNull, needUser, ok } from '@/lib/api';
import { checkMedia } from '@/lib/files';
import { checkMusic, ensureMusic, type PostMusic } from '@/lib/music';
import { createStory, listRings, sendMentionDms } from '@/lib/stories';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await getMeOrNull();
  if (!me) return bad('Belum login', 401);
  return ok({ rings: await listRings(me.id) });
}

// Buat story { text?, media: { file, w, h }, mentions?: string[], music? (khusus foto) }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat story', 403);
  const body = await req.json().catch(() => null);
  let media = null;
  let music: PostMusic | null = null;
  try {
    media = await checkMedia(body?.media);
    if (media?.type === 'image' && body?.music) {
      await ensureMusic();
      music = await checkMusic(body.music);
    }
  } catch (e) {
    return bad((e as Error).message);
  }
  const r = await createStory(me.id, body?.text, media, body?.mentions, music);
  if (!r.id) return bad(r.error ?? 'Gagal membuat story');
  await sendMentionDms(me, r.id, r.mentioned ?? []);
  return ok({ id: r.id });
}