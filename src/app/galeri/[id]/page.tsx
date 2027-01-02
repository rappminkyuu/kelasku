import { notFound } from 'next/navigation';
import { FilmPost } from '@/components/FilmCard';
import { FilmComments } from '@/components/FilmComments';
import { Header } from '@/components/Header';
import { PhotoTags } from '@/components/PhotoTags';
import { requireMe } from '@/lib/auth';
import { getFilm } from '@/lib/films';
import { galleryIndex, photoMeta } from '@/lib/galleryDb';
import { listUsers } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function PhotoDetailPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/galeri/${params.id}`);
  const data = await getFilm(me, params.id);
  if (!data || data.film.kind !== 'galeri') notFound();
  const [meta, index, users] = await Promise.all([photoMeta(data.film.id), galleryIndex(), listUsers()]);
  return (
    <>
      <Header title="Foto" back />
      <FilmPost film={data.film} detail />
      <PhotoTags
        filmId={data.film.id} album={meta.album} tags={meta.tags} albums={index.albums.map((a) => a.name)}
        users={users} meId={me.id} isAdmin={me.role === 'admin'} canEdit={me.role !== 'guest'}
      />
      <FilmComments filmId={data.film.id} me={me} comments={data.comments} />
    </>
  );
}
