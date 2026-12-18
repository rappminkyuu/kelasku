import { notFound, redirect } from 'next/navigation';
import { FilmPost } from '@/components/FilmCard';
import { FilmComments } from '@/components/FilmComments';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getFilm } from '@/lib/films';

export const dynamic = 'force-dynamic';

export default async function FilmDetailPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/film/${params.id}`);
  const data = await getFilm(me, params.id);
  if (!data) notFound();
  if (data.film.kind === 'galeri') redirect(`/galeri/${params.id}`);
  return (
    <>
      <Header title="Film" back />
      <FilmPost film={data.film} detail />
      <FilmComments filmId={data.film.id} me={me} comments={data.comments} />
    </>
  );
}
