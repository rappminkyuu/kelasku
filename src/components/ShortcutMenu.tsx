'use client';
import { CalendarCheck, Camera, ChevronRight, Clapperboard, HeartHandshake, History, Hourglass, Images, Inbox, Moon, Palette, Radio, Shield, Sparkles, Store, Waypoints, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Halaman beranda adalah server component, jadi yang dikirim ke sini cuma data biasa (ikon dipilih lewat href).
const ICONS: Record<string, LucideIcon> = {
  '/tugas': CalendarCheck, '/toko': Store, '/werewolf': Moon, '/live': Radio, '/kenangan': History, '/pertemanan': Waypoints,
  '/wrapped': Sparkles, '/apresiasi': HeartHandshake, '/galeri': Images, '/random-picture': Camera, '/film': Clapperboard,
  '/canvas': Palette, '/saran': Inbox, '/kapsul': Hourglass, '/admin': Shield,
};
/** Selalu tampil langsung, tidak ikut ditumpuk. */
const PINNED = ['/galeri', '/random-picture'];

export type Shortcut = { href: string; label: string; badge: number };

const Badge = ({ n }: { n: number }) => (
  <span className="min-w-[18px] rounded-full bg-white px-1 text-center text-[10px] font-extrabold leading-[18px] text-black">{n}</span>
);

export function ShortcutMenu({ items }: { items: Shortcut[] }) {
  const [open, setOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pinned = items.filter((i) => PINNED.includes(i.href));
  const rest = items.filter((i) => !PINNED.includes(i.href));
  const restBadge = rest.reduce((sum, i) => sum + i.badge, 0);

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <nav aria-label="Pintasan" className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        {pinned.map(({ href, label }) => {
          const Icon = ICONS[href];
          return (
            <Link key={href} href={href} className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-sm font-bold transition hover:bg-white/10 active:scale-[0.97]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-black"><Icon size={20} /></span>
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>

      {/* Dua lapis di belakang membuat kartunya terlihat bertumpuk. */}
      <div className="relative mt-2 pb-3">
        <div aria-hidden className="absolute inset-x-6 bottom-0 h-8 rounded-2xl border border-white/10 bg-white/[0.03]" />
        <div aria-hidden className="absolute inset-x-3 bottom-1.5 h-8 rounded-2xl border border-white/10 bg-neutral-950" />
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className="relative flex w-full items-center gap-3 rounded-2xl border border-white/15 bg-neutral-900 p-3 text-left transition active:scale-[0.98]">
          <span aria-hidden className="flex shrink-0 -space-x-3">
            {rest.slice(0, 4).map(({ href }) => {
              const Icon = ICONS[href];
              return <span key={href} className="grid h-10 w-10 place-items-center rounded-full border-2 border-neutral-900 bg-neutral-800 text-white/80"><Icon size={18} /></span>;
            })}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">Menu lainnya</span>
            <span className="block truncate text-xs text-white/50">{rest.length} pilihan</span>
          </span>
          {restBadge > 0 && <Badge n={restBadge} />}
          <ChevronRight size={18} className="shrink-0 text-white/40" />
        </button>
      </div>

      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Menu lainnya">
          <button type="button" tabIndex={-1} aria-label="Tutup menu" onClick={() => setOpen(false)} className="menu-fade absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="menu-up relative max-h-[80dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl border border-white/10 bg-neutral-950 px-3 pb-[max(env(safe-area-inset-bottom),16px)] pt-2 sm:rounded-3xl">
            <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-white/20 sm:hidden" />
            <div className="flex items-center justify-between py-2 pl-1">
              <h2 className="text-base font-extrabold">Menu lainnya</h2>
              <button ref={closeButton} type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full bg-white/10"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {rest.map(({ href, label, badge }, i) => {
                const Icon = ICONS[href];
                return (
                  <Link key={href} href={href} onClick={() => setOpen(false)} style={{ animationDelay: `${i * 25}ms` }} className="menu-item relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-1 py-4 text-xs font-bold active:bg-white/15">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-white/10"><Icon size={22} /></span>
                    <span className="max-w-full truncate">{label}</span>
                    {badge > 0 && <span className="absolute right-1.5 top-1.5"><Badge n={badge} /></span>}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </nav>
  );
}
