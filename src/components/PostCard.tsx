'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Clock, Heart, MessageCircle, Share } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fullDate, handleOf, timeAgo, timeLeft } from '@/lib/format';
import type { PostView } from '@/lib/queries';
import { Avatar } from './Avatar';
import { MediaView } from './MediaView';
import { MoreMenu } from './MoreMenu';
import { PollCard } from './PollCard';
import { openReply } from './ReplyDialog';
import { RepostButton } from './RepostButton';
import { RichText } from './RichText';
import { UserName } from './UserName';

export function PostCard({ post, detail = false }: { post: PostView; detail?: boolean }) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.liked);
  const [count, setCount] = useState(post.likeCount);
  const [copied, setCopied] = useState(false);
  const isRandomPicture = post.space === 'random';
  const handle = isRandomPicture ? '@secret' : handleOf(post.author);
  const href = isRandomPicture || post.author.id === 'gone' ? null : `/u/${post.author.id}`;
  const icon = detail ? 22 : 18;

  async function toggleLike() {
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    const res = await fetch(`/api/posts/${post.id}/like`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setLiked(data.liked);
      setCount(data.count);
    } else {
      setLiked(!next);
      setCount((c) => c + (next ? -1 : 1));
    }
  }

  async function remove() {
    if (!(await confirmBox('Hapus postingan ini?'))) return;
    const res = await fetch(`/api/posts/${post.id}`, { method: 'DELETE' });
    if (res.ok) {
      if (detail) router.replace(post.space === 'random' ? '/random-picture' : '/');
      router.refresh();
    }
  }

  async function share() {
    const url = `${location.origin}/post/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch { /* dibatalkan */ }
  }

  const avatar = isRandomPicture
    ? <img src="/random-picture-avatar.webp" alt="Secret" style={{ width: detail ? 48 : 42, height: detail ? 48 : 42 }} className="shrink-0 rounded-full object-cover" />
    : <Avatar user={post.author} size={detail ? 48 : 42} />;
  const media = post.media && <MediaView media={post.media} className="mt-3 rounded-2xl border border-white/10" lightbox={post.space === 'random' && post.media.type === 'image' ? { title: 'RANDOM PICTURE', shareUrl: `/post/${post.id}`, canDelete: post.canDelete, onDelete: remove } : undefined} />;
  const poll = post.poll && <PollCard postId={post.id} poll={post.poll} canVote={post.canRepost} />;

  const btn = 'group flex items-center gap-1.5 rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white';
  const likeBtn = (
    <button onClick={toggleLike} aria-pressed={liked} aria-label={liked ? 'Batal suka' : 'Suka'} className={`${btn} active:scale-90 ${liked ? '!text-white' : ''}`}>
      <Heart size={icon} fill={liked ? 'currentColor' : 'none'} />
      {!detail && <span className="text-[13px]">{count || ''}</span>}
    </button>
  );
  const shareBtn = (
    <button onClick={share} aria-label="Bagikan" className={btn}>
      {copied ? <Check size={icon} /> : <Share size={icon} />}
    </button>
  );

  if (detail) {
    return (
      <article className="border-b border-white/10 px-4 pt-3">
        <div className="flex items-center gap-3">
          {href ? <Link href={href}>{avatar}</Link> : avatar}
          <div className="min-w-0 flex-1 leading-tight">
            {isRandomPicture ? <span className="font-bold">Secret</span> : <UserName user={post.author} className="font-bold" badge={18} />}
            <p className="truncate text-[15px] text-white/50">{handle}</p>
          </div>
          {post.canDelete && <MoreMenu onDelete={remove} label="Hapus postingan" />}
        </div>

        {post.text && <p className="mt-3 whitespace-pre-wrap break-words text-xl leading-snug"><RichText text={post.text} /></p>}
        {media}
        {poll}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-white/50">
          <span>{fullDate(post.createdAt)}</span>
          {post.expiresAt && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/75" suppressHydrationWarning>
              <Clock size={12} /> Hilang {timeLeft(post.expiresAt)}
            </span>
          )}
        </div>

        <div className="mt-3 flex gap-5 border-t border-white/10 py-3 text-[15px] text-white/50">
          <span><b className="text-white">{post.commentCount}</b> Balasan</span>
          <span><b className="text-white">{post.repostCount}</b> Posting ulang</span>
          <span><b className="text-white">{count}</b> Suka</span>
        </div>

        <div className="flex justify-around border-t border-white/10 py-1">
          <button onClick={() => window.dispatchEvent(new CustomEvent('kelas:reply', { detail: '' }))} aria-label="Balas" className={btn}>
            <MessageCircle size={icon} />
          </button>
          {post.canRepost && <RepostButton kind="post" id={post.id} count={post.repostCount} reposted={post.reposted} size={icon} showCount={false} />}
          {likeBtn}
          {shareBtn}
        </div>
      </article>
    );
  }

  return (
    <article className="flex gap-3 border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.02]">
      {href ? <Link href={href} aria-label={isRandomPicture ? 'Secret' : `Profil ${post.author.name}`}>{avatar}</Link> : avatar}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[15px]">
          {href
            ? <Link href={href} className="min-w-0 max-w-[55%] font-bold hover:underline">{isRandomPicture ? 'Secret' : <UserName user={post.author} />}</Link>
            : (isRandomPicture ? <span className="max-w-[55%] truncate font-bold">Secret</span> : <UserName user={post.author} className="max-w-[55%] font-bold" />)}
          <span className="min-w-0 truncate text-white/50">{handle}</span>
          <span className="text-white/50">·</span>
          <Link href={`/post/${post.id}`} className="shrink-0 text-white/50 hover:underline" suppressHydrationWarning>{timeAgo(post.createdAt)}</Link>
          {post.canDelete && <MoreMenu onDelete={remove} label="Hapus postingan" />}
        </div>

        {post.expiresAt && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/75" suppressHydrationWarning>
            <Clock size={11} /> Hilang {timeLeft(post.expiresAt)}
          </p>
        )}
        {post.text && (
          <Link href={`/post/${post.id}`} className="block whitespace-pre-wrap break-words text-[15px] leading-[1.45]">
            <RichText text={post.text} />
          </Link>
        )}
        {media}
        {poll}

        <div className="-ml-2 mt-1 flex max-w-sm justify-between">
          <button onClick={() => openReply({ postId: post.id, parentId: null, author: post.author, text: post.text })} aria-label="Balas" className={btn}>
            <MessageCircle size={icon} /> <span className="text-[13px]">{post.commentCount || ''}</span>
          </button>
          {post.canRepost
            ? <RepostButton kind="post" id={post.id} count={post.repostCount} reposted={post.reposted} size={icon} />
            : <span className="w-[34px]" />}
          {likeBtn}
          {shareBtn}
        </div>
      </div>
    </article>
  );
}
