import { bad, needUser, ok } from '@/lib/api';
import { setAlias } from '@/lib/social';

export const dynamic = 'force-dynamic';

// Atur Identitas Rahasia di grup ini { alias }
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me || me.role === 'guest') return bad('Belum login', 401);
  const body = await req.json().catch(() => null);
  const r = await setAlias(me.id, params.id, body?.alias);
  return r.error ? bad(r.error, r.status) : ok({ alias: r.alias });
}

// Hapus Identitas Rahasia (pesan lama tetap tampil dengan nama samarannya)
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const me = await needUser();
  if (!me || me.role === 'guest') return bad('Belum login', 401);
  const r = await setAlias(me.id, params.id, null);
  return r.error ? bad(r.error, r.status) : ok({ alias: null });
}
