/** Pesan suara: format waktu dan bentuk gelombang. */

export const WAVE_BARS = 48;

/** 65000 ms -> "1:05"; lebih dari satu jam -> "1:02:03". Tidak ada batas durasi. */
export function fmtDur(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Level suara (0..1, satu sampel per ~100 ms) -> WAVE_BARS batang, satu karakter base36 (0..35) per batang. */
export function encodeWave(levels: number[]): string | undefined {
  if (!levels.length) return undefined;
  const bars: number[] = [];
  for (let i = 0; i < WAVE_BARS; i++) {
    const a = Math.min(levels.length - 1, Math.floor((i * levels.length) / WAVE_BARS));
    const b = Math.max(a + 1, Math.floor(((i + 1) * levels.length) / WAVE_BARS));
    let peak = 0;
    for (let j = a; j < b && j < levels.length; j++) peak = Math.max(peak, levels[j]);
    bars.push(peak);
  }
  const top = Math.max(0.05, ...bars);
  return bars.map((v) => Math.min(35, Math.round(Math.sqrt(v / top) * 35)).toString(36)).join('');
}

/** Kebalikan encodeWave -> tinggi batang 0..1. Tanpa data: pola datar. */
export function decodeWave(wave?: string): number[] {
  if (!wave) return Array.from({ length: 40 }, (_, i) => 0.25 + 0.2 * Math.abs(Math.sin(i * 0.9)));
  return [...wave].map((c) => Math.min(1, Math.max(0, parseInt(c, 36) / 35 || 0)));
}
