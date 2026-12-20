/**
 * Desain kertas surat untuk Appreciation Wall.
 * Semua angka dalam piksel pada gambar asli (w x h), jadi tata letaknya ikut mengecil/membesar bersama kertas.
 *  left/right : batas kiri/kanan kolom tulisan
 *  rule       : posisi y garis tulis pertama (teks duduk di atas garis ini)
 *  step       : jarak antar garis
 *  lines      : jumlah garis yang aman dipakai (di bawahnya ada gambar/karakter)
 */
export type LetterId = 'bunga' | 'dora' | 'buku' | 'kitty' | 'spider' | 'sponge';

export interface LetterTemplate {
  id: LetterId;
  name: string;
  file: string;
  w: number;
  h: number;
  left: number;
  right: number;
  rule: number;
  step: number;
  lines: number;
  /** Warna tinta. */
  ink: string;
  /** Ukuran huruf = scale x jarak garis. */
  scale: number;
  /** Seberapa tinggi huruf diangkat dari garis (dalam jarak garis). */
  lift: number;
  /** Batas karakter yang masuk akal untuk kertas ini (pemeriksaan pas-tidaknya tetap dilakukan saat menulis). */
  maxChars: number;
}

export const LETTER_TEMPLATES: LetterTemplate[] = [
  { id: 'bunga', name: 'Bunga kering', file: '/surat/bunga.webp', w: 736, h: 1041, left: 88, right: 560, rule: 128, step: 52, lines: 12, ink: '#3a2f45', scale: 0.88, lift: 0.1, maxChars: 220 },
  { id: 'dora', name: 'Bintang pink', file: '/surat/dora.webp', w: 735, h: 951, left: 82, right: 660, rule: 96, step: 43.4, lines: 19, ink: '#2e0c20', scale: 0.9, lift: 0.2, maxChars: 550 },
  { id: 'buku', name: 'Buku tulis', file: '/surat/buku.webp', w: 1152, h: 2048, left: 235, right: 1110, rule: 647, step: 97.3, lines: 10, ink: '#26334d', scale: 0.8, lift: 0.1, maxChars: 190 },
  { id: 'kitty', name: 'Apel merah', file: '/surat/kitty.webp', w: 736, h: 1075, left: 82, right: 655, rule: 126, step: 54.25, lines: 9, ink: '#1c2b5a', scale: 0.8, lift: 0.12, maxChars: 190 },
  { id: 'spider', name: 'Komik', file: '/surat/spider.webp', w: 1152, h: 2048, left: 215, right: 1005, rule: 615.6, step: 51.86, lines: 17, ink: '#2a2118', scale: 0.92, lift: 0.1, maxChars: 560 },
  { id: 'sponge', name: 'Laut kuning', file: '/surat/sponge.webp', w: 1113, h: 1755, left: 235, right: 825, rule: 153, step: 61.9, lines: 19, ink: '#243a5e', scale: 0.9, lift: 0.1, maxChars: 390 },
];

export const letterTemplate = (id: string | null | undefined): LetterTemplate =>
  LETTER_TEMPLATES.find((t) => t.id === id) ?? LETTER_TEMPLATES[0];

export const isLetterId = (id: unknown): id is LetterId => LETTER_TEMPLATES.some((t) => t.id === id);

/* Metrik font Caveat 600 (hhea = typo, sama di semua platform): ascent 0.96em, descent 0.30em. */
const ASCENT = 0.96;
const DESCENT = 0.3;

/** Hitung kotak teks untuk satu kertas. Semua nilai relatif ke lebar/tinggi kertas, jadi tampil sama di ukuran apa pun. */
export function letterBox(t: LetterTemplate) {
  const f = t.step * t.scale; // ukuran huruf (px gambar)
  const baselineFromTop = t.step / 2 + ((ASCENT - DESCENT) / 2) * f;
  const top = t.rule - t.lift * t.step - baselineFromTop;
  const pw = (v: number) => `${(v / t.w) * 100}%`;
  const ph = (v: number) => `${(v / t.h) * 100}%`;
  return {
    left: pw(t.left),
    width: pw(t.right - t.left),
    top: ph(top),
    height: ph(t.lines * t.step),
    fontSize: `${(f / t.w) * 100}cqw`,
    lineHeight: `${(t.step / t.w) * 100}cqw`,
  };
}

/** Nama pendek untuk dicetak di surat. */
export const shortName = (name: string) => (name.length > 26 ? `${name.slice(0, 25).trimEnd()}…` : name);
