import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { NewFilmForm } from '@/components/NewFilmForm';
import { requireMe } from '@/lib/auth';

export default async function NewFilmPage() {
  const me = await requireMe('/film/new');
  if (me.role === 'guest') redirect('/film');
  return (
    <>
      <Header title="Tambah film" back />
      <NewFilmForm />
    </>
  );
}
