/** Konstanta dan tipe foto instant, dipakai server maupun browser. */

export const INSTANT_TTL = 24 * 60 * 60 * 1000;
/** Ukuran foto: persegi, dipotong bentuk bingkai instant saat ditampilkan. */
export const INSTANT_W = 1080;
export const INSTANT_H = 1080;
export const INSTANT_MAX_BYTES = 3 * 1024 * 1024;
export const MAX_INSTANT_CAPTION = 60;
export const MAX_INSTANT_COMMENT = 500;
export const INSTANT_REACTIONS = ['😂', '❤️', '🔥', '😮', '👏'];

/**
 * true  = foto instant orang lain hanya bisa dibuka di APK, karena hanya APK yang bisa memblokir screenshot dan rekam layar.
 * false = browser biasa juga boleh membuka (screenshot TIDAK bisa dicegah di browser).
 */
export const INSTANT_WAJIB_APK = false;
