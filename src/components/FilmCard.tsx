'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, MessageCircle, Repeat2, Share } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FilmView } from '@/lib/films';
import { fullDate, handleOf, timeAgo } from '@/lib/format';
import { Avatar } from './Avatar';
import { MediaView } from './MediaView';
import { MoreMenu } from './MoreMenu';
import { UserName } from './UserName';

/** Kartu film gaya Beranda. `detail` = tampilan halaman film (seperti detail postingan). */
export function FilmPost({ film, detail = false }: { film: FilmView; detail?: boolean }) {
  const router = useRouter();
  const [fav, setFav] = useState(film.favorited);
  const [favCount, setFavCount] = useState(film.favCount);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const handle = handleOf(film.author.name);
  const href = film.author.id === 'gone' ? null : `/u/${film.author.id}`;
  const icon = detail ? 22 : 18;
  const gallery = film.kind === 'galeri';
  const noun = gallery ? 'foto' : 'film';
  const home = gallery ? '/galeri' : '/film';
  const url = `${home}/${film.id}`;
  const titleClass = gallery ? 'font-extrabold leading-tight' : 'film-title';

  async function toggleFav() {
    if (busy) return;
    setBusy(true);
    const next = !fav;
    setFav(next);
    setFavCount((c) => c + (next ? 1 : -1));
    const res = await fetch(`/api/films/${film.id}/favorite`, { method: 'POST' }).catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      setFav(d.favorited);
      setFavCount(d.count);
    } else {
      setFav(!next);
      setFavCount((c) => c + (next ? -1 : 1));
    }
    setBusy(false);
  }

  async function remove() {
    if (!(await confirmBox(`Hapus ${noun} ini? Komentarnya ikut terhapus.`))) return;
    const res = await fetch(`/api/films/${film.id}`, { method: 'DELETE' });
    if (res.ok) {
      if (detail) router.replace(home);
      router.refresh();
    }
  }

  async function share() {
    const full = `${location.origin}${url}`;
    try {
      if (navigator.share) await navigator.share({ url: full });
      else {
        await navigator.clipboard.writeText(full);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch { /* dibatalkan */ }
  }

  const avatar = <Avatar user={film.author} size={detail ? 48 : 42} />;
  const btn = 'group flex items-center gap-1.5 rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white';
  const poster = <MediaView media={film.poster} className="mt-3 rounded-2xl border border-white/10" />;
  const favBtn = film.canFavorite ? (
    <button
      onClick={toggleFav}
      aria-pressed={fav}
      aria-label={fav ? `Hapus dari ${noun} favorit` : `Jadikan ${noun} favorit`}
      title={fav ? `Hapus dari ${noun} favorit` : `Jadikan ${noun} favorit`}
      className={`${btn} active:scale-90 ${fav ? '!text-white' : ''}`}
    >
      <Repeat2 size={icon} strokeWidth={fav ? 3 : 2} />
      {!detail && <span className="text-[13px]">{favCount || ''}</span>}
    </button>
  ) : <span className="w-[34px]" />;
  const shareBtn = (
    <button onClick={share} aria-label="Bagikan" className={btn}>
      {copied ? <Check size={icon} /> : <Share size={icon} />}
    </button>
  );

  if (detail) {
    return (
      <article className="border-b border-white/10 px-4 pt-3">
        <div className="flex items-center gap-3">
          {href ? <Link href={href}>{avatar}</Link> : avatar}
          <div className="min-w-0 flex-1 leading-tight">
            <UserName user={film.author} className="font-bold" badge={18} />
            <p className="truncate text-[15px] text-white/50">{handle}</p>
          </div>
          {film.canDelete && <MoreMenu onDelete={remove} label={`Hapus ${noun}`} />}
        </div>

        <h2 className={`${titleClass} mt-3 ${gallery ? 'text-2xl' : 'text-[44px]'}`}>{film.title}</h2>
        {film.description && <p className="mt-2 whitespace-pre-wrap break-words text-[17px] leading-snug">{film.description}</p>}
        {poster}
        <p className="mt-3 text-[15px] text-white/50" suppressHydrationWarning>{fullDate(film.createdAt)}</p>

        <div className="mt-3 flex gap-5 border-t border-white/10 py-3 text-[15px] text-white/50">
          <span><b className="text-white">{film.commentCount}</b> Komentar</span>
          <span><b className="text-white">{favCount}</b> Favorit</span>
        </div>

        <div className="flex justify-around border-t border-white/10 py-1">
          <a href="#komentar" aria-label="Komentar" className={btn}><MessageCircle size={icon} /></a>
          {favBtn}
          {shareBtn}
        </div>
      </article>
    );
  }

  return (
    <article className="flex gap-3 border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.02]">
      {href ? <Link href={href} aria-label={`Profil ${film.author.name}`}>{avatar}</Link> : avatar}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[15px]">
          {href
            ? <Link href={href} className="min-w-0 max-w-[55%] font-bold hover:underline"><UserName user={film.author} /></Link>
            : <UserName user={film.author} className="max-w-[55%] font-bold" />}
          <span className="min-w-0 truncate text-white/50">{handle}</span>
          <span className="text-white/50">·</span>
          <Link href={url} className="shrink-0 text-white/50 hover:underline" suppressHydrationWarning>{timeAgo(film.createdAt)}</Link>
          {film.canDelete && <MoreMenu onDelete={remove} label={`Hapus ${noun}`} />}
        </div>

        <Link href={url} className="block">
          <h3 className={`${titleClass} mt-0.5 ${gallery ? 'text-lg' : 'text-[30px]'}`}>{film.title}</h3>
          {film.description && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{film.description}</p>}
        </Link>
        {poster}

        <div className="-ml-2 mt-1 flex max-w-sm justify-between">
          <Link href={`${url}#komentar`} aria-label="Komentar" className={btn}>
            <MessageCircle size={icon} /> <span className="text-[13px]">{film.commentCount || ''}</span>
          </Link>
          {favBtn}
          {shareBtn}
        </div>
      </div>
    </article>
  );
}

export function FilmList({ films, label }: { films: FilmView[]; label?: string }) {
  return (
    <>
      {films.map((f) => (
        <div key={f.id}>
          {label && (
            <p className="flex items-center gap-2 px-4 pt-3 text-[13px] font-semibold text-white/50">
              <Repeat2 size={15} /> {label}
            </p>
          )}
          <FilmPost film={f} />
        </div>
      ))}
    </>
  );
}
