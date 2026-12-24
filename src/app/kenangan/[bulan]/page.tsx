import { notFound } from 'next/navigation';
import { MemoryPlayer } from '@/components/MemoryPlayer';
import { requireMe } from '@/lib/auth';
import { listAlbums } from '@/lib/autoMemories';

export const dynamic = 'force-dynamic';

export default async function AlbumPage({ params }: { params: { bulan: string } }) {
  await requireMe(`/kenangan/${params.bulan}`);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(params.bulan)) notFound();
  const [album] = await listAlbums(params.bulan);
  if (!album) notFound();
  return <MemoryPlayer album={album} />;
}
