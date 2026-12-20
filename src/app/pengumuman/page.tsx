import { Megaphone } from 'lucide-react';
import { Composer } from '@/components/Composer';
import { Header } from '@/components/Header';
import { PostCard } from '@/components/PostCard';
import { requireMe } from '@/lib/auth';
import { listAnnouncements } from '@/lib/queries';

export const dynamic = 'force-dynamic';

// Pengumuman kelas. Hanya admin yang bisa menambah (teks, foto, polling); semua orang bisa membaca, menyukai, dan memilih di polling.
export default async function PengumumanPage() {
  const me = await requireMe('/pengumuman');
  const items = await listAnnouncements(me);
  return (
    <>
      <Header title="Pengumuman" back />
      {me.role === 'admin' && <Composer me={me} inline announce />}
      {items.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-20 text-center text-white/50">
          <Megaphone size={28} className="mb-3" />
          <p>Belum ada pengumuman dari admin.</p>
        </div>
      ) : (
        items.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </>
  );
}
