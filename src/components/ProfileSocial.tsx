'use client';
import { linkBox } from '@/lib/dialog';
import { Check, Link2, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { copyText } from '@/lib/clipboard';
import { compact } from '@/lib/format';
import type { ProfileStats } from '@/lib/social';
import { FollowButton } from './FollowButton';

/** Baris statistik ala TikTok (Mengikuti · Pengikut · Suka) + tombol aksi. */
export function ProfileSocial({
  userId, stats, own, canInteract,
}: { userId: string; stats: ProfileStats; own: boolean; canInteract: boolean }) {
  const router = useRouter();
  const [followers, setFollowers] = useState(stats.followers);
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  async function copy() {
    const ok = await copyText(`${location.origin}/u/${userId}`);
    if (!ok) return void linkBox('Salin link profil ini:', `${location.origin}/u/${userId}`);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  }

  async function message() {
    if (opening) return;
    setOpening(true);
    const res = await fetch('/api/chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'dm', userId }),
    }).catch(() => null);
    if (res?.ok) router.push(`/chat/${(await res.json()).id}`);
    else setOpening(false);
  }

  const stat = 'flex min-w-[76px] flex-col items-center px-3 py-1';
  const num = 'text-xl font-extrabold leading-tight';
  const lbl = 'text-[13px] text-white/50';

  const copyBtn = (
    <button onClick={copy} className="btn btn-ghost !px-4" aria-label="Salin link profil" title="Salin link profil">
      {copied ? <Check size={16} className="pop" /> : <Link2 size={16} />}
      <span className={own ? '' : 'sr-only'}>{copied ? 'Tersalin' : 'Salin link'}</span>
    </button>
  );

  return (
    <>
      <div className="mt-4 flex items-center justify-center">
        <Link href={`/u/${userId}/connections?tab=following`} className={`${stat} rounded-xl transition hover:bg-white/5`}>
          <span className={num}>{compact(stats.following)}</span>
          <span className={lbl}>Mengikuti</span>
        </Link>
        <span aria-hidden className="h-8 w-px bg-white/10" />
        <Link href={`/u/${userId}/connections?tab=followers`} className={`${stat} rounded-xl transition hover:bg-white/5`}>
          <span key={followers} className={`${num} pop`}>{compact(followers)}</span>
          <span className={lbl}>Pengikut</span>
        </Link>
        <span aria-hidden className="h-8 w-px bg-white/10" />
        <div className={stat}>
          <span className={num}>{compact(stats.likes)}</span>
          <span className={lbl}>Suka</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-2">
        {own ? (
          <>
            <Link href="/profile?tab=settings" className="btn btn-primary !px-6">Edit profil</Link>
            {copyBtn}
          </>
        ) : canInteract ? (
          <>
            <FollowButton
              userId={userId}
              following={stats.isFollowing}
              followsMe={stats.followsMe}
              onChange={(s) => setFollowers(s.followers)}
            />
            <button onClick={message} disabled={opening} className="btn btn-ghost !px-5">
              <MessageCircle size={16} /> Pesan
            </button>
            {copyBtn}
          </>
        ) : (
          copyBtn
        )}
      </div>
    </>
  );
}
