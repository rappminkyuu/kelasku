'use client';
import { useState, type ReactNode } from 'react';
import { DAYS, PIKET, PIKET_COLORS, ROSTER, schoolNow } from '@/lib/roster';

const TABS = ['Roster', 'Piket', 'Tugas'] as const;

function Segments<T extends string | number>({ items, value, onChange, label }: {
  items: { id: T; text: string; dot?: boolean }[]; value: T; onChange: (id: T) => void; label: string;
}) {
  const index = items.findIndex((i) => i.id === value);
  return (
    <div role="group" aria-label={label} className="liquid rounded-full p-1">
      <div className="relative flex">
        <span aria-hidden className="lens" style={{ width: `${100 / items.length}%`, transform: `translateX(${index * 100}%)` }} />
        {items.map((i) => (
          <button key={i.id} onClick={() => onChange(i.id)} aria-pressed={value === i.id} className={`relative z-10 flex-1 rounded-full py-2 text-[13px] font-bold ${value === i.id ? 'text-white' : 'text-white/55'}`}>
            {i.text}
            {i.dot && <span aria-label="hari ini" className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-white" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ClassBoard({ myName, tasks }: { myName: string; tasks: ReactNode }) {
  const [now] = useState(() => schoolNow());
  const [tab, setTab] = useState<(typeof TABS)[number]>('Roster');
  const [day, setDay] = useState(now.day);
  const [week, setWeek] = useState(now.type);
  const today = ROSTER[week][day];
  const me = myName.trim().toLowerCase();
  const isMe = (name: string) => name.toLowerCase() === me;
  const days = DAYS.map((d, i) => ({ id: i, text: d.slice(0, 3), dot: !now.weekend && i === now.day }));
  const glow = tab === 'Piket' ? [PIKET_COLORS[day], '#6fb8f0'] : [today.slots[0].color, today.slots[today.slots.length - 1].color];

  return (
    <div className="relative isolate min-h-[80vh] overflow-hidden px-4 pb-6 pt-4">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute -left-20 top-10 h-72 w-72 rounded-full opacity-40 blur-3xl transition-colors duration-700" style={{ background: glow[0] }} />
        <span className="absolute -right-24 top-80 h-80 w-80 rounded-full opacity-30 blur-3xl transition-colors duration-700" style={{ background: glow[1] }} />
      </div>

      <Segments label="Bagian" items={TABS.map((t) => ({ id: t, text: t }))} value={tab} onChange={setTab} />

      {tab !== 'Tugas' && <div className="mt-3"><Segments label="Hari" items={days} value={day} onChange={setDay} /></div>}

      {tab === 'Roster' && (
        <section className="rise mt-4 space-y-3" key={`${week}-${day}`}>
          <Segments label="Jenis minggu" items={(['ganjil', 'genap'] as const).map((w) => ({ id: w, text: `Minggu ${w}${w === now.type ? ' •' : ''}` }))} value={week} onChange={setWeek} />
          <div className="flex items-end justify-between px-1 pt-2">
            <h2 className="text-3xl font-extrabold">{DAYS[day]}</h2>
            <span className="liquid rounded-full px-4 py-1.5 text-sm font-bold">{today.room}</span>
          </div>
          <ol className="space-y-3">
            {today.slots.map((slot, i) => (
              <li key={i} className="liquid flex items-center gap-4 overflow-hidden rounded-3xl p-4">
                <span aria-hidden className="absolute inset-0 -z-10 opacity-30" style={{ background: `linear-gradient(100deg, ${slot.color}, transparent 70%)` }} />
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold text-black" style={{ background: slot.color }}>{i + 1}</span>
                <span className="min-w-0">
                  <b className="block text-lg leading-tight">{slot.subject}</b>
                  <span className="text-sm text-white/65">{slot.teacher}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {tab === 'Piket' && (
        <section className="rise mt-4" key={day}>
          <div className="liquid overflow-hidden rounded-3xl p-2">
            <div className="flex items-baseline justify-between px-3 py-2">
              <h2 className="text-2xl font-extrabold" style={{ color: PIKET_COLORS[day] }}>Piket {DAYS[day]}</h2>
              <span className="text-sm text-white/55">{PIKET[day].length} orang</span>
            </div>
            <ol>
              {PIKET[day].map((name, i) => (
                <li key={name} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${isMe(name) ? 'bg-white/15' : ''}`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold text-black" style={{ background: PIKET_COLORS[day] }}>{i + 1}</span>
                  <span className="flex-1 font-semibold">{name}</span>
                  {isMe(name) && <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-black">Kamu</span>}
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-4 text-center text-sm text-white/55">Kelas bersih, pikiran jernih, prestasi meningkat.</p>
        </section>
      )}

      {/* Tetap terpasang supaya isian form tugas tidak hilang saat pindah tab */}
      <div hidden={tab !== 'Tugas'}>{tasks}</div>
    </div>
  );
}
