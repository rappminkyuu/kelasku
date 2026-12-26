import { bad, needUser, ok } from '@/lib/api';
import { addPlayer, CFG, getP } from '@/lib/ww/engine';
import { newRoom, overview, roomOfUser, touch, withRoom } from '@/lib/ww/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await needUser();
  if (!me) return bad('Login dulu', 401);
  return ok(await overview(me.id));
}

export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa main. Login dulu ya.', 401);
  const body = await req.json().catch(() => null);
  const mine = await roomOfUser(me.id);

  if (body?.action === 'create') {
    if (mine) return bad('Kamu masih ada di sebuah room', 409);
    return ok({ code: await newRoom(me, body.isPublic !== false) });
  }
  if (body?.action === 'join') {
    const code = String(body.code ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) return bad('Kode room tidak valid');
    if (mine && mine !== code) return bad(`Kamu masih ada di room ${mine}`, 409);
    await touch(code, me.id);
    const res = await withRoom(code, (room) => {
      const p = getP(room, me.id);
      if (p) return p.left ? 'Kamu sudah keluar dari game ini. Tunggu gamenya selesai.' : null;
      if (room.step !== 'lobby') return 'Game di room ini sudah dimulai';
      if (room.players.length >= CFG.MAX) return `Room penuh (maks ${CFG.MAX})`;
      addPlayer(room, me);
      return null;
    });
    if (!res) return bad('Room tidak ditemukan', 404);
    return res.value ? bad(res.value, 409) : ok({ code });
  }
  return bad('Aksi tidak dikenal');
}
