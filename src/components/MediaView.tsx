/* eslint-disable @next/next/no-img-element */
import { mediaUrl } from '@/lib/media';
import type { Media } from '@/lib/types';

/** Menampilkan foto/video dengan rasio dan resolusi asli (tidak dipotong). */
export function MediaView({
  media, src, maxH = '75vh', className = '',
}: { media: Media; src?: string; maxH?: string; className?: string }) {
  const url = src ?? mediaUrl(media.file);
  const ratio = media.w && media.h ? { aspectRatio: `${media.w} / ${media.h}` } : undefined;
  return (
    <div style={{ maxHeight: maxH, ...ratio }} className={`w-full overflow-hidden bg-black ${className}`}>
      {media.type === 'image' ? (
        <a href={url} target="_blank" rel="noreferrer" className="block h-full w-full" aria-label="Buka ukuran asli">
          <img src={url} alt="" loading="lazy" style={{ maxHeight: maxH }} className="h-full w-full object-contain" />
        </a>
      ) : (
        <video src={url} controls playsInline preload="metadata" style={{ maxHeight: maxH }} className="h-full w-full object-contain" />
      )}
    </div>
  );
}
