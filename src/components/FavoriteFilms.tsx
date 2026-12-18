/* eslint-disable @next/next/no-img-element */
import { Clapperboard, Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import type { FilmView } from '@/lib/films';
import { mediaUrl } from '@/lib/media';

const hrefOf = (f: FilmView) => `${f.kind === 'galeri' ? '/galeri' : '/film'}/${f.id}`;
const srcOf = (f: FilmView) => mediaUrl(f.thumb ?? f.poster.file);

/** Koleksi film favorit di profil: poster besar + kisi, dengan lencana love. */
export function FavoriteFilms({ films, name, own }: { films: FilmView[]; name: string; own: boolean }) {
  if (!films.length) {
    return (
      <div className="flex flex-col items-center px-8 py-16 text-center text-white/50">
        <div className="relative mb-4 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-rose-500/30 to-fuchsia-500/10 ring-1 ring-white/10">
          <Heart size={28} className="text-rose-400" />
        </div>
        <p className="font-semibold text-white/70">{own ? 'Belum ada film favoritmu.' : `${name} belum punya film favorit.`}</p>
        {own && (
          <p className="mt-1 text-sm">
            Buka halaman <Link href="/film" className="font-semibold text-white underline">Film</Link>, lalu tap ikon love di poster yang kamu suka.
          </p>
        )}
      </div>
    );
  }

  const [top, ...rest] = films;

  return (
    <section className="p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <Heart size={18} className="fill-rose-500 text-rose-500" />
        <h3 className="text-[17px] font-extrabold">Film favorit</h3>
        <span className="ml-auto rounded-full bg-white/10 px-2.5 py-0.5 text-[12px] font-bold text-white/70">{films.length}</span>
      </div>

      {/* Sorotan: film terakhir yang di-love */}
      <Link
        href={hrefOf(top)}
        className="group relative block overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_10px_40px_rgba(0,0,0,.6)]"
      >
        <img
          src={srcOf(top)}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
        <div className="relative flex items-end gap-4 p-4">
          <img
            src={srcOf(top)}
            alt={top.title || 'Poster film'}
            loading="lazy"
            className="w-[38%] max-w-[170px] shrink-0 rounded-2xl border border-white/20 object-cover shadow-2xl transition duration-300 group-hover:scale-[1.03]"
            style={{ aspectRatio: '2 / 3' }}
          />
          <div className="min-w-0 pb-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
              <Heart size={11} className="fill-white" strokeWidth={0} /> Terbaru di-love
            </span>
            <h4 className="film-title mt-2 line-clamp-3 text-[34px] leading-[.95]">{top.title || 'Tanpa judul'}</h4>
            {top.description && <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-white/65">{top.description}</p>}
            <Stats f={top} />
          </div>
        </div>
      </Link>

      {/* Kisi poster */}
      {rest.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 min-[420px]:grid-cols-3">
          {rest.map((f) => (
            <Link
              key={f.id}
              href={hrefOf(f)}
              aria-label={f.title || 'Buka film'}
              className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition duration-300 hover:-translate-y-0.5 hover:border-white/30"
              style={{ aspectRatio: '2 / 3' }}
            >
              <img src={srcOf(f)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black via-black/60 to-transparent" />
              <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/55 backdrop-blur">
                <Heart size={14} className="fill-rose-500 text-rose-500" />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-2.5">
                {f.title && <p className="film-title line-clamp-2 text-[19px] leading-none">{f.title}</p>}
                <Stats f={f} small />
              </div>
            </Link>
          ))}
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 pb-2 pt-5 text-[12px] text-white/35">
        <Clapperboard size={13} /> {own ? 'Tap love di poster mana pun untuk menambah koleksimu' : `Koleksi film ${name}`}
      </p>
    </section>
  );
}

function Stats({ f, small = false }: { f: FilmView; small?: boolean }) {
  return (
    <div className={`mt-1.5 flex items-center gap-3 font-semibold text-white/70 ${small ? 'text-[11px]' : 'text-[13px]'}`}>
      <span className="flex items-center gap-1"><Heart size={small ? 11 : 13} className="fill-rose-500 text-rose-500" /> {f.favCount}</span>
      <span className="flex items-center gap-1"><MessageCircle size={small ? 11 : 13} /> {f.commentCount}</span>
    </div>
  );
}