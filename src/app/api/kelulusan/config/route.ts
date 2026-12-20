import { bad, needAdmin, ok } from '@/lib/api';
import { parseWib } from '@/lib/gradFormat';
import { DEFAULT_TITLE, setConfig } from '@/lib/kelulusan';

// Admin: atur tanggal & jam kelulusan (WIB) dan judul hitung mundur. Body: { title?, gradAt: "YYYY-MM-DDTHH:mm" }
export async function PUT(req: Request) {
  const me = await needAdmin();
  if (!me) return bad('Hanya admin', 403);
  const body = await req.json().catch(() => null);
  const gradAt = parseWib(body?.gradAt);
  if (gradAt === null) return bad('Tanggal kelulusan tidak valid');
  const title = String(body?.title ?? '').trim().slice(0, 60) || DEFAULT_TITLE;
  await setConfig(title, gradAt);
  return ok();
}
