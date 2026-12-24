'use client';
/* eslint-disable @next/next/no-img-element */
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { MemoryAlbum } from '@/lib/autoMemories';
import { mediaUrl } from '@/lib/media';

const PHOTO_MS = 4000;

/** Pemutar kompilasi: foto berganti tiap 4 detik, video diputar sampai habis. */
export function MemoryPlayer({ album }: { album: MemoryAlbum }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const elapsed = useRef(0);
  const video = useRef<HTMLVideoElement>(null);
  const item = album.items[i];
  const last = album.items.length - 1;

  const go = (n: number) => {
    elapsed.current = 0;
    setProgress(0);
    setI(Math.max(0, Math.min(n, last)));
  };
  const next = () => (i < last ? go(i + 1) : setPaused(true));

  useEffect(() => {
    if (item.media.type !== 'image' || paused) return;
    const start = performance.now() - elapsed.current;
    const timer = setInterval(() => {
      elapsed.current = performance.now() - start;
      setProgress(Math.min(1, elapsed.current / PHOTO_MS));
      if (elapsed.current >= PHOTO_MS) {
        clearInterval(timer);
        next();
      }
    }, 50);
    return () => clearInterval(timer);
  }, [i, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => setPaused(true));
  }, [i, paused]);

  function toggle() {
    // Sudah di ujung: putar lagi dari awal.
    if (paused && i === last && progress >= 1) {
      go(0);
      if (video.current) video.current.currentTime = 0;
    }
    setPaused((p) => !p);
  }

  const round = 'grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30';

  return (
    <div className="fixed inset-0 z-[200] bg-black">
      <div className="mx-auto flex h-dvh max-w-xl flex-col pb-[max(env(safe-area-inset-bottom),12px)] pt-[max(env(safe-area-inset-top),10px)]">
        <div className="flex gap-1 px-3" aria-hidden>
          {album.items.map((x, n) => (
            <span key={x.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full bg-white" style={{ width: `${n < i ? 100 : n === i ? progress * 100 : 0}%` }} />
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 px-3 py-2">
          <h1 className="truncate text-base font-extrabold">{album.label}</h1>
          <Link href="/kenangan" aria-label="Tutup" className={round}><X size={20} /></Link>
        </div>

        <button type="button" onClick={toggle} aria-label={paused ? 'Putar' : 'Jeda'} className="min-h-0 flex-1">
          {item.media.type === 'image' ? (
            <img key={item.id} src={mediaUrl(item.media.file)} alt={item.text || `Foto dari ${item.author.name}`} className="h-full w-full object-contain" />
          ) : (
            <video
              key={item.id}
              ref={video}
              src={mediaUrl(item.media.file)}
              muted={muted}
              playsInline
              onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
              onEnded={() => { setProgress(1); next(); }}
              className="h-full w-full object-contain"
            />
          )}
        </button>

        <Link href={`/post/${item.id}`} className="block px-4 py-2">
          <span className="block text-sm font-bold">{item.author.name}</span>
          {item.text && <span className="line-clamp-2 text-sm text-white/70">{item.text}</span>}
        </Link>
        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Sebelumnya" className={round}><ChevronLeft size={22} /></button>
          <button type="button" onClick={toggle} aria-label={paused ? 'Putar' : 'Jeda'} className={round}>{paused ? <Play size={20} /> : <Pause size={20} />}</button>
          <button type="button" onClick={() => go(i + 1)} disabled={i === last} aria-label="Berikutnya" className={round}><ChevronRight size={22} /></button>
          <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'} className={round}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
        </div>
      </div>
    </div>
  );
}
