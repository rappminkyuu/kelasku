import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { NewGalleryForm } from '@/components/NewGalleryForm';
import { requireMe } from '@/lib/auth';

export default async function NewPhotoPage() {
  const me = await requireMe('/galeri/new');
  if (me.role !== 'admin') redirect('/galeri');
  return (
    <>
      <Header title="Tambah foto" back />
      <NewGalleryForm />
    </>
  );
}