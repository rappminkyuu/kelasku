import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { cache } from 'react';
import { sql } from '@/lib/db';
import { ensureMusic } from '@/lib/music';
import { ensureExtras } from '@/lib/extras';
import { r2Url } from '@/lib/media';
import { GoNow } from './GoNow';

export const dynamic = 'force-dynamic';

interface Shared { id: string; space: string; text: string; mediaType: string | null; mediaFile: string | null; mediaW: number | null; mediaH: number | null; name: string | null; hasMusic?: boolean }

const load = cache(async (id: string): Promise<Shared | null> => {
  try {
    await ensureExtras();
    await ensureMusic();
    const [p] = await sql<Shared[]>`
      select p.id, p.space, p.text, p.media_type, p.media_file, p.media_w, p.media_h, u.name, (p.music is not null) as has_music
      from posts p left join users u on u.id = p.author_id
      where p.id = ${id} and not p.hidden and not p.private and (p.expires_at is null or p.expires_at > ${Date.now()})`;
    if (p) return p;
    // Bukan postingan: coba Film / Galeri (fotonya = poster).
    const [f] = await sql<{ id: string; kind: string; title: string; description: string; posterFile: string; posterW: number | null; posterH: number | null; name: string | null }[]>`
      select f.id, f.kind, f.title, f.description, f.poster_file, f.poster_w, f.poster_h, u.name
      from films f left join users u on u.id = f.author_id where f.id = ${id}`;
    if (!f) return null;
    return {
      id: f.id, space: f.kind === 'galeri' ? 'galeri' : 'film', text: [f.title, f.description].filter(Boolean).join(' — '),
      mediaType: 'image', mediaFile: f.posterFile, mediaW: f.posterW, mediaH: f.posterH, name: f.name,
    };
  } catch { return null; }
});

function origin() {
  const h = headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  return `${h.get('x-forwarded-proto') ?? 'https'}://${host}`;
}

/** Video: pakai gambar cuplikan yang diunggah saat posting (kalau ada); kalau tidak, kartu buatan server. */
async function thumbFor(videoFile: string): Promise<string | null> {
  const key = videoFile.replace(/\.\w+$/, '-thumb.jpg');
  try {
    const r = await fetch(r2Url(key), { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(2500) });
    return r.ok ? r2Url(key) : null;
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const base = origin();
  const p = await load(params.id);
  if (!p) return { title: 'KelasKu', description: 'Timeline kelas: kabar, foto, dan video teman sekelas.', robots: { index: false } };

  const random = p.space === 'random';
  const isVideo = p.mediaType === 'video' && !!p.mediaFile;
  const isImage = p.mediaType === 'image' && !!p.mediaFile;
  const title = random ? 'RANDOM PICTURE · KelasKu' : p.space === 'film' ? 'Film · KelasKu' : p.space === 'galeri' ? 'Galeri · KelasKu' : `${p.name ?? 'Seseorang'} di KelasKu`;
  const text = random ? '' : (p.text ?? '').replace(/\s+/g, ' ').trim();
  const description = random
    ? 'Foto kiriman rahasia di KelasKu'
    : text.slice(0, 160) || (isVideo ? 'Video di KelasKu' : isImage ? 'Foto di KelasKu' : 'Postingan di KelasKu');

  let image = `${base}/s/${p.id}/card`;
  let size: { width: number; height: number } | undefined;
  if (isImage) {
    // Foto asli bisa berukuran beberapa MB; WhatsApp menolak gambar preview yang terlalu besar, jadi kecilkan dulu.
    image = `${base}/_next/image?url=${encodeURIComponent(r2Url(p.mediaFile!))}&w=1200&q=75`;
    if (p.mediaW && p.mediaH) { const k = Math.min(1, 1200 / p.mediaW); size = { width: Math.round(p.mediaW * k), height: Math.round(p.mediaH * k) }; }
  } else if (isVideo) {
    const t = await thumbFor(p.mediaFile!);
    if (t) { image = t; if (p.mediaW && p.mediaH) { const k = Math.min(1, 1280 / Math.max(p.mediaW, p.mediaH)); size = { width: Math.round(p.mediaW * k), height: Math.round(p.mediaH * k) }; } }
  } else size = { width: 1200, height: 630 };

  const videoType = p.mediaFile?.endsWith('.webm') ? 'video/webm' : p.mediaFile?.endsWith('.mov') ? 'video/quicktime' : 'video/mp4';
  return {
    metadataBase: new URL(base),
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title, description, siteName: 'KelasKu', locale: 'id_ID',
      type: isVideo ? 'video.other' : 'website',
      images: [{ url: image, ...size }],
      ...(isVideo ? { videos: [{ url: r2Url(p.mediaFile!), type: videoType, ...(p.mediaW && p.mediaH ? { width: p.mediaW, height: p.mediaH } : {}) }] } : {}),
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function SharePage({ params }: { params: { id: string } }) {
  const p = await load(params.id);
  const href = p?.space === 'film' ? `/film/${params.id}` : p?.space === 'galeri' ? `/galeri/${params.id}` : p?.mediaType === 'video' || (p?.mediaType === 'image' && p.hasMusic) ? `/reels?v=${params.id}` : `/post/${params.id}`;
  return (
    <main className="grid min-h-[60vh] place-items-center px-6 text-center">
      <GoNow href={href} />
      <a href={href} className="btn btn-primary">Buka di KelasKu</a>
    </main>
  );
}