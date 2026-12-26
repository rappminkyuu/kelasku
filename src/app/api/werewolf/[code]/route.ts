import { bad, needUser, ok } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { listSongs } from '@/lib/music';
import { CFG, chatSend, getP, playerExit, removePlayer, startGame, vote } from '@/lib/ww/engine';
import { readRoom, withRoom } from '@/lib/ww/store';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { code: string } }) {
  const me = await needUser();
  if (!me) return bad('Login dulu', 401);
  const q = new URL(req.url).searchParams;
  const data = await readRoom(params.code.toUpperCase(), me.id, Number(q.get('after')) || 0, Number(q.get('round') ?? -1));
  return data ? ok(data) : bad('Kamu tidak ada di room ini', 404);
}

export async function POST(req: Request, { params }: { params: { code: string } }) {
  const me = await needUser();
  if (!me) return bad('Login dulu', 401);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? '');
  // lagu diambil dari daftar lagu KelasKu (yang diunggah admin)
  const song = action === 'music' && body.id ? (await listSongs()).find((s) => s.id === body.id) : null;

  const res = await withRoom(params.code.toUpperCase(), (room): string | null => {
    const p = getP(room, me.id);
    if (!p || p.left) return 'Kamu tidak ada di room ini';
    const hostLobby = () => (room.host !== me.id ? 'Hanya host yang bisa' : room.step !== 'lobby' ? 'Game sudah berjalan' : null);
    switch (action) {
      case 'chat': return chatSend(room, me.id, String(body.ch), String(body.text ?? ''));
      case 'vote': return vote(room, me.id, String(body.poll), body.value == null ? null : String(body.value));
      case 'start': {
        const e = hostLobby();
        if (e) return e;
        if (room.players.length < CFG.MIN) return `Minimal ${CFG.MIN} pemain (sekarang ${room.players.length})`;
        startGame(room);
        return null;
      }
      case 'kick': {
        const e = hostLobby();
        if (e) return e;
        if (body.uid === me.id) return 'Tidak bisa kick diri sendiri';
        removePlayer(room, String(body.uid));
        return null;
      }
      case 'close': {
        const e = hostLobby();
        if (e) return e;
        room.players = [];
        return null;
      }
      case 'leave':
        if (room.step === 'lobby') removePlayer(room, me.id);
        else playerExit(room, me.id);
        return null;
      case 'music': {
        const e = hostLobby();
        if (e) return e;
        room.music = song ? { title: song.title, artist: song.artist, audio: mediaUrl(song.audio), cover: mediaUrl(song.cover) } : null;
        return null;
      }
      default: return 'Aksi tidak dikenal';
    }
  });
  if (!res) return bad('Room tidak ditemukan', 404);
  return res.value ? bad(res.value, 409) : ok();
}
