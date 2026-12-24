/* eslint-disable @next/next/no-img-element */
import { Play } from 'lucide-react';
import Link from 'next/link';
import type { MemoryAlbum } from '@/lib/autoMemories';
import { mediaUrl } from '@/lib/media';

/** Deretan sampul kompilasi bulanan. */
export function MemoryAlbums({ albums }: { albums: MemoryAlbum[] }) {
  return (
    <section aria-label="Kompilasi otomatis" className="border-b border-white/10 py-4">
      <h2 className="px-4 text-lg font-extrabold">Kompilasi otomatis</h2>
      {albums.length === 0 ? (
        <p className="px-4 pt-1 text-sm text-white/50">Muncul setelah ada minimal 3 foto atau video di beranda dalam satu bulan.</p>
      ) : (
        <div className="mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
          {albums.map((a) => {
            const cover = a.items.find((i) => i.media.type === 'image') ?? a.items[0];
            return (
              <Link key={a.month} href={`/kenangan/${a.month}`} className="relative h-48 w-32 shrink-0 overflow-hidden rounded-2xl bg-white/10">
                {cover.media.type === 'image'
                  ? <img src={mediaUrl(cover.media.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  : <video src={`${mediaUrl(cover.media.file)}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5 pt-8">
                  <span className="block text-sm font-extrabold leading-tight">{a.label}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-white/70"><Play size={11} fill="currentColor" /> {a.items.length} momen</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
