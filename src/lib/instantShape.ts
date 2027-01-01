/** Bentuk bingkai foto instant (koordinat 100x100): sisi menggembung, sudut kecil membulat. */
export const INSTANT_PATH = 'M18 6C35-1 65-1 82 6C90 7 93 10 94 18C101 35 101 65 94 82C93 90 90 93 82 94C65 101 35 101 18 94C10 93 7 90 6 82C-1 65-1 35 6 18C7 10 10 7 18 6Z';

const mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${INSTANT_PATH}'/></svg>`)}") center / 100% 100% no-repeat`;

/** style untuk elemen yang dipotong mengikuti bentuk instant. */
export const instantShape = { mask, WebkitMask: mask };
