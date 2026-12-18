import { bad, needUser, ok } from '@/lib/api';
import { checkStickerKey } from '@/lib/files';
import { addSticker, listStickers } from '@/lib/stickers';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ stickers: await listStickers(me.id) });
}

// Simpan stiker { file } (hasil unggahan klien) ke koleksimu.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat stiker', 403);
  const body = await req.json().catch(() => null);
  let file: string;
  try {
    file = await checkStickerKey(body?.file);
  } catch (e) {
    return bad((e as Error).message);
  }
  const r = await addSticker(me.id, file);
  return r.error ? bad(r.error) : ok();
}
