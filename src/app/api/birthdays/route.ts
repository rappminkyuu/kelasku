import { bad, getMeOrNull, ok } from '@/lib/api';
import { todaysBirthdays } from '@/lib/birthday';

export const dynamic = 'force-dynamic';

// Daftar yang berulang tahun hari ini (nama, handle, foto, umur). Semua akun yang login boleh melihat.
export async function GET() {
  if (!(await getMeOrNull())) return bad('Belum login', 401);
  return ok(await todaysBirthdays());
}
