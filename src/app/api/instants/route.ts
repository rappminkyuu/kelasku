import { bad, needUser, ok } from '@/lib/api';
import { isBlob } from '@/lib/files';
import { INSTANT_MAX_BYTES } from '@/lib/instantShared';
import { createInstant, listInbox } from '@/lib/instants';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  return ok({ inbox: await listInbox(me.id) });
}

// FormData { photo: JPEG, caption? }
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat instant', 403);
  const form = await req.formData().catch(() => null);
  const photo = form?.get('photo');
  if (!isBlob(photo) || !photo.size) return bad('Foto tidak ada');
  if (photo.size > INSTANT_MAX_BYTES) return bad('Foto terlalu besar');
  const bytes = Buffer.from(await photo.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return bad('Foto harus JPEG');
  return ok({ id: await createInstant(me.id, bytes, form?.get('caption')) });
}
