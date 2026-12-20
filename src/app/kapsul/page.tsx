import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { KapsulCard, type KapsulItem } from '@/components/KapsulCard';
import { KapsulForm } from '@/components/KapsulForm';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { rowUser, userCols } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function KapsulPage() {
  const me = await requireMe('/kapsul');
  if (me.role === 'guest') redirect('/');
  await ensureExtras();
  const now = Date.now();
  // Isi kapsul yang belum waktunya tidak pernah dikirim ke klien.
  const rows = await sql`
    select k.id, k.author_id, k.open_at, k.created_at, (k.open_at <= ${now}) as open,
      case when k.open_at <= ${now} then k.text end as text,
      case when k.open_at <= ${now} then k.media_file end as media_file,
      case when k.open_at <= ${now} then k.media_w end as media_w,
      case when k.open_at <= ${now} then k.media_h end as media_h,
      ${userCols()}
    from kapsul k left join users u on u.id = k.author_id
    order by (k.open_at <= ${now}) desc, case when k.open_at <= ${now} then -k.open_at else k.open_at end limit 200`;
  const items: KapsulItem[] = rows.map((r) => ({
    id: r.id, authorId: r.authorId, text: r.text ?? null, mediaFile: r.mediaFile ?? null, mediaW: r.mediaW ?? null, mediaH: r.mediaH ?? null,
    openAt: r.openAt, createdAt: r.createdAt, open: r.open, author: rowUser(r),
  }));
  return (
    <>
      <Header title="Kapsul Waktu" back />
      <KapsulForm />
      {items.length
        ? items.map((k) => <KapsulCard key={k.id} k={k} canDelete={me.role === 'admin' || k.authorId === me.id} />)
        : <p className="px-6 py-16 text-center text-sm text-white/45">Belum ada kapsul. Buat yang pertama untuk dibuka di masa depan.</p>}
    </>
  );
}
