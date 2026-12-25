export interface EventDef {
  id: string;
  title: string;
  hashtag: string;
  /** Waktu mulai & selesai dalam milidetik (WIB). */
  startAt: number;
  endAt: number;
  period: string;
  desc: string;
  buttonImg: string;
  frame: string;
  cover: string;
}

/** Daftar event. Event berikutnya cukup ditambah di sini (paling baru di atas). */
export const EVENTS: EventDef[] = [
  {
    id: 'natal2026',
    title: 'Natal 2026',
    hashtag: '#natalanrpl',
    startAt: Date.parse('2026-12-25T00:00:00+07:00'),
    endAt: Date.parse('2026-12-30T23:59:59.999+07:00'),
    period: '25–30 Des 2026',
    desc: 'Posting 1 foto tema Natal dengan hashtag #natalanrpl untuk mendapat bingkai profil dan dekorasi sampul.',
    buttonImg: '/event/natal/tombol.webp',
    frame: '/event/natal/bingkai.webp',
    cover: '/event/natal/sampul.webp',
  },
];

export const findEvent = (id: string) => EVENTS.find((e) => e.id === id);

export const isEventOpen = (e: EventDef, now = Date.now()) => now >= e.startAt && now <= e.endAt;

export const eventStatus = (e: EventDef, now = Date.now()): 'open' | 'upcoming' | 'ended' =>
  now < e.startAt ? 'upcoming' : now <= e.endAt ? 'open' : 'ended';

export const activeEvents = (now = Date.now()) => EVENTS.filter((e) => isEventOpen(e, now));
