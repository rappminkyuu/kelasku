const TZ = 'Asia/Jakarta';

export function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'baru saja';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} mnt`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} j`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} h`;
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
}

/** Sisa waktu untuk postingan sementara: "23 j lagi", "45 mnt lagi", "sebentar lagi". */
export function timeLeft(ts: number): string {
  const s = Math.max(0, Math.floor((ts - Date.now()) / 1000));
  if (s < 60) return 'sebentar lagi';
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} mnt lagi`;
  const h = Math.ceil(m / 60);
  if (h < 24) return `${h} j lagi`;
  return `${Math.ceil(h / 24)} h lagi`;
}

/** "10.45 · 16 Des 2026" seperti di halaman detail tweet. */
export function fullDate(ts: number): string {
  const d = new Date(ts);
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const date = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
  return `${time} · ${date}`;
}

/** Handle gaya Twitter yang diturunkan dari nama: "Budi Santoso" -> "@budi_santoso". */
export function handleOf(who: string | { name: string; username?: string | null }): string {
  if (typeof who !== 'string' && who.username) return `@${who.username}`;
  const name = typeof who === 'string' ? who : who.name;
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `@${slug || 'user'}`;
}

/** Angka ringkas ala TikTok: 1.234 -> "1,2 rb", 2.500.000 -> "2,5 jt". */
export function compact(n: number): string {
  const f = (v: number, unit: string) => `${(Math.floor(v * 10) / 10).toString().replace('.', ',')} ${unit}`;
  if (n >= 1_000_000) return f(n / 1_000_000, 'jt');
  if (n >= 1_000) return f(n / 1_000, 'rb');
  return String(n);
}

/** "10.45" */
export function clock(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
}
const dayKey = (ts: number) => new Date(ts).toLocaleDateString('en-CA', { timeZone: TZ });
export const sameDay = (a: number, b: number) => dayKey(a) === dayKey(b);
/** Label pemisah hari di chat: Hari ini, Kemarin, atau tanggal. */
/** "terakhir dilihat hari ini 10.45" ala WhatsApp. */
export function lastSeenLabel(ts: number): string {
  const day = dayLabel(ts).replace(/^(Hari|Kemarin)/, (w) => w.toLowerCase());
  return `terakhir dilihat ${day} ${clock(ts)}`;
}

export function dayLabel(ts: number): string {
  if (sameDay(ts, Date.now())) return 'Hari ini';
  if (sameDay(ts, Date.now() - 86_400_000)) return 'Kemarin';
  return new Date(ts).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
}
