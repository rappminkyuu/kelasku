import { Calendar, CheckCircle2, Gift } from 'lucide-react';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureEvents } from '@/lib/event-db';
import { EVENTS, eventStatus } from '@/lib/events';

export const dynamic = 'force-dynamic';

const STATUS_BADGE = {
  open: { label: 'Berlangsung', cls: 'bg-green-500/20 text-green-300 border-green-500/30' },
  upcoming: { label: 'Akan datang', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
  ended: { label: 'Selesai', cls: 'bg-white/10 text-white/55 border-white/15' },
} as const;

export default async function EventsPage() {
  const me = await requireMe('/event');
  await ensureEvents();
  const claims = me.role === 'guest'
    ? []
    : await sql<{ eventId: string }[]>`select event_id from event_claims where user_id = ${me.id}`;
  const claimedSet = new Set(claims.map((c) => c.eventId));
  const now = Date.now();

  return (
    <main className="pb-24">
      <Header title="Event & Hadiah" back />
      <div className="space-y-4 p-4">
        {EVENTS.map((e) => {
          const st = STATUS_BADGE[eventStatus(e, now)];
          const claimed = claimedSet.has(e.id);
          return (
            <Link key={e.id} href={`/event/${e.id}`} className="block overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] transition hover:bg-white/[0.08]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.cover} alt={e.title} className="w-full" />
              <div className="space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">{e.title}</h2>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>{st.label}</span>
                </div>
                <p className="text-sm text-white/70">{e.desc}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/55">
                  <span className="inline-flex items-center gap-1"><Calendar size={13} /> {e.period}</span>
                  <span className="font-semibold text-white/75">{e.hashtag}</span>
                  {claimed && (
                    <span className="inline-flex items-center gap-1 font-bold text-green-300">
                      <CheckCircle2 size={13} /> Hadiah diklaim
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="relative h-12 w-12 shrink-0">
                    <div className="absolute inset-[13%] rounded-full bg-white/10" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={e.frame} alt="Bingkai profil" className="relative h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-white/85"><Gift size={13} /> Hadiah Event</p>
                    <p className="text-xs text-white/55">Bingkai profil & dekorasi sampul</p>
                  </div>
                  <span className="text-xs font-bold text-white/70">Detail ›</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
