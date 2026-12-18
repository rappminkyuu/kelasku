import { Clapperboard, Plus } from 'lucide-react';
import Link from 'next/link';
import { FilmList } from '@/components/FilmCard';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { listFilms } from '@/lib/films';

export const dynamic = 'force-dynamic';

export default async function FilmPage() {
  const me = await requireMe('/film');
  const films = await listFilms(me);
  const canAdd = me.role !== 'guest';

  return (
    <>
      <Header
        title="Film RPL 1"
        right={canAdd && (
          <Link href="/film/new" className="btn btn-primary !px-4 !py-2"><Plus size={16} strokeWidth={3} /> Tambah</Link>
        )}
      />
      {films.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
          <Clapperboard size={34} className="mb-3" />
          <p className="font-semibold text-white/70">Belum ada poster film.</p>
          <p className="mt-1 text-sm">{canAdd ? 'Jadi yang pertama menambahkan poster film RPL 1.' : 'Siswa bisa menambahkan poster film RPL 1 di sini.'}</p>
        </div>
      ) : (
        <FilmList films={films} />
      )}
    </>
  );
}
