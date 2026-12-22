'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Eye, EyeOff, Flag, Ghost, Heart, Laugh, Lock, MessageCircle, Share, Timer, Unlock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fullDate, handleOf, timeAgo, timeLeft } from '@/lib/format';
import type { PostView } from '@/lib/queries';
import { Avatar } from './Avatar';
import { MediaView } from './MediaView';
import { MusicPlayer } from './MusicPlayer';
import { mediaUrl } from '@/lib/media';
import { MoreMenu, type MenuExtra } from './MoreMenu';
import { PollCard } from './PollCard';
import { ReactionBar } from './ReactionBar';
import { openReply } from './ReplyDialog';
import { RepostButton } from './RepostButton';
import { RichText } from './RichText';
import { ViewTrack } from './ViewTrack';
import { UserName } from './UserName';

export function PostCard({ post, detail = false }: { post: PostView; detail?: boolean }) {
  const router = useRouter();
  const [liked, setLiked] = useState(post.liked);
  const [count, setCount] = useState(post.likeCount);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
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
      if (detail) router.replace(post.space === 'random' ? '/random-picture' : post.space === 'info' ? '/pengumuman' : '/');
      router.refresh();
    }
  }

  async function report() {
    if (!(await confirmBox('Laporkan foto ini? Foto akan disembunyikan otomatis kalau dilaporkan beberapa orang.'))) return;
    const res = await fetch(`/api/posts/${post.id}/report`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setNotice(data.hidden ? 'Terima kasih. Foto disembunyikan sampai admin memeriksanya.' : 'Terima kasih, laporanmu sudah dikirim.');
      router.refresh();
    } else setNotice(data.error || 'Gagal melapor');
  }

  async function toggleHide() {
    const res = await fetch(`/api/posts/${post.id}/hide`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hidden: !post.hidden }) });
    if (res.ok) router.refresh();
  }

  async function togglePrivate() {
    const res = await fetch(`/api/posts/${post.id}/private`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ private: !post.isPrivate }) });
    if (res.ok) router.refresh();
  }

  async function toggleFunny() {
    const res = await fetch(`/api/posts/${post.id}/funny`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ funny: !post.funny }) });
    if (res.ok) router.refresh();
  }

  async function toggleAib() {
    const res = await fetch(`/api/posts/${post.id}/aib`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aib: !post.aib }) });
    if (res.ok) router.refresh();
  }

  const extra: MenuExtra[] = [];
  if (isRandomPicture && post.canDelete) extra.push({ label: post.funny ? 'Lepas dari POTO FUNNY' : 'Tandai POTO FUNNY', icon: <Laugh size={17} />, onClick: toggleFunny });
  if (isRandomPicture && post.canDelete) extra.push({ label: post.aib ? 'Lepas dari POTO AIB' : 'Tandai POTO AIB', icon: <Ghost size={17} />, onClick: toggleAib });
  if (post.canPrivate) extra.push({ label: post.isPrivate ? 'Jadikan publik' : 'Jadikan privat', icon: post.isPrivate ? <Unlock size={17} /> : <Lock size={17} />, onClick: togglePrivate });
  if (isRandomPicture && post.canModerate) extra.push({ label: post.hidden ? 'Tampilkan lagi' : 'Sembunyikan', icon: post.hidden ? <Eye size={17} /> : <EyeOff size={17} />, onClick: toggleHide });
  if (isRandomPicture && post.canReport) extra.push({ label: 'Laporkan foto', icon: <Flag size={17} />, onClick: report });
  const showMenu = post.canDelete || extra.length > 0;
  const menu = showMenu && <MoreMenu onDelete={post.canDelete ? remove : undefined} label="Hapus postingan" extra={extra} />;

  const notes = (post.isPrivate || (isRandomPicture && (post.funny || post.aib || post.expiresAt || post.hidden || post.reportCount > 0 || notice))) && (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {notice && <span className="text-white/70">{notice}</span>}
      {isRandomPicture && post.funny && <span className="flex items-center gap-1 font-bold text-amber-300"><Laugh size={13} /> POTO FUNNY</span>}
      {isRandomPicture && post.aib && <span className="flex items-center gap-1 font-bold text-fuchsia-300"><Ghost size={13} /> POTO AIB</span>}
      {post.expiresAt && <span className="flex items-center gap-1 text-white/50" suppressHydrationWarning><Timer size={13} /> Hilang {timeLeft(post.expiresAt)}</span>}
      {post.isPrivate && <span className="flex items-center gap-1 text-white/60"><Lock size={13} /> Privat: hanya kamu yang melihat ini. Like tetap dihitung di profilmu.</span>}
      {post.hidden && <span className="flex items-center gap-1 text-amber-400"><EyeOff size={13} /> Disembunyikan (hanya admin yang melihat ini)</span>}
      {post.reportCount > 0 && <span className="flex items-center gap-1 text-amber-400"><Flag size={13} /> {post.reportCount} laporan</span>}
    </div>
  );
  const reactions = isRandomPicture && <ReactionBar postId={post.id} reactions={post.reactions} mine={post.myReaction} canReact={post.canRepost} />;

  async function share() {
    const url = `${location.origin}/post/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
      void fetch(`/api/posts/${post.id}/share`, { method: 'POST' }).catch(() => {});
    } catch { /* dibatalkan */ }
  }

  const avatar = isRandomPicture
    ? <img src="/random-picture-avatar.webp" alt="Secret" style={{ width: detail ? 48 : 42, height: detail ? 48 : 42 }} className="shrink-0 rounded-full object-cover" />
    : <Avatar user={post.author} size={detail ? 48 : 42} />;
  const plain = post.media && <ViewTrack postId={post.id}><MediaView media={post.media} className="mt-3 rounded-2xl border border-white/10" lightbox={post.media.type !== 'image' ? undefined : post.space === 'random'
        ? { title: 'RANDOM PICTURE', shareUrl: `/post/${post.id}`, canDelete: post.canDelete, onDelete: remove, canSticker: post.canRepost }
        : { title: post.author.name, shareUrl: `/post/${post.id}`, canSticker: post.canRepost }}
      openHref={!detail && post.media.type === 'image' ? `/post/${post.id}` : undefined}
      reelHref={post.media.type === 'video' ? `/reels?v=${post.id}` : undefined} /></ViewTrack>;
  const media = post.music && post.media
    ? <ViewTrack postId={post.id}><MusicPlayer music={post.music} videoSrc={post.media.type === 'video' ? mediaUrl(post.media.file) : undefined}><MediaView media={post.media} openHref={post.media.type === 'image' ? `/reels?v=${post.id}` : undefined} /></MusicPlayer></ViewTrack>
    : plain;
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
          {menu}
        </div>

        {post.text && <p className="mt-3 whitespace-pre-wrap break-words text-xl leading-snug"><RichText text={post.text} /></p>}
        {media}
        {notes}
        {reactions}
        {poll}
        <p className="mt-3 text-[15px] text-white/50">{fullDate(post.createdAt)}</p>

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
          {menu}
        </div>

        {post.text && (
          <Link href={`/post/${post.id}`} className="block whitespace-pre-wrap break-words text-[15px] leading-[1.45]">
            <RichText text={post.text} />
          </Link>
        )}
        {media}
        {notes}
        {reactions}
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
