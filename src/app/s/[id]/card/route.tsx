import { ImageResponse } from 'next/og';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Gambar preview cadangan 1200x630: teks postingan, atau video lama yang belum punya cuplikan. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  let name = 'KelasKu';
  let text = '';
  let video = false;
  let random = false;
  try {
    await sql`alter table posts
      add column if not exists space text not null default 'feed',
      add column if not exists expires_at bigint`;
    const [p] = await sql<{ text: string; mediaType: string | null; space: string; name: string | null }[]>`
      select p.text, p.media_type, p.space, u.name from posts p left join users u on u.id = p.author_id
      where p.id = ${params.id} and (p.expires_at is null or p.expires_at > ${Date.now()})`;
    if (p) {
      random = p.space === 'random';
      name = random ? 'RANDOM PICTURE' : p.name ?? 'KelasKu';
      text = random ? '' : (p.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
      video = p.mediaType === 'video';
    }
  } catch { /* tetap tampilkan kartu polos */ }

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#1c1c20,#000)', color: '#fff' }}>
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, opacity: 0.6 }}>KelasKu</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
          {video && (
            <div style={{ width: 150, height: 150, borderRadius: 75, background: 'rgba(255,255,255,.16)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="64" height="72" viewBox="0 0 64 72" style={{ marginLeft: 10 }}><polygon points="0,0 64,36 0,72" fill="#fff" /></svg>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', fontSize: 64, fontWeight: 800 }}>{name}</div>
            {text && <div style={{ display: 'flex', marginTop: 20, fontSize: 38, lineHeight: 1.3, opacity: 0.85 }}>{text}</div>}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 28, opacity: 0.5 }}>{video ? 'Video' : random ? 'Foto rahasia' : 'Postingan'}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
