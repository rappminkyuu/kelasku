import { Images, Plus } from 'lucide-react';
import Link from 'next/link';
import { GalleryGrid } from '@/components/GalleryGrid';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listFilms } from '@/lib/films';
import { galleryIndex } from '@/lib/galleryDb';

export const dynamic = 'force-dynamic';

export default async function GaleriPage({ searchParams }: { searchParams: { acara?: string; orang?: string } }) {
  const me = await requireMe('/galeri');
  const [all, index] = await Promise.all([listFilms(me, 'galeri'), galleryIndex()]);
  const { acara, orang } = searchParams;
  const only = acara ? index.inAlbum(acara) : orang ? index.withUser(orang) : null;
  const films = only ? all.filter((f) => only.has(f.id)) : all;
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-bold ${on ? 'border-white bg-white text-black' : 'border-white/20'}`;
  const canAdd = me.role === 'admin';

  return (
    <>
      <Header
        title="Galeri RPL 1"
        right={canAdd && (
          <Link href="/galeri/new" className="btn btn-primary !px-4 !py-2"><Plus size={16} strokeWidth={3} /> Tambah</Link>
        )}
      />
      {(index.albums.length > 0 || index.people.length > 0) && (
        <nav aria-label="Saringan galeri" className="space-y-2 border-b border-white/10 py-2.5">
          <div className="flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
            <Link href="/galeri" className={chip(!only)}>Semua</Link>
            {index.albums.map((a) => <Link key={a.name} href={`/galeri?acara=${encodeURIComponent(a.name)}`} className={chip(acara === a.name)}>{a.name} · {a.count}</Link>)}
          </div>
          {index.people.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
              {index.people.map((p) => <Link key={p.user.id} href={`/galeri?orang=${p.user.id}`} className={chip(orang === p.user.id)}>{p.user.name.split(' ')[0]} · {p.count}</Link>)}
            </div>
          )}
        </nav>
      )}
      {films.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
          <Images size={34} className="mb-3" />
          <p className="font-semibold text-white/70">Belum ada foto.</p>
          <p className="mt-1 text-sm">{canAdd ? 'Tambahkan foto kelas pertama.' : 'Admin akan membagikan foto kelas di sini.'}</p>
        </div>
      ) : (
        <GalleryGrid films={films} />
      )}
    </>
  );
}