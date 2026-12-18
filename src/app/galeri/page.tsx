import { Images, Plus } from 'lucide-react';
import Link from 'next/link';
import { GalleryGrid } from '@/components/GalleryGrid';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listFilms } from '@/lib/films';

export const dynamic = 'force-dynamic';

export default async function GaleriPage() {
  const me = await requireMe('/galeri');
  const films = await listFilms(me, 'galeri');
  const canAdd = me.role !== 'guest';

  return (
    <>
      <Header
        title="Galeri RPL 1"
        right={canAdd && (
          <Link href="/galeri/new" className="btn btn-primary !px-4 !py-2"><Plus size={16} strokeWidth={3} /> Tambah</Link>
        )}
      />
      {films.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
          <Images size={34} className="mb-3" />
          <p className="font-semibold text-white/70">Belum ada foto.</p>
          <p className="mt-1 text-sm">{canAdd ? 'Jadi yang pertama membagikan foto kelas.' : 'Siswa bisa membagikan foto kelas di sini.'}</p>
        </div>
      ) : (
        <GalleryGrid films={films} />
      )}
    </>
  );
}