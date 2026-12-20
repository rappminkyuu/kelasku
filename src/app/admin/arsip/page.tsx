import { redirect } from 'next/navigation';
import { ArsipGrid, type ArsipItem } from '@/components/ArsipGrid';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { rowUser, userCols } from '@/lib/queries';

export const dynamic = 'force-dynamic';

// Arsip admin: foto RANDOM PICTURE yang masa tayangnya (24 jam) sudah habis. Tidak lagi tampil untuk siswa, tapi file-nya tetap disimpan.
export default async function ArsipPage() {
  const me = await requireMe('/admin/arsip');
  if (me.role !== 'admin') redirect('/');
  await ensureExtras();
  const rows = await sql`
    select p.id, p.media_file, p.media_w, p.media_h, p.created_at, p.expires_at, ${userCols()}
    from posts p left join users u on u.id = p.author_id
    where p.space = 'random' and p.media_file is not null and p.expires_at is not null and p.expires_at <= ${Date.now()}
    order by p.expires_at desc limit 300`;
  const items: ArsipItem[] = rows.map((r) => ({
    id: r.id, file: r.mediaFile, w: r.mediaW ?? null, h: r.mediaH ?? null, createdAt: r.createdAt, expiredAt: r.expiresAt, author: rowUser(r).name,
  }));
  return (
    <>
      <Header title="Arsip RANDOM PICTURE" back />
      <p className="border-b border-white/10 px-4 py-3 text-xs text-white/45">Foto yang sudah lewat 24 jam. Hanya admin yang bisa melihat ini, lengkap dengan nama pengunggahnya.</p>
      <ArsipGrid items={items} />
    </>
  );
}
