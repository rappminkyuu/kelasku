'use client';
import { Clock, Images } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { confirmBox } from '@/lib/dialog';
import { timeAgo, timeLeft } from '@/lib/format';
import type { PostView } from '@/lib/queries';
import { ImageLightbox } from './ImageLightbox';
import { MoreMenu } from './MoreMenu';

export function RandomAlbumCard({ posts }: { posts: PostView[] }) {
  const router = useRouter();
  const first = posts[0];
  if (!first) return null;

  const canDeleteAll = posts.every((p) => p.canDelete);
  const cols = posts.length <= 4 ? 'grid-cols-2' : 'grid-cols-3';

  async function removeOne(id: string) {
    if (!(await confirmBox('Hapus foto ini?'))) return;
    const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  async function removeAlbum() {
    if (!(await confirmBox(`Hapus album berisi ${posts.length} foto ini?`))) return;
    await Promise.all(posts.map((p) => fetch(`/api/posts/${p.id}`, { method: 'DELETE' })));
    router.refresh();
  }

  return (
    <article className="flex gap-3 border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.02]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/random-picture-avatar.webp" alt="Secret" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-full object-cover" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[15px]">
          <span className="max-w-[55%] truncate font-bold">Secret</span>
          <span className="min-w-0 truncate text-white/50">@secret</span>
          <span className="text-white/50">·</span>
          <Link href={`/post/${first.id}`} className="shrink-0 text-white/50 hover:underline" suppressHydrationWarning>
            {timeAgo(first.createdAt)}
          </Link>
          {canDeleteAll && <MoreMenu onDelete={removeAlbum} label="Hapus album" />}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/55">
          <span className="inline-flex items-center gap-1">
            <Images size={13} /> Album · {posts.length} foto
          </span>
          {first.expiresAt && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/75" suppressHydrationWarning>
              <Clock size={11} /> Hilang {timeLeft(first.expiresAt)}
            </span>
          )}
        </div>

        <div className={`mt-2.5 grid ${cols} gap-1.5`}>
          {posts.map((p) => p.media && (
            <div key={p.id} className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-black">
              <ImageLightbox
                file={p.media.file}
                title="RANDOM PICTURE"
                shareUrl={`/post/${p.id}`}
                canDelete={p.canDelete}
                onDelete={() => removeOne(p.id)}
              />
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
