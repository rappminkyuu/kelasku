import { findEvent } from './events';

/** Jumlah koin tiap aktivitas. Ubah angkanya di sini saja. */
export const COIN = {
  funny: 20, // RANDOM PICTURE bertanda POTO FUNNY
  aib: 30, // RANDOM PICTURE bertanda POTO AIB
  photo: 15, // foto di Beranda
  song: 20, // tambahan kalau foto Beranda pakai lagu (total 35)
  reel: 50, // video di Beranda (masuk Reels)
  like: 5, // tiap orang lain menyukai reels-mu
};

export interface Reward {
  id: string;
  title: string;
  frame?: string;
  cover?: string;
}

export interface ShopItem extends Reward {
  price: number;
  /** Ukuran border dibanding foto profil (bawaan 1.36). Lubang sempit perlu angka lebih besar. */
  frameScale?: number;
}

export interface Theme {
  id: string;
  title: string;
  desc: string;
  items: ShopItem[];
}

/** Satu tema = border (+ sampul). `price` = harga paket, dibagi rata ke tiap barang. */
function theme(id: string, title: string, desc: string, price: number, o: { cover?: boolean; frameScale?: number } = {}): Theme {
  const cover = o.cover ?? true;
  const each = price / 2;
  const items: ShopItem[] = [{ id: `${id}-frame`, title: `Border ${title}`, frame: `/shop/${id}-frame.webp`, frameScale: o.frameScale, price: each }];
  if (cover) items.push({ id: `${id}-cover`, title: `Sampul ${title}`, cover: `/shop/${id}-cover.webp`, price: each });
  return { id, title, desc, items };
}

/** Isi toko. Tema baru cukup ditambah di sini + gambarnya di public/shop. */
export const THEMES: Theme[] = [
  theme('ocean', 'Ocean', 'Laut biru, paus, penyu, dan kerang', 250),
  theme('sakura', 'Sakura', 'Bunga sakura Jepang', 500, { frameScale: 1.46 }),
  theme('woodland', 'Mystic Woodland', 'Hutan ajaib dan jamur bercahaya', 500, { frameScale: 1.52 }),
  theme('galaxy', 'Midnight Galaxy', 'Planet, nebula, bulan, dan bintang', 500),
  // Belum ada gambar sampulnya: baru border. Kalau sudah ada, hapus `cover: false`.
  theme('velocity', 'Velocity X', 'Racing, api, dan speedometer', 500, { cover: false, frameScale: 1.3 }),
];

export const SHOP: ShopItem[] = THEMES.flatMap((t) => t.items);

/** Id paket sebuah tema. */
export const bundleId = (t: Theme) => `${t.id}-bundle`;

/** Semua hadiah yang bisa dipasang: dari event maupun toko. */
export const findReward = (id: string): Reward | undefined => findEvent(id) ?? SHOP.find((s) => s.id === id);

/** Koin untuk satu postingan baru (0 = tidak dapat). */
export function postCoins(p: { space: string; mediaType?: string; music: boolean; funny: boolean; aib: boolean }): number {
  // Funny + aib sekaligus hanya dihitung yang terbesar.
  if (p.space === 'random') return Math.max(p.funny ? COIN.funny : 0, p.aib ? COIN.aib : 0);
  if (p.space !== 'feed') return 0;
  if (p.mediaType === 'video') return COIN.reel;
  if (p.mediaType === 'image') return COIN.photo + (p.music ? COIN.song : 0);
  return 0;
}
