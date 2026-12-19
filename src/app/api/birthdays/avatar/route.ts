import { bad, getMeOrNull } from '@/lib/api';
import { todaysBirthdays } from '@/lib/birthday';

export const dynamic = 'force-dynamic';

// Meneruskan foto profil orang yang berulang tahun lewat domain sendiri, supaya bisa digambar ke poster (canvas) tanpa masalah CORS.
export async function GET(req: Request) {
  if (!(await getMeOrNull())) return bad('Belum login', 401);
  const file = new URL(req.url).searchParams.get('file') ?? '';
  if (!/^[\w-]+\.\w+$/.test(file)) return bad('File tidak valid');
  const { people } = await todaysBirthdays();
  if (!people.some((p) => p.avatar === file)) return bad('Tidak ditemukan', 404);
  const base = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? '').replace(/\/$/, '');
  const up = await fetch(`${base}/${file}`);
  if (!up.ok) return bad('Foto tidak ditemukan', 404);
  return new Response(up.body, {
    headers: { 'Content-Type': up.headers.get('content-type') ?? 'image/jpeg', 'Cache-Control': 'private, max-age=300' },
  });
}
