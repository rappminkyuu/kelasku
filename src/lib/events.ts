/** Daftar event. Event berikutnya cukup ditambah di sini (paling baru di atas). */
export const EVENTS = [
  {
    id: 'natal2026', title: 'Natal 2026', hashtag: '#natalanrpl', open: true,
    desc: 'Posting 1 foto tema Natal dengan hashtag #natalanrpl untuk mendapat bingkai profil dan dekorasi sampul.',
    frame: '/event/natal/bingkai.webp', cover: '/event/natal/sampul.webp',
  },
];
export const findEvent = (id: string) => EVENTS.find((e) => e.id === id);
