'use client';
import { ChevronLeft, ChevronRight, GalleryHorizontal, Ghost, LayoutGrid, Laugh, Rows3 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { PostView } from '@/lib/queries';
import { PostCard } from './PostCard';

type Mode = 'daftar' | 'geser' | 'grid';
const MODES = [
  { id: 'daftar', label: 'Daftar', Icon: Rows3 },
  { id: 'geser', label: 'Geser', Icon: GalleryHorizontal },
  { id: 'grid', label: 'Grid', Icon: LayoutGrid },
] as const;
const KEY = 'randompicture:tampilan';
/** Jumlah foto yang ditambahkan tiap kali mendekati ujung, supaya HP tidak merender semuanya sekaligus. */
const STEP = 24;

/** Foto RANDOM PICTURE dengan tiga tampilan: daftar ke bawah, geser kanan-kiri, atau grid. */
export function RandomGallery({ posts }: { posts: PostView[] }) {
  const [mode, setMode] = useState<Mode>('daftar');
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(STEP);
  const more = useRef<HTMLDivElement>(null);
  /** Foto yang harus langsung tampil begitu mode geser terpasang. */
  const target = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'geser' || saved === 'grid') setMode(saved);
    } catch { /* penyimpanan diblokir */ }
  }, []);

  useLayoutEffect(() => {
    const el = track.current;
    if (mode !== 'geser' || !el) return;
    el.scrollLeft = (target.current ?? index) * el.clientWidth;
    target.current = null;
    // Hanya saat mode berganti; index berubah karena digeser tidak perlu menggulung ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Daftar dan grid: tambah foto saat penanda di bawah sudah dekat layar.
  useEffect(() => {
    const el = more.current;
    if (mode === 'geser' || !el) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((n) => n + STEP); }, { rootMargin: '800px' });
    io.observe(el);
    return () => io.disconnect();
  }, [mode, shown, posts.length]);

  // Geser: tambah foto saat sudah dekat ujung kanan.
  useEffect(() => {
    if (mode === 'geser' && index >= shown - 4) setShown((n) => n + STEP);
  }, [mode, index, shown]);

  const visible = posts.slice(0, shown);

  function choose(next: Mode) {
    setMode(next);
    try { localStorage.setItem(KEY, next); } catch { /* penyimpanan diblokir */ }
  }

  function openAt(i: number) {
    target.current = i;
    setIndex(i);
    choose('geser');
  }

  function go(i: number) {
    const el = track.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }

  const current = Math.min(index, posts.length - 1);
  const arrow = 'grid h-10 w-10 place-items-center rounded-full border border-white/10 hover:bg-white/10 disabled:opacity-30';

  return (
    <>
      <div className="flex gap-2 border-b border-white/10 px-4 py-2" role="group" aria-label="Pilih tampilan">
        {MODES.map(({ id, label, Icon }) => (
          <button key={id} type="button" onClick={() => choose(id)} aria-pressed={mode === id} className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] font-bold ${mode === id ? 'bg-white text-black' : 'bg-white/[0.06] text-white/60 hover:text-white'}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {mode === 'grid' && (
        <div className="grid grid-cols-3 gap-0.5 p-0.5">
          {visible.map((p, i) => p.media && (
            <button key={p.id} type="button" onClick={() => openAt(i)} aria-label={`Buka foto ${i + 1}`} className="relative aspect-square overflow-hidden bg-white/5 active:opacity-70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(p.media.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
              {(p.funny || p.aib) && (
                <span className="absolute bottom-1 left-1 flex gap-1 rounded-full bg-black/60 px-1.5 py-1">
                  {p.funny && <Laugh size={13} className="text-amber-300" aria-label="POTO FUNNY" />}
                  {p.aib && <Ghost size={13} className="text-fuchsia-300" aria-label="POTO AIB" />}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {mode === 'geser' && (
        <div className="flex items-center justify-between px-4 py-2">
          <button type="button" onClick={() => go(current - 1)} disabled={current <= 0} aria-label="Foto sebelumnya" className={arrow}><ChevronLeft size={20} /></button>
          <span className="text-sm font-bold text-white/60" aria-live="polite">{current + 1} / {posts.length}</span>
          <button type="button" onClick={() => go(current + 1)} disabled={current >= posts.length - 1} aria-label="Foto berikutnya" className={arrow}><ChevronRight size={20} /></button>
        </div>
      )}

      {/* Daftar dan geser memakai kartu yang sama, jadi suka dan reaksi tidak hilang saat tampilan diganti. */}
      <div
        ref={track}
        onScroll={mode === 'geser' ? (e) => { const el = e.currentTarget; if (el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth)); } : undefined}
        className={mode === 'geser' ? 'flex snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : mode === 'grid' ? 'hidden' : ''}
      >
        {visible.map((p) => (
          <div key={p.id} className={mode === 'geser' ? 'w-full min-w-0 shrink-0 snap-center snap-always' : ''}>
            <PostCard post={p} />
          </div>
        ))}
      </div>
      {mode !== 'geser' && shown < posts.length && <div ref={more} className="py-6 text-center text-xs text-white/40">Memuat foto lainnya…</div>}
    </>
  );
}
