/** Pembantu tanggal untuk Hitung Mundur Kelulusan (aman dipakai di klien dan server). Semua menurut WIB. */
export const WIB = 7 * 3600_000;
export const DAY = 86_400_000;

/** Nomor hari (sejak 1970) menurut WIB. */
export const dayNo = (ms: number) => Math.floor((ms + WIB) / DAY);

/** Selisih hari kalender: positif = masih ada, 0 = hari ini, negatif = sudah lewat. */
export const daysUntil = (at: number, now = Date.now()) => dayNo(at) - dayNo(now);

export const longDate = (ms: number) =>
  new Date(ms).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const clockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace('.', ':');

/** "YYYY-MM-DD" atau "YYYY-MM-DDTHH:mm" (WIB) menjadi ms; null kalau tidak valid. */
export function parseWib(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  const ms = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:00+07:00`);
  return Number.isFinite(ms) ? ms : null;
}

/** ms menjadi nilai input datetime-local (WIB). */
export const toInputValue = (ms: number) => new Date(ms + WIB).toISOString().slice(0, 16);
