import { bad, needUser, ok } from '@/lib/api';
import { MAX_MESSAGE, addMessage } from '@/lib/kelulusan';

// Siswa & admin: kirim pesan kenangan untuk kelas. Tamu hanya membaca.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa mengirim pesan kenangan', 403);
  const body = await req.json().catch(() => null);
  const text = String(body?.text ?? '').trim().slice(0, MAX_MESSAGE);
  if (!text) return bad('Tulis pesanmu dulu');
  return ok({ id: await addMessage(me.id, text) });
}
