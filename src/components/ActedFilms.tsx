/* eslint-disable @next/next/no-img-element */
import { Clapperboard, Heart, MessageCircle } from 'lucide-react';
import type { FilmView } from '@/lib/films';
import { mediaUrl } from '@/lib/media';
import Link from 'next/link';

/** Film yang diperankan siswa, tampil di tab profil. */
export function ActedFilms({ films, name, own }: { films: FilmView[]; name: string; own: boolean }) {
  if (!films.length) {
    return (
      <div className="flex flex-col items-center px-8 py-16 text-center text-white/50">
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-white/10 ring-1 ring-white/10">
          <Clapperboard size={28} />
        </div>
        <p className="font-semibold text-white/70">{own ? 'Kamu belum memerankan film apa pun.' : `${name} belum memerankan film apa pun.`}</p>
        <p className="mt-1 text-sm">{own ? 'Minta pembuat film menambahkan namamu sebagai pemeran.' : 'Film yang dia perankan akan muncul di sini.'}</p>
      </div>
    );
  }
  return (
    <section className="p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <Clapperboard size={18} />
        <h3 className="text-[17px] font-extrabold">Film yang dimainkan</h3>
        <span className="ml-auto rounded-full bg-white/10 px-2.5 py-0.5 text-[12px] font-bold text-white/70">{films.length}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 min-[420px]:grid-cols-3">
        {films.map((f) => (
          <Link
            key={f.id}
            href={`/film/${f.id}`}
            aria-label={f.title || 'Buka film'}
            className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition duration-300 hover:-translate-y-0.5 hover:border-white/30"
            style={{ aspectRatio: '2 / 3' }}
          >
            <img src={mediaUrl(f.thumb ?? f.poster.file)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black via-black/60 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-2.5">
              {f.title && <p className="film-title line-clamp-2 text-[19px] leading-none">{f.title}</p>}
              <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold text-white/70">
                <span className="flex items-center gap-1"><Heart size={11} className="fill-rose-500 text-rose-500" /> {f.favCount}</span>
                <span className="flex items-center gap-1"><MessageCircle size={11} /> {f.commentCount}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
