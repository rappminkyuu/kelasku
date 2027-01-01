import { bad, needUser } from '@/lib/api';
import { ownPhoto } from '@/lib/instants';

export const dynamic = 'force-dynamic';

// Khusus pemilik foto (tempat simpan instant).
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const bytes = await ownPhoto(me.id, params.id);
  if (!bytes) return bad('Instant tidak ditemukan', 404);
  return new Response(Buffer.from(bytes), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
