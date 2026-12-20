'use client';
import { CalendarDays, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { confirmBox } from '@/lib/dialog';
import { daysUntil, shortDate } from '@/lib/gradFormat';
import type { GradDate } from '@/lib/kelulusan';

function badge(d: number) {
  if (d === 0) return { text: 'Hari ini', cls: 'bg-white text-black' };
  if (d > 0) return { text: `H-${d}`, cls: 'bg-white/15 text-white' };
  return { text: 'Selesai', cls: 'bg-white/5 text-white/40' };
}

export function GradDates({ dates, isAdmin, now }: { dates: GradDate[]; isAdmin: boolean; now: number }) {
  const router = useRouter();
  const nextId = dates.find((d) => daysUntil(d.at, now) >= 0)?.id;

  async function remove(d: GradDate) {
    if (!(await confirmBox(`Hapus tanggal "${d.title}"?`))) return;
    const res = await fetch(`/api/kelulusan/dates/${d.id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  return (
    <section aria-label="Tanggal penting" className="border-b border-white/10 px-4 py-5">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><CalendarDays size={19} /> Tanggal penting</h3>
      {dates.length === 0 ? (
        <p className="text-sm text-white/50">Belum ada tanggal penting.{isAdmin ? ' Tambahkan lewat panel di atas.' : ''}</p>
      ) : (
        <ol className="relative space-y-3 border-l border-white/15 pl-5">
          {dates.map((d) => {
            const diff = daysUntil(d.at, now);
            const b = badge(diff);
            const next = d.id === nextId;
            return (
              <li key={d.id} className="relative">
                <span className={`absolute -left-[27px] top-3 h-3 w-3 rounded-full border-2 border-black ${next ? 'bg-white shadow-[0_0_0_4px_rgba(255,255,255,.18)]' : diff < 0 ? 'bg-white/25' : 'bg-white/60'}`} />
                <div className={`flex items-start gap-3 rounded-2xl border px-3.5 py-3 ${next ? 'border-white/40 bg-white/[0.07]' : 'border-white/10 bg-white/[0.03]'} ${diff < 0 ? 'opacity-60' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-white/55">{shortDate(d.at)}</p>
                    <p className="font-bold leading-snug">{d.title}</p>
                    {d.note && <p className="mt-0.5 text-sm text-white/60">{d.note}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${b.cls}`}>{b.text}</span>
                  {isAdmin && (
                    <button onClick={() => void remove(d)} aria-label={`Hapus ${d.title}`} className="-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-red-400">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
