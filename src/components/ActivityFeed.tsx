'use client';
import { Bell, ChevronRight, Heart, MessageCircle, Repeat2, Send, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ActivityItem, ActivityKind } from '@/lib/activity';
import { timeAgo } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';
import { UserName } from './UserName';

function badgeOf(kind: ActivityKind) {
  switch (kind) {
    case 'like':
    case 'like_repost':
      return { Icon: Heart, cls: 'bg-[#ff3040] text-white', fill: true };
    case 'repost':
    case 'repost_same':
      return { Icon: Repeat2, cls: 'bg-[#22c55e] text-black', fill: false };
    case 'share':
      return { Icon: Send, cls: 'bg-sky-500 text-white', fill: false };
    case 'comment':
    case 'reply':
      return { Icon: MessageCircle, cls: 'bg-blue-500 text-white', fill: false };
    case 'follow':
      return { Icon: UserPlus, cls: 'bg-white text-black', fill: false };
  }
}

function labelOf(a: ActivityItem): string {
  const media = a.isVideo ? 'video' : 'postingan';
  switch (a.kind) {
    case 'like': return `menyukai ${media}mu`;
    case 'repost': return `memposting ulang ${media}mu`;
    case 'share': return `membagikan ${media}mu`;
    case 'comment': return `mengomentari ${media}mu`;
    case 'reply': return 'membalas komentarmu';
    case 'like_repost': return `menyukai ${media} yang kamu posting ulang`;
    case 'repost_same': return `memposting ulang ${media} yang sama`;
    case 'follow': return 'mulai mengikutimu';
  }
}

function targetOf(a: ActivityItem): string | null {
  if (a.kind === 'follow') return a.actor.id !== 'guest' && a.actor.id !== 'gone' ? `/u/${a.actor.id}` : null;
  if (!a.postId) return null;
  if (a.kind === 'comment' || a.kind === 'reply') {
    if (a.isVideo) return a.commentId ? `/reels?v=${a.postId}&c=${a.commentId}` : `/reels?v=${a.postId}`;
    return a.commentId ? `/post/${a.postId}#c-${a.commentId}` : `/post/${a.postId}`;
  }
  return a.isVideo ? `/reels?v=${a.postId}` : `/post/${a.postId}`;
}

export function ActivityFeed({
  initial,
  unread: initialUnread = 0,
  compact = false,
}: {
  initial: ActivityItem[];
  unread?: number;
  compact?: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [unread, setUnread] = useState(initialUnread);

  // Di halaman penuh (/chat/aktivitas), tandai semua aktivitas sudah dibaca saat dibuka.
  useEffect(() => {
    if (compact) return;
    void fetch('/api/activity', { method: 'POST' }).catch(() => {});
  }, [compact]);

  // Segarkan otomatis tiap 6 detik seperti daftar pesan.
  useEffect(() => {
    let stop = false;
    const limit = compact ? 5 : 100;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/activity?limit=${limit}`, { cache: 'no-store' }).catch(() => null);
      if (res?.ok && !stop) {
        const data = await res.json();
        setItems(data.items);
        if (compact) setUnread(data.unread);
      }
    };
    const t = setInterval(load, 6000);
    document.addEventListener('visibilitychange', load);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, [compact]);

  const header = compact && (
    <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
      <div className="flex items-center gap-2">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wider text-white/60">Aktivitas</h2>
        {unread > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#ff3040] px-1.5 text-[11px] font-extrabold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </div>
      <Link href="/chat/aktivitas" className="flex items-center gap-0.5 text-[13px] font-semibold text-white/60 hover:text-white">
        Lihat semua <ChevronRight size={15} />
      </Link>
    </div>
  );

  if (!items.length) {
    if (compact) {
      return (
        <section className="border-b border-white/10 pb-3">
          {header}
          <p className="px-4 py-2 text-[13px] text-white/45">Belum ada aktivitas baru.</p>
        </section>
      );
    }
    return (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
        <Bell size={30} className="mb-3" />
        <p className="font-semibold text-white/70">Belum ada aktivitas</p>
        <p className="mt-1 text-sm">Notifikasi suka, komentar, posting ulang, bagikan, dan pengikut baru akan muncul di sini.</p>
      </div>
    );
  }

  return (
    <section className={compact ? 'border-b border-white/10' : ''}>
      {header}
      <ul>
        {items.map((a) => {
          const profileHref = a.actor.id !== 'guest' && a.actor.id !== 'gone' ? `/u/${a.actor.id}` : null;
          const targetHref = targetOf(a);
          const { Icon, cls, fill } = badgeOf(a.kind);
          const avatarEl = (
            <div className="relative shrink-0">
              <Avatar user={a.actor} size={46} />
              <span className={`absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full ring-2 ring-black ${cls}`}>
                <Icon size={11} strokeWidth={2.6} fill={fill ? 'currentColor' : 'none'} />
              </span>
            </div>
          );
          const bodyContent = (
            <>
              <p className="text-[14px] leading-snug">
                <UserName user={a.actor} className="inline font-bold" badge={14} />{' '}
                <span className="text-white/75">{labelOf(a)}</span>{' '}
                <span className="text-[12px] text-white/45" suppressHydrationWarning>{timeAgo(a.createdAt)}</span>
              </p>
              {(a.kind === 'comment' || a.kind === 'reply') && a.text && (
                <p className="mt-0.5 line-clamp-2 break-words text-[13px] text-white/60">“{a.text}”</p>
              )}
            </>
          );

          return (
            <li
              key={a.id}
              className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.04] ${compact ? '' : 'border-b border-white/10'} ${a.unread ? 'bg-white/[0.04]' : ''}`}
            >
              {profileHref
                ? <Link href={profileHref} aria-label={`Profil ${a.actor.name}`} className="shrink-0">{avatarEl}</Link>
                : avatarEl}

              <div className="min-w-0 flex-1">
                {targetHref
                  ? <Link href={targetHref} className="block">{bodyContent}</Link>
                  : <div>{bodyContent}</div>}
              </div>

              {a.unread && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[#ff3040]" />}

              {a.kind === 'follow' && profileHref ? (
                <div className="shrink-0">
                  <FollowButton userId={a.actor.id} following={a.isFollowing} followsMe size="sm" />
                </div>
              ) : a.postId && a.thumb && targetHref ? (
                <Link href={targetHref} aria-label={a.isVideo ? 'Buka video' : 'Buka postingan'} className="h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black">
                  {a.isVideo ? (
                    <video src={`${mediaUrl(a.thumb)}#t=0.1`} muted playsInline preload="metadata" className="pointer-events-none h-full w-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(a.thumb)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  )}
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
