import { sql } from './db';
import { ensureExtras } from './extras';

const WIB = 7 * 3600_000;
const DAY = 86_400_000;

/** Tanggal hari ini menurut WIB: kunci bulan-hari, awal hari ini (ms), tahun, dan label ("20 Desember"). */
export function today() {
  const now = Date.now();
  const local = now + WIB;
  const d = new Date(local);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return {
    mmdd: `${mm}-${dd}`,
    before: Math.floor(local / DAY) * DAY - WIB,
    year: d.getUTCFullYear(),
    label: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  };
}

/** Jumlah kenangan hari ini (untuk lencana di beranda). Postingan privat/disembunyikan tidak ikut. */
export async function countMemories(): Promise<number> {
  await ensureExtras();
  const t = today();
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from posts p
    where p.space = 'feed' and not p.hidden and not p.private and p.created_at < ${t.before}
      and (p.expires_at is null or p.expires_at > ${Date.now()})
      and to_char(to_timestamp((p.created_at + 25200000) / 1000.0) at time zone 'UTC', 'MM-DD') = ${t.mmdd}`;
  return r?.n ?? 0;
}
