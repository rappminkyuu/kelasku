import { bad, needAdmin, ok } from '@/lib/api';
import { parseWib } from '@/lib/gradFormat';
import { addDate } from '@/lib/kelulusan';

// Admin: tambah tanggal penting. Body: { title, date: "YYYY-MM-DD", note? }
export async function POST(req: Request) {
  const me = await needAdmin();
  if (!me) return bad('Hanya admin', 403);
  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? '').trim().slice(0, 80);
  const note = String(body?.note ?? '').trim().slice(0, 200);
  const at = parseWib(body?.date);
  if (!title) return bad('Isi nama acara');
  if (at === null) return bad('Tanggal tidak valid');
  const r = await addDate(title, note, at);
  return 'error' in r ? bad(r.error) : ok({ id: r.id });
}
