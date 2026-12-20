const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Awal minggu (Senin, WIB) dari sebuah waktu, sebagai tanggal YYYY-MM-DD. */
function weekStart(ts: number): string {
  const t = ts + 7 * 3600_000; // WIB
  const dow = new Date(t).getUTCDay(); // 0 = Minggu
  return iso(t - ((dow + 6) % 7) * DAY);
}

/** Kunci album RANDOM PICTURE: rekap per minggu (Senin–Minggu, WIB). */
export const albumKey = (p: { createdAt: number }) => `w-${weekStart(p.createdAt)}`;

export function albumTitle(key: string, _firstAt?: number): string { // argumen kedua tidak dipakai lagi (kompatibel dengan pemanggil lama)
  const start = Date.parse(`${key.slice(2)}T00:00:00Z`);
  const f = (ms: number, year = false) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  const now = key === `w-${weekStart(Date.now())}`;
  return `${f(start)} – ${f(start + 6 * DAY, true)}${now ? ' (minggu ini)' : ''}`;
}
