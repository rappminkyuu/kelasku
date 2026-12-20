'use client';
import { ArrowRight, HeartHandshake, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { timeAgo } from '@/lib/format';
import type { LetterView } from '@/lib/apresiasi';
import { letterTemplate } from '@/lib/letterTemplates';
import { Letter } from './Letter';

const PINS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
const hash = (s: string) => Array.from(s).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Dinding surat: kartu surat yang "ditempel" miring-miring. Ketuk untuk membaca ukuran penuh. */
export function AppreciationWall({ letters, emptyTitle, emptyHint }: { letters: LetterView[]; emptyTitle: string; emptyHint: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<LetterView | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', esc); };
  }, [open]);

  async function remove(l: LetterView) {
    if (busy || !(await confirmBox('Hapus surat ini dari dinding?'))) return;
    setBusy(true);
    const res = await fetch(`/api/apresiasi/${l.id}`, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (res?.ok) { setOpen(null); router.refresh(); }
  }

  if (!letters.length) {
    return (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/10"><HeartHandshake size={28} /></div>
        <p className="font-semibold text-white/70">{emptyTitle}</p>
        <p className="mt-1 text-sm">{emptyHint}</p>
      </div>
    );
  }

  const t = open ? letterTemplate(open.template) : null;
  return (
    <>
      <div className="columns-2 gap-4 px-4 py-5" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
        {letters.map((l) => {
          const h = hash(l.id);
          const tilt = ((h % 41) - 20) / 10; // -2° .. 2°
          return (
            <div key={l.id} className="mb-6 break-inside-avoid">
              <button
                type="button"
                onClick={() => setOpen(l)}
                aria-label={`Surat dari ${l.from.name} untuk ${l.to.name}`}
                className="group relative block w-full origin-top transition duration-300 hover:!rotate-0 active:scale-[0.97]"
                style={{ transform: `rotate(${tilt}deg)` }}
              >
                <span aria-hidden className="absolute -top-2 left-1/2 z-10 h-4 w-4 -translate-x-1/2 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.6),inset_-1px_-1px_2px_rgba(0,0,0,0.35),inset_1px_1px_2px_rgba(255,255,255,0.5)]" style={{ background: PINS[(h >>> 3) % PINS.length] }} />
                <Letter templateId={l.template} to={l.to.name} from={l.from.name} body={l.text} className="rounded-sm shadow-[0_10px_24px_rgba(0,0,0,0.6)]" />
              </button>
              <p className="mt-2 flex items-center gap-1 px-1 text-[11px] font-semibold text-white/55">
                <span className="min-w-0 truncate">{l.from.name}</span><ArrowRight size={11} className="shrink-0" /><span className="min-w-0 truncate text-white/80">{l.to.name}</span>
              </p>
            </div>
          );
        })}
      </div>

      {open && t && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Surat apresiasi" onClick={() => setOpen(null)}>
          <button type="button" onClick={() => setOpen(null)} aria-label="Tutup" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={20} /></button>
          <div onClick={(e) => e.stopPropagation()} className="flex flex-col items-center">
            <div style={{ width: `min(92vw, 460px, calc((100dvh - 190px) * ${t.w / t.h}))` }}>
              <Letter templateId={open.template} to={open.to.name} from={open.from.name} body={open.text} className="rounded-md shadow-[0_20px_60px_rgba(0,0,0,0.7)]" />
            </div>
            <div className="mt-4 flex w-full max-w-[460px] items-center gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-1.5 font-bold">
                  <Link href={`/u/${open.from.id}`} className="hover:underline">{open.from.name}</Link>
                  <ArrowRight size={14} className="text-white/50" />
                  <Link href={`/u/${open.to.id}`} className="hover:underline">{open.to.name}</Link>
                </p>
                <p className="text-xs text-white/50" suppressHydrationWarning>{timeAgo(open.createdAt)}</p>
              </div>
              {open.canDelete && (
                <button type="button" disabled={busy} onClick={() => remove(open)} className="flex items-center gap-1.5 rounded-full border border-red-400/40 px-3.5 py-2 text-[13px] font-bold text-red-400 hover:bg-red-500/10 disabled:opacity-40"><Trash2 size={15} /> Hapus</button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
