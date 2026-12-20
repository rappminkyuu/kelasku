'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Download, Heart, MessageCircle, Share } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FilmView } from '@/lib/films';
import { fullDate, timeAgo } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import { EditFilmDialog } from './EditFilmDialog';
import { FilmCast } from './FilmCast';
import { MediaView } from './MediaView';
import { MoreMenu } from './MoreMenu';

/** Kartu film gaya Beranda. `detail` = tampilan halaman film (seperti detail postingan). */
export function FilmPost({ film, detail = false }: { film: FilmView; detail?: boolean }) {
  const router = useRouter();
  const [fav, setFav] = useState(film.favorited);
  const [favCount, setFavCount] = useState(film.favCount);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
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

  /** Simpan foto asli ke perangkat. Lewat blob supaya benar-benar terunduh (bukan hanya terbuka di tab baru). */
  async function download() {
    if (saving) return;
    setSaving(true);
    const src = mediaUrl(film.poster.file);
    const ext = film.poster.file.split('.').pop() ?? 'jpg';
    const base = (film.title || `kelasku-${film.id.slice(0, 8)}`).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'kelasku';
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error('gagal');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${base}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      window.open(src, '_blank'); // cadangan: buka foto asli, lalu tahan untuk menyimpan
    }
    setSaving(false);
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

  const btn = 'group flex items-center gap-1.5 rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white';
  const poster = <MediaView media={film.poster} className="mt-3 rounded-2xl border border-white/10" openHref={detail ? undefined : url} lightbox={{ title: film.title || (gallery ? 'Galeri' : 'Poster'), shareUrl: url, canDelete: film.canDelete, onDelete: remove }} />;
  const favBtn = film.canFavorite ? (
    <button
      onClick={toggleFav}
      aria-pressed={fav}
      aria-label={fav ? `Hapus love dari ${noun}` : `Love ${noun} ini`}
      title={fav ? `Hapus love dari ${noun}` : `Love ${noun} ini`}
      className={`${btn} active:scale-90 ${fav ? '!text-rose-500' : 'hover:!text-rose-400'}`}
    >
      <Heart key={String(fav)} size={icon} strokeWidth={2} className={fav ? 'fill-rose-500 animate-heart-pop' : ''} />
      {!detail && <span className="text-[13px]">{favCount || ''}</span>}
    </button>
  ) : <span className="w-[34px]" />;
  const downloadBtn = (
    <button onClick={download} disabled={saving} aria-label="Unduh foto" title="Unduh foto" className={`${btn} disabled:opacity-50`}>
      <Download size={icon} />
    </button>
  );
  const editDialog = editing && (
    <EditFilmDialog film={film} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); router.refresh(); }} />
  );
  const shareBtn = (
    <button onClick={share} aria-label="Bagikan" className={btn}>
      {copied ? <Check size={icon} /> : <Share size={icon} />}
    </button>
  );

  if (detail) {
    return (
      <article className="border-b border-white/10 px-4 pt-3">
        {film.canDelete && (
          <div className="flex justify-end">
            <MoreMenu onDelete={remove} label={`Hapus ${noun}`} onEdit={() => setEditing(true)} editLabel={`Edit ${noun}`} />
          </div>
        )}

        {film.title && <h2 className={`${titleClass} mt-3 ${gallery ? 'text-2xl' : 'text-[44px]'}`}>{film.title}</h2>}
        {film.description && <p className="mt-2 whitespace-pre-wrap break-words text-[17px] leading-snug">{film.description}</p>}
        <FilmCast cast={film.cast} />
        {poster}
        <p className="mt-3 text-[15px] text-white/50" suppressHydrationWarning>{fullDate(film.createdAt)}</p>

        <div className="mt-3 flex gap-5 border-t border-white/10 py-3 text-[15px] text-white/50">
          <span><b className="text-white">{film.commentCount}</b> Komentar</span>
          <span><b className="text-white">{favCount}</b> Favorit</span>
        </div>

        <div className="flex justify-around border-t border-white/10 py-1">
          <a href="#komentar" aria-label="Komentar" className={btn}><MessageCircle size={icon} /></a>
          {favBtn}
          {downloadBtn}
          {shareBtn}
        </div>
        {editDialog}
      </article>
    );
  }

  return (
    <article className="border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.02]">
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-[15px]">
          <Link href={url} className="shrink-0 text-white/50 hover:underline" suppressHydrationWarning>{timeAgo(film.createdAt)}</Link>
          {film.canDelete && <MoreMenu onDelete={remove} label={`Hapus ${noun}`} onEdit={() => setEditing(true)} editLabel={`Edit ${noun}`} />}
        </div>

        <Link href={url} className="block">
          {film.title && <h3 className={`${titleClass} mt-0.5 ${gallery ? 'text-lg' : 'text-[30px]'}`}>{film.title}</h3>}
          {film.description && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{film.description}</p>}
        </Link>
        <FilmCast cast={film.cast} />
        {poster}

        <div className="-ml-2 mt-1 flex max-w-sm justify-between">
          <Link href={`${url}#komentar`} aria-label="Komentar" className={btn}>
            <MessageCircle size={icon} /> <span className="text-[13px]">{film.commentCount || ''}</span>
          </Link>
          {favBtn}
          {downloadBtn}
          {shareBtn}
        </div>
      </div>
      {editDialog}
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
              <Heart size={15} className="fill-rose-500 text-rose-500" /> {label}
            </p>
          )}
          <FilmPost film={f} />
        </div>
      ))}
    </>
  );
}