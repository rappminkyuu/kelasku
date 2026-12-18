import { notFound } from 'next/navigation';
import { CommentForm } from '@/components/CommentForm';
import { CommentItem } from '@/components/CommentItem';
import { Header } from '@/components/Header';
import { PostCard } from '@/components/PostCard';
import { requireMe } from '@/lib/auth';
import { handleOf } from '@/lib/format';
import { getPost, type CommentView } from '@/lib/queries';

export default async function PostPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/post/${params.id}`);
  const data = await getPost(me, params.id);
  if (!data) notFound();

  // Balasan dikelompokkan jadi utas: tiap balasan langsung ke postingan jadi "akar",
  // semua balasan di bawahnya (termasuk balasan ke balasan) ikut di utas itu, urut waktu.
  const byId = new Map(data.comments.map((c) => [c.id, c]));
  const isRoot = (c: CommentView) => !c.parentId || !byId.has(c.parentId);
  const rootOf = (c: CommentView): string => {
    let cur = c;
    while (!isRoot(cur)) cur = byId.get(cur.parentId!)!;
    return cur.id;
  };
  const roots = data.comments.filter(isRoot);
  const kids = new Map<string, CommentView[]>();
  for (const c of data.comments) {
    if (isRoot(c)) continue;
    const key = rootOf(c);
    kids.set(key, [...(kids.get(key) ?? []), c]);
  }

  return (
    <>
      <Header title="Postingan" back />
      <PostCard post={data.post} detail />
      <CommentForm postId={data.post.id} me={me} replyTo={handleOf(data.post.author.name)} />
      {roots.length === 0 && (
        <p className="px-6 py-12 text-center text-white/50">Belum ada balasan. Jadilah yang pertama.</p>
      )}
      {roots.map((root) => {
        const rest = kids.get(root.id) ?? [];
        return (
          <div key={root.id} className="border-b border-white/10">
            <CommentItem c={root} lineBottom={rest.length > 0} />
            {rest.map((c, i) => (
              <CommentItem key={c.id} c={c} lineTop lineBottom={i < rest.length - 1} />
            ))}
          </div>
        );
      })}
    </>
  );
}
