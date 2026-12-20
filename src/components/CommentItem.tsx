'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Heart, MessageCircle, Share } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { handleOf, timeAgo } from '@/lib/format';
import type { CommentView } from '@/lib/queries';
import { Avatar } from './Avatar';
import { MoreMenu } from './MoreMenu';
import { openReply } from './ReplyDialog';
import { RepostButton } from './RepostButton';
import { RichText } from './RichText';
import { StickerImage } from './Stickers';
import { UserName } from './UserName';

interface Props {
  c: CommentView;
  /** Garis utas dari/ke balasan lain. */
  lineTop?: boolean;
  lineBottom?: boolean;
  /** Tampil sendiri (mis. di tab Posting ulang): ada garis bawah dan teks menuju postingan. */
  standalone?: boolean;
}

export function CommentItem({ c, lineTop = false, lineBottom = false, standalone = false }: Props) {
  const router = useRouter();
  const [liked, setLiked] = useState(c.liked);
  const [count, setCount] = useState(c.likeCount);
  const [copied, setCopied] = useState(false);
  const handle = handleOf(c.author);
  const href = c.author.id === 'guest' || c.author.id === 'gone' ? null : `/u/${c.author.id}`;

  async function toggleLike() {
    const next = !liked;
    setLiked(next);
    setCount((n) => n + (next ? 1 : -1));
    const res = await fetch(`/api/comments/${c.id}/like`, { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setLiked(d.liked);
      setCount(d.count);
    } else {
      setLiked(!next);
      setCount((n) => n + (next ? -1 : 1));
    }
  }

  async function remove() {
    if (!(await confirmBox('Hapus balasan ini? Balasan di bawahnya ikut terhapus.'))) return;
    const res = await fetch(`/api/comments/${c.id}`, { method: 'DELETE' });
    if (res.ok) router.refresh();
  }

  async function share() {
    const url = `${location.origin}/post/${c.postId}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch { /* dibatalkan */ }
  }

  const avatar = <Avatar user={c.author} size={42} />;
  const btn = 'flex items-center gap-1.5 rounded-full p-2 text-white/50 transition hover:bg-white/10 hover:text-white';
  const body = c.sticker ? <StickerImage file={c.sticker} /> : <RichText text={c.text} />;

  return (
    <article id={`c-${c.id}`} className={`flex scroll-mt-16 gap-3 px-4 transition-colors hover:bg-white/[0.02] target:bg-white/[0.08] ${standalone ? 'border-b border-white/10' : ''}`}>
      <div className="flex flex-col items-center">
        {lineTop ? <span className="h-3 w-0.5 rounded bg-white/20" /> : <span className="h-3" />}
        {href ? <Link href={href} aria-label={`Profil ${c.author.name}`}>{avatar}</Link> : avatar}
        {lineBottom && <span className="mt-1 w-0.5 flex-1 rounded bg-white/20" />}
      </div>

      <div className="min-w-0 flex-1 py-3">
        <div className="flex items-center gap-1 text-[15px]">
          {href
            ? <Link href={href} className="min-w-0 max-w-[55%] font-bold hover:underline"><UserName user={c.author} /></Link>
            : <UserName user={c.author} className="max-w-[55%] font-bold" />}
          <span className="min-w-0 truncate text-white/50">{handle}</span>
          <span className="text-white/50">·</span>
          <span className="shrink-0 text-white/50" suppressHydrationWarning>{timeAgo(c.createdAt)}</span>
          {c.canDelete && <MoreMenu onDelete={remove} label="Hapus balasan" />}
        </div>

        <p className="text-[15px] text-white/50">Membalas <span className="text-white">{handleOf(c.replyToName)}</span></p>
        {standalone && !c.sticker
          ? <Link href={`/post/${c.postId}`} className="mt-0.5 block whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{body}</Link>
          : <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-[1.45]">{body}</p>}

        <div className="-ml-2 mt-1 flex max-w-sm justify-between">
          <button
            onClick={() => openReply({ postId: c.postId, parentId: c.id, author: c.author, text: c.sticker ? 'Stiker' : c.text })}
            aria-label={`Balas ${c.author.name}`}
            className={btn}
          >
            <MessageCircle size={18} /> <span className="text-[13px]">{c.replyCount || ''}</span>
          </button>
          {c.canRepost
            ? <RepostButton kind="comment" id={c.id} count={c.repostCount} reposted={c.reposted} />
            : <span className={`${btn} pointer-events-none`}><span className="w-[18px]" /></span>}
          <button onClick={toggleLike} aria-pressed={liked} aria-label={liked ? 'Batal suka' : 'Suka'} className={`${btn} active:scale-90 ${liked ? '!text-white' : ''}`}>
            <Heart size={18} fill={liked ? 'currentColor' : 'none'} /> <span className="text-[13px]">{count || ''}</span>
          </button>
          <button onClick={share} aria-label="Bagikan" className={btn}>
            {copied ? <Check size={18} /> : <Share size={18} />}
          </button>
        </div>
      </div>
    </article>
  );
}
