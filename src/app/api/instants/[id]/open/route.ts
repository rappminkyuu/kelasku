import { bad, needUser } from '@/lib/api';
import { openInstant } from '@/lib/instants';

export const dynamic = 'force-dynamic';

// Sekali lihat: balasannya langsung isi foto, dan tidak bisa diminta ulang.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuka instant', 403);
  const bytes = await openInstant(me.id, params.id);
  if (!bytes) return bad('Instant sudah dilihat atau sudah berakhir', 410);
  return new Response(Buffer.from(bytes), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
}
