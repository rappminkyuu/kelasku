/** Daftar reaksi emoji untuk RANDOM PICTURE (aman dipakai di klien dan server). */
export const REACTIONS = ['❤️', '😂', '🔥', '😮', '👏'] as const;
export type ReactionEmoji = (typeof REACTIONS)[number];
export interface ReactionCount { emoji: string; count: number }

/** Jumlah laporan yang membuat foto otomatis disembunyikan sampai admin memeriksanya. */
export const AUTO_HIDE_REPORTS = 3;
