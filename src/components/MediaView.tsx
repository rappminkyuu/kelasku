/* eslint-disable @next/next/no-img-element */
import { Play } from 'lucide-react';
import Link from 'next/link';
import { mediaUrl } from '@/lib/media';
import type { Media } from '@/lib/types';
import { ImageLightbox } from './ImageLightbox';

/** Menampilkan foto/video dengan rasio dan resolusi asli (tidak dipotong). `openHref` = foto jadi tautan ke halaman detail. */
export function MediaView({
  media, src, maxH = '75vh', className = '', lightbox, reelHref, openHref,
}: { media: Media; src?: string; maxH?: string; className?: string; openHref?: string; lightbox?: { title?: string; shareUrl: string; canDelete?: boolean; onDelete?: () => Promise<void> | void; canSticker?: boolean }; reelHref?: string }) {
  const url = src ?? mediaUrl(media.file);
  const ratio = media.w && media.h ? { aspectRatio: `${media.w} / ${media.h}` } : undefined;
  return (
    <div style={{ maxHeight: maxH, ...ratio }} className={`w-full overflow-hidden bg-black ${className}`}>
      {media.type === 'image' ? (
        // Di daftar: ketuk foto = buka halaman detail (komentar di bawahnya). Di halaman detail: ketuk lagi = pratinjau penuh.
        openHref ? <Link href={openHref} className="block h-full w-full" aria-label="Buka postingan">
          <img src={url} alt="" loading="lazy" style={{ maxHeight: maxH }} className="h-full w-full object-contain" />
        </Link> :
        lightbox ? <ImageLightbox file={media.file} title={lightbox.title} shareUrl={lightbox.shareUrl} canDelete={lightbox.canDelete} onDelete={lightbox.onDelete} canSticker={lightbox.canSticker} /> :
        <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full" aria-label="Buka ukuran asli">
          <img src={url} alt="" loading="lazy" style={{ maxHeight: maxH }} className="h-full w-full object-contain" />
        </a>
      ) : reelHref ? (
        // Video di beranda: ketuk untuk membukanya di Reels.
        <Link href={reelHref} className="relative block h-full w-full" aria-label="Buka video di Reels">
          <video src={`${url}#t=0.1`} muted playsInline preload="metadata" style={{ maxHeight: maxH }} className="pointer-events-none h-full w-full object-contain" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm"><Play size={26} fill="currentColor" className="ml-0.5" /></span>
          </span>
        </Link>
      ) : (
        <video src={url} controls playsInline preload="metadata" style={{ maxHeight: maxH }} className="h-full w-full object-contain" />
      )}
    </div>
  );
}
