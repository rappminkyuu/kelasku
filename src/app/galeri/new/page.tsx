import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { NewFilmForm } from '@/components/NewFilmForm';
import { requireMe } from '@/lib/auth';

export default async function NewPhotoPage() {
  const me = await requireMe('/galeri/new');
  if (me.role === 'guest') redirect('/galeri');
  return (
    <>
      <Header title="Tambah foto" back />
      <NewFilmForm kind="galeri" />
    </>
  );
}
