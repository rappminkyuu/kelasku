'use client';
import { Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { FilmView } from '@/lib/films';
import { mediaUrl } from '@/lib/media';

/** Rasio dibatasi supaya kisi tetap rapi: tidak terlalu tinggi atau terlalu lebar. */
const ratioOf = (f: FilmView) => {
  const { w, h } = f.poster;
  if (!w || !h) return 1;
  return Math.min(1.5, Math.max(0.7, w / h));
};

function Tile({ film, priority }: { film: FilmView; priority: boolean }) {
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const src = mediaUrl(film.thumb ?? film.poster.file);

  // gambar yang sudah ada di cache bisa selesai sebelum React siap
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth > 0) setLoaded(true); }, []);

  return (
    <Link
      href={`/galeri/${film.id}`}
      aria-label={film.title || 'Buka foto'}
      className="group relative mb-1.5 block break-inside-avoid overflow-hidden rounded-xl bg-white/[0.06] active:scale-[0.98]"
      style={{ aspectRatio: String(ratioOf(film)), transition: 'transform .15s' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        src={src}
        alt={film.title}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover transition-[opacity,transform] duration-500 group-hover:scale-[1.03] ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
      {(film.title || film.favCount > 0 || film.commentCount > 0) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2.5 pb-2 pt-10">
          {film.title && <p className="line-clamp-2 text-[13px] font-bold leading-tight">{film.title}</p>}
          {(film.favCount > 0 || film.commentCount > 0) && (
            <p className="mt-1 flex items-center gap-3 text-[11px] font-semibold text-white/80">
              {film.favCount > 0 && <span className="flex items-center gap-1"><Heart size={11} fill="currentColor" /> {film.favCount}</span>}
              {film.commentCount > 0 && <span className="flex items-center gap-1"><MessageCircle size={11} fill="currentColor" /> {film.commentCount}</span>}
            </p>
          )}
        </div>
      )}
    </Link>
  );
}

/** Galeri bentuk kisi dua kolom (masonry): banyak foto terlihat sekaligus, sekali ketuk untuk membuka. */
export function GalleryGrid({ films }: { films: FilmView[] }) {
  return (
    <div className="columns-2 gap-1.5 p-1.5">
      {films.map((f, i) => <Tile key={f.id} film={f} priority={i < 4} />)}
    </div>
  );
}