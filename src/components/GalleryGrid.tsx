'use client';
import { Heart, MessageCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { confirmBox } from '@/lib/dialog';

import type { FilmView } from '@/lib/films';
import { ImageLightbox } from './ImageLightbox';

const ratioOf = (f: FilmView) => { const { w, h } = f.poster; if (!w || !h) return 1; return Math.min(1.5, Math.max(0.7, w / h)); };
function Tile({ film, priority }: { film: FilmView; priority: boolean }) {
  const router = useRouter();
  async function remove() { if (!(await confirmBox('Hapus foto ini? Komentarnya ikut terhapus.'))) return; const res = await fetch(`/api/films/${film.id}`, { method: 'DELETE' }); if (res.ok) router.refresh(); }
  return <div className="group relative mb-1.5 block break-inside-avoid overflow-hidden rounded-xl bg-white/[0.06]" style={{ aspectRatio: String(ratioOf(film)) }}>
    <div className="h-full w-full"><ImageLightbox file={film.poster.file} title={film.title || 'Foto galeri'} shareUrl={`/galeri/${film.id}`} canDelete={film.canDelete} onDelete={remove}/></div>
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2.5 pb-2 pt-10">
      {film.title && <p className="line-clamp-2 text-[13px] font-bold leading-tight">{film.title}</p>}
      {(film.favCount > 0 || film.commentCount > 0) && <p className="mt-1 flex items-center gap-3 text-[11px] font-semibold text-white/80">{film.favCount > 0 && <span className="flex items-center gap-1"><Heart size={11} fill="currentColor"/> {film.favCount}</span>}{film.commentCount > 0 && <span className="flex items-center gap-1"><MessageCircle size={11}/> {film.commentCount}</span>}</p>}
    </div>
  </div>;
}
export function GalleryGrid({ films }: { films: FilmView[] }) { return <div className="columns-2 gap-1.5 p-1.5">{films.map((f,i) => <Tile key={f.id} film={f} priority={i<4}/>)}</div>; }
