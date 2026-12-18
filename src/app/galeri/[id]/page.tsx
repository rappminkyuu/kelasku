import { notFound } from 'next/navigation';
import { FilmPost } from '@/components/FilmCard';
import { FilmComments } from '@/components/FilmComments';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getFilm } from '@/lib/films';

export const dynamic = 'force-dynamic';

export default async function PhotoDetailPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/galeri/${params.id}`);
  const data = await getFilm(me, params.id);
  if (!data || data.film.kind !== 'galeri') notFound();
  return (
    <>
      <Header title="Foto" back />
      <FilmPost film={data.film} detail />
      <FilmComments filmId={data.film.id} me={me} comments={data.comments} />
    </>
  );
}
