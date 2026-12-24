import { History } from 'lucide-react';
import { Header } from '@/components/Header';
import { MemoryAlbums } from '@/components/MemoryAlbums';
import { PostCard } from '@/components/PostCard';
import { requireMe } from '@/lib/auth';
import { listAlbums } from '@/lib/autoMemories';
import { today } from '@/lib/memories';
import { listMemoryPosts, type PostView } from '@/lib/queries';

export const dynamic = 'force-dynamic';

const WIB = 7 * 3600_000;

// Kenangan Hari Ini (On This Day): postingan, foto, dan video yang diunggah pada tanggal yang sama di tahun-tahun lalu.
export default async function KenanganPage() {
  const me = await requireMe('/kenangan');
  const t = today();
  const [posts, albums] = await Promise.all([listMemoryPosts(me, { mmdd: t.mmdd, before: t.before }), listAlbums()]);

  const byYear = new Map<number, PostView[]>();
  for (const p of posts) {
    const y = new Date(p.createdAt + WIB).getUTCFullYear();
    byYear.set(y, [...(byYear.get(y) ?? []), p]);
  }
  const years = [...byYear.keys()].sort((a, b) => b - a);
  const photos = posts.filter((p) => p.media?.type === 'image').length;
  const videos = posts.filter((p) => p.media?.type === 'video').length;
  const texts = posts.length - photos - videos;

  return (
    <>
      <Header title="Kenangan Hari Ini" back />
      <MemoryAlbums albums={albums} />
      <div className="border-b border-white/10 px-4 py-5">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-white/50">{t.label}</p>
        <h2 className="mt-1 text-2xl font-extrabold">Di hari yang sama, dulu…</h2>
        {posts.length > 0 && (
          <p className="mt-2 text-sm text-white/60">
            {posts.length} kenangan: {photos} foto, {videos} video, {texts} postingan teks
          </p>
        )}
      </div>

      {posts.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-20 text-center text-white/50">
          <History size={28} className="mb-3" />
          <p>Belum ada kenangan di tanggal {t.label}.</p>
          <p className="mt-1 text-sm">Postingan, foto, dan video yang diunggah di tanggal ini akan muncul di tahun-tahun berikutnya.</p>
        </div>
      ) : (
        years.map((y) => {
          const ago = t.year - y;
          return (
            <section key={y} aria-label={`${ago} tahun lalu`}>
              <h3 className="sticky top-14 z-20 border-b border-white/10 bg-black/70 px-4 py-2.5 text-sm font-extrabold backdrop-blur-xl">
                {ago} tahun lalu <span className="font-semibold text-white/45">· {y}</span>
              </h3>
              {byYear.get(y)!.map((p) => <PostCard key={p.id} post={p} />)}
            </section>
          );
        })
      )}
    </>
  );
}
