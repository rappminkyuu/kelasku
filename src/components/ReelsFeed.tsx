'use client';
import { FastForward, Heart, MessageCircle, Music2, Play, Repeat2, Send, SquareSplitVertical, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { trackView } from '@/lib/trackView';
import { handleOf, timeAgo } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import type { PostView } from '@/lib/queries';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';
import { ReelComments } from './ReelComments';
import { RichText } from './RichText';
import { ShareSheet } from './ShareSheet';
import { UserName } from './UserName';

const fmt = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}jt` : n >= 1000 ? `${(n / 1000).toFixed(1)}rb` : String(n));
const fmtTime = (sec: number) => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const SHADOW = 'drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]';
const NAV_GAP = 'calc(max(env(safe-area-inset-bottom), 14px) + 84px)';

function Burst({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = ref.current?.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(0.3) rotate(-12deg)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1.2) rotate(-8deg)', offset: 0.25 },
        { opacity: 1, transform: 'translate(-50%,-70%) scale(1) rotate(-8deg)', offset: 0.7 },
        { opacity: 0, transform: 'translate(-50%,-130%) scale(1.1) rotate(-8deg)' },
      ],
      { duration: 850, easing: 'ease-out', fill: 'forwards' },
    );
    if (a) a.onfinish = onDone;
    return () => a?.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={ref} style={{ left: x, top: y, opacity: 0 }} className="pointer-events-none absolute z-10">
      <Heart size={96} fill="#ff3040" strokeWidth={0} className="drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)]" />
    </div>
  );
}

function Act({ onClick, label, count, children }: { onClick: () => void; label: string; count?: string; children: React.ReactNode }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-label={label}
      className={`flex flex-col items-center gap-1 text-white transition active:scale-90 ${SHADOW}`}
    >
      {children}
      <span className="min-h-[16px] text-[12px] font-semibold">{count}</span>
    </button>
  );
}

function ReelItem({ post, index, isActive, near, muted, me, followed, bump, setActive, onComments, onShare, onBlocked }: {
  post: PostView; index: number; isActive: boolean; near: boolean; muted: boolean; me: PublicUser;
  followed: boolean; bump: number; setActive: (i: number) => void; onComments: (p: PostView) => void; onShare: (p: PostView) => void; onBlocked: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const scrubTrack = useRef<HTMLDivElement>(null);
  const likeIcon = useRef<HTMLSpanElement>(null);
  const lastTap = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const holding2x = useRef(false);
  const suppressClick = useRef(false);
  const pointerStart = useRef<{ x: number; y: number; edge: boolean } | null>(null);
  const scrubbing = useRef(false);
  const burstId = useRef(0);

  const [paused, setPaused] = useState(false);
  const [speed2x, setSpeed2x] = useState(false);
  const [duration, setDuration] = useState(0);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likeCount);
  const [reposted, setReposted] = useState(post.reposted);
  const [reposts, setReposts] = useState(post.repostCount);
  const [open, setOpen] = useState(false);

  const media = post.media!;
  const music = post.music;
  const photo = media.type === 'image';
  const vs = music?.vs ?? 0;
  const canFollow = me.role !== 'guest' && post.author.id !== me.id && post.author.id !== 'gone';

  // Reel yang sedang di layar = yang diputar.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setActive(index), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [index, setActive]);

  // Browser menolak suara otomatis: putar lagu tanpa suara dulu.
  function playMusic() {
    const a = audio.current;
    if (!a) return;
    a.play().catch((err) => {
      if (err?.name !== 'NotAllowedError') return;
      if (!a.muted) {
        onBlocked();
        a.muted = true;
        a.play().catch(() => photo && setPaused(true));
      } else if (photo) setPaused(true);
    });
  }

  useEffect(() => {
    const v = video.current;
    const a = audio.current;
    if (isActive) {
      setPaused(false);
      // Coba putar dengan suara. Kalau browser menolak (belum ada interaksi), putar tanpa suara
      // dan suara otomatis menyala begitu pengguna menyentuh layar.
      v?.play().catch(() => {
        if (!v.muted) {
          onBlocked();
          v.muted = true;
          v.play().catch(() => setPaused(true));
        } else setPaused(true);
      });
      if (a && music) {
        a.currentTime = music.start;
        playMusic();
      }
    } else {
      if (a) { a.pause(); a.playbackRate = 1; }
      if (v) {
        v.pause();
        v.currentTime = vs;
        v.playbackRate = 1;
      }
      setSpeed2x(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, near]);

  // Video berlagu: suara aslinya hanya diputar kalau pembuatnya memilih begitu.
  const videoMuted = muted || (!!music && !music.orig);
  useEffect(() => {
    if (video.current) video.current.muted = videoMuted;
    if (audio.current) audio.current.muted = muted;
  }, [muted, videoMuted, near]);
  // Reel dihitung ditonton kalau tampil di layar ±1 detik.
  useEffect(() => {
    if (!isActive || me.role === 'guest') return;
    const t = setTimeout(() => trackView(post.id), 1000);
    return () => clearTimeout(t);
  }, [isActive, post.id, me.role]);
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(holdTimer.current); }, []);

  function togglePlay() {
    const el = photo ? audio.current : video.current;
    if (!el) return;
    if (!el.paused) { el.pause(); setPaused(true); return; }
    if (photo) playMusic();
    else void el.play();
    setPaused(false);
  }

  const progress = (n: number) => { if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, n || 0))})`; };

  // Video: ikuti potongan video, dan posisi lagu mengikuti posisi video.
  function onVideoTime() {
    if (scrubbing.current) return;
    const v = video.current;
    if (!v || !v.duration) return;
    if (!music) return progress(v.currentTime / v.duration);
    if ((music.ve && v.currentTime >= music.ve) || v.currentTime < vs - 0.3) { v.currentTime = vs; return; }
    progress((v.currentTime - vs) / ((music.ve || v.duration) - vs));
    const a = audio.current;
    if (!a || !isActive) return;
    const t = music.start + Math.max(0, v.currentTime - vs);
    if (a.duration && t >= a.duration) return a.pause();
    if (Math.abs(a.currentTime - t) > 0.4) a.currentTime = t;
    if (!v.paused && a.paused) playMusic();
  }

  // Foto: ulangi potongan lagu yang dipilih.
  function onPhotoTime() {
    if (scrubbing.current) return;
    const a = audio.current;
    if (!a || !music || !a.duration) return;
    const end = music.dur ? Math.min(music.start + music.dur, a.duration) : a.duration;
    if (a.currentTime >= end - 0.1) a.currentTime = music.start;
    progress((a.currentTime - music.start) / (end - music.start));
  }

  async function like(force?: boolean) {
    const next = force ?? !liked;
    if (next === liked) return;
    setLiked(next);
    setLikes((c) => c + (next ? 1 : -1));
    if (next) likeIcon.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 320 });
    const res = await fetch(`/api/posts/${post.id}/like`, { method: 'POST' }).catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      setLiked(d.liked);
      setLikes(d.count);
    } else {
      setLiked(!next);
      setLikes((c) => c + (next ? -1 : 1));
    }
  }

  async function repost() {
    const next = !reposted;
    setReposted(next);
    setReposts((c) => c + (next ? 1 : -1));
    const res = await fetch(`/api/posts/${post.id}/repost`, { method: 'POST' }).catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      setReposted(d.reposted);
      setReposts(d.count);
    } else {
      setReposted(!next);
      setReposts((c) => c + (next ? -1 : 1));
    }
  }

  function setRate(rate: number) {
    if (video.current) video.current.playbackRate = rate;
    if (audio.current) audio.current.playbackRate = rate;
  }

  function onOverlayPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const edge = relX < rect.width * 0.28 || relX > rect.width * 0.72;
    pointerStart.current = { x: e.clientX, y: e.clientY, edge };
    holding2x.current = false;
    clearTimeout(holdTimer.current);
    if (edge) {
      holdTimer.current = setTimeout(() => {
        holding2x.current = true;
        setSpeed2x(true);
        setRate(2);
      }, 220);
    }
  }

  function onOverlayPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = pointerStart.current;
    if (!start || holding2x.current) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
      clearTimeout(holdTimer.current);
    }
  }

  function onOverlayPointerEnd() {
    clearTimeout(holdTimer.current);
    if (holding2x.current) {
      holding2x.current = false;
      suppressClick.current = true;
      setSpeed2x(false);
      setRate(1);
    }
  }

  // Kanan/kiri: tahan = 2x, tap = pause. Tengah: tap = pause, ketuk dua kali = love.
  function onTap(e: React.MouseEvent) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const r = box.current!.getBoundingClientRect();
    const relX = e.clientX - r.left;
    const edge = relX < r.width * 0.28 || relX > r.width * 0.72;
    if (edge) {
      clearTimeout(timer.current);
      lastTap.current = 0;
      togglePlay();
      return;
    }
    const now = Date.now();
    if (now - lastTap.current < 280) {
      clearTimeout(timer.current);
      lastTap.current = 0;
      setBursts((b) => [...b, { id: ++burstId.current, x: e.clientX - r.left, y: e.clientY - r.top }]);
      void like(true);
    } else {
      lastTap.current = now;
      timer.current = setTimeout(togglePlay, 280);
    }
  }

  function clipLength() {
    if (photo) {
      const a = audio.current;
      if (!a || !music || !a.duration) return 0;
      const end = music.dur ? Math.min(music.start + music.dur, a.duration) : a.duration;
      return Math.max(0, end - music.start);
    }
    const v = video.current;
    if (!v || !v.duration) return 0;
    return music ? Math.max(0, (music.ve || v.duration) - vs) : v.duration;
  }

  function seekToRatio(ratio: number) {
    const len = clipLength();
    if (!len) return;
    if (photo) {
      if (audio.current && music) audio.current.currentTime = music.start + ratio * len;
      return;
    }
    if (video.current) video.current.currentTime = (music ? vs : 0) + ratio * len;
    if (audio.current && music) audio.current.currentTime = music.start + ratio * len;
  }

  function ratioFromClientX(clientX: number) {
    const rect = scrubTrack.current?.getBoundingClientRect();
    if (!rect || !rect.width) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }

  function onScrubDown(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    const len = clipLength();
    if (!len) return;
    setDuration(len);
    scrubbing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = ratioFromClientX(e.clientX);
    setScrubRatio(ratio);
    seekToRatio(ratio);
  }

  function onScrubMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!scrubbing.current) return;
    e.stopPropagation();
    const ratio = ratioFromClientX(e.clientX);
    setScrubRatio(ratio);
    seekToRatio(ratio);
  }

  function onScrubEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!scrubbing.current) return;
    e.stopPropagation();
    scrubbing.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (scrubRatio !== null) seekToRatio(scrubRatio);
    setScrubRatio(null);
  }

  const href = post.author.id === 'gone' ? null : `/u/${post.author.id}`;
  const name = <UserName user={post.author} className="font-bold" badge={15} />;

  return (
    <section ref={box} className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-black">
      {near && (photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(media.file)} alt="" className="absolute inset-0 h-full w-full bg-black object-contain" />
      ) : (
        <video
          ref={video}
          src={`${mediaUrl(media.file)}#t=${vs || 0.1}`}
          loop
          muted={videoMuted}
          playsInline
          preload={isActive ? 'auto' : 'metadata'}
          onLoadedMetadata={() => { const len = clipLength(); if (len) setDuration(len); }}
          onDurationChange={() => { const len = clipLength(); if (len) setDuration(len); }}
          onTimeUpdate={onVideoTime}
          onPause={() => audio.current?.pause()}
          className="absolute inset-0 h-full w-full bg-black object-contain"
        />
      ))}
      {near && music && (
        <audio
          ref={audio}
          src={mediaUrl(music.audio)}
          muted={muted}
          preload={isActive ? 'auto' : 'metadata'}
          onLoadedMetadata={() => { if (photo) { const len = clipLength(); if (len) setDuration(len); } }}
          onTimeUpdate={photo ? onPhotoTime : undefined}
          onEnded={photo ? () => { audio.current!.currentTime = music.start; playMusic(); } : undefined}
        />
      )}

      <div
        onClick={onTap}
        onPointerDown={onOverlayPointerDown}
        onPointerMove={onOverlayPointerMove}
        onPointerUp={onOverlayPointerEnd}
        onPointerCancel={onOverlayPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 z-[1] select-none"
        aria-label="Ketuk untuk jeda, ketuk dua kali tengah untuk suka, tahan kanan/kiri untuk 2x"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[55%] bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-28 bg-gradient-to-b from-black/50 to-transparent" />

      {speed2x && (
        <div className="pointer-events-none absolute inset-x-0 top-14 z-[4] flex justify-center">
          <span className="flex items-center gap-1.5 rounded-full bg-black/70 px-3.5 py-1 text-xs font-extrabold text-white backdrop-blur-md">
            <FastForward size={14} fill="white" /> 2× Kecepatan
          </span>
        </div>
      )}

      {paused && (
        <div className="pointer-events-none absolute inset-0 z-[3] grid place-items-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-black/45 backdrop-blur"><Play size={36} fill="white" className="ml-1" /></span>
        </div>
      )}
      {bursts.map((b) => <Burst key={b.id} x={b.x} y={b.y} onDone={() => setBursts((l) => l.filter((x) => x.id !== b.id))} />)}

      {/* Tombol di kanan */}
      <div style={{ paddingBottom: NAV_GAP }} className="pointer-events-none absolute bottom-0 right-0 z-[4] flex flex-col items-center gap-5 pr-3">
        <div className="pointer-events-auto flex flex-col items-center gap-5">
          <Act onClick={() => void like()} label={liked ? 'Batal suka' : 'Suka'} count={fmt(likes)}>
            <span ref={likeIcon}><Heart size={30} fill={liked ? '#ff3040' : 'none'} className={liked ? 'text-[#ff3040]' : ''} strokeWidth={liked ? 0 : 2} /></span>
          </Act>
          <Act onClick={() => onComments(post)} label="Komentar" count={fmt(post.commentCount + bump)}>
            <MessageCircle size={29} />
          </Act>
          {post.canRepost && (
            <Act onClick={() => void repost()} label={reposted ? 'Batalkan posting ulang' : 'Posting ulang'} count={fmt(reposts)}>
              <Repeat2 size={30} strokeWidth={reposted ? 3 : 2} className={reposted ? 'text-[#4ade80]' : ''} />
            </Act>
          )}
          {!photo && post.canRepost && me.role !== 'guest' && (
            <Link href={`/reels/remix?v=${post.id}`} onClick={(e) => e.stopPropagation()} aria-label="Remix" className={`flex flex-col items-center gap-1 text-white ${SHADOW}`}>
              <SquareSplitVertical size={28} />
              <span className="text-[12px] font-semibold">Remix</span>
            </Link>
          )}
          <Act onClick={() => onShare(post)} label="Bagikan">
            <Send size={27} />
          </Act>
        </div>
      </div>

      {/* Nama + caption di kiri bawah */}
      <div style={{ paddingBottom: `calc(${NAV_GAP} + 10px)` }} className="pointer-events-none absolute bottom-0 left-0 right-16 z-[4] pl-4">
        <div className="pointer-events-auto">
          <div className={`flex items-center gap-2.5 text-white ${SHADOW}`}>
            {href ? <Link href={href} aria-label={`Profil ${post.author.name}`}><Avatar user={post.author} size={38} /></Link> : <Avatar user={post.author} size={38} />}
            <div className="min-w-0 leading-tight">
              {href ? <Link href={href} className="block truncate hover:underline">{name}</Link> : name}
              <p className="truncate text-[12px] text-white/70"><span>{handleOf(post.author)}</span> · <span suppressHydrationWarning>{timeAgo(post.createdAt)}</span></p>
            </div>
            {canFollow && !followed && <FollowButton userId={post.author.id} following={false} size="sm" />}
          </div>
          {music && (
            <p className={`mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-white ${SHADOW}`}>
              <Music2 size={14} className="shrink-0" />
              <span className="truncate">{music.title} · {music.artist}</span>
            </p>
          )}
          {post.text && (
            <button
              onClick={() => setOpen((o) => !o)}
              className={`mt-2.5 block w-full text-left text-[14px] leading-snug text-white ${SHADOW} ${open ? 'max-h-[34dvh] overflow-y-auto whitespace-pre-wrap break-words' : 'line-clamp-2 break-words'}`}
            >
              <RichText text={post.text} />
            </button>
          )}
        </div>
      </div>

      {/* Tooltip durasi saat menggeser garis progres */}
      {scrubRatio !== null && duration > 0 && (
        <div style={{ bottom: `calc(${NAV_GAP} + 16px)` }} className="pointer-events-none absolute inset-x-0 z-[5] flex justify-center">
          <span className="rounded-full border border-white/15 bg-black/80 px-3.5 py-1 text-[13px] font-extrabold tabular-nums text-white shadow-lg backdrop-blur-md">
            {fmtTime(scrubRatio * duration)} <span className="font-semibold text-white/50">/ {fmtTime(duration)}</span>
          </span>
        </div>
      )}

      {/* Garis progres interaktif (bisa digeser ke durasi mana saja) */}
      <div
        ref={scrubTrack}
        onPointerDown={onScrubDown}
        onPointerMove={onScrubMove}
        onPointerUp={onScrubEnd}
        onPointerCancel={onScrubEnd}
        style={{ bottom: `calc(${NAV_GAP} - 14px)` }}
        className="absolute inset-x-0 z-[5] flex h-7 cursor-pointer touch-none items-center"
        role="slider"
        aria-label="Geser durasi video"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round((scrubRatio ?? 0) * duration)}
      >
        <div className={`relative w-full bg-white/25 transition-[height] duration-150 ${scrubRatio !== null ? 'h-[5px]' : 'h-[2.5px]'}`}>
          <div
            ref={bar}
            className="h-full origin-left bg-white"
            style={scrubRatio !== null ? { transform: `scaleX(${scrubRatio})` } : { transform: 'scaleX(0)' }}
          />
          {scrubRatio !== null && (
            <span
              style={{ left: `${scrubRatio * 100}%` }}
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
            />
          )}
        </div>
      </div>
    </section>
  );
}

export function ReelsFeed({ me, reels, following, startId, startCommentId }: {
  me: PublicUser; reels: PostView[]; following: string[]; startId?: string; startCommentId?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const startIndex = Math.max(0, reels.findIndex((r) => r.id === startId));
  const [active, setActive] = useState(startIndex);
  // Suara langsung menyala; pengguna yang mematikannya.
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [sheet, setSheet] = useState<PostView | null>(() => (startCommentId && startId ? reels.find((r) => r.id === startId) ?? null : null));
  const [sharePost, setSharePost] = useState<PostView | null>(null);
  const [highlightComment, setHighlightComment] = useState<string | undefined>(startCommentId);
  const [bumps, setBumps] = useState<Record<string, number>>({});
  const followSet = new Set(following);
  const closeSheet = useCallback(() => { setSheet(null); setHighlightComment(undefined); }, []);
  const onBlocked = useCallback(() => { setMuted(true); setBlocked(true); }, []);

  // Kalau browser memblokir suara otomatis, nyalakan suara pada sentuhan pertama.
  useEffect(() => {
    if (!blocked) return;
    const unlock = (e: Event) => {
      setBlocked(false);
      if (!(e.target as Element | null)?.closest?.('[data-mute]')) setMuted(false);
    };
    window.addEventListener('pointerup', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerup', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, [blocked]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const s = scroller.current;
    if (s && startIndex > 0) s.scrollTo({ top: startIndex * s.clientHeight });
    return () => { document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-x-0 inset-y-0 z-30 mx-auto max-w-xl border-x border-white/10 bg-black">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),14px)]">
        <h1 className={`text-2xl font-extrabold text-white ${SHADOW}`}>Reels</h1>
        <button
          data-mute
          onClick={() => { setBlocked(false); setMuted((m) => !m); }}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition active:scale-90"
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </div>

      {reels.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center px-8 text-center">
          <p className="text-xl font-extrabold">Belum ada Reels</p>
          <p className="mb-6 mt-2 max-w-xs text-white/60">Setiap video atau foto berlagu otomatis tampil di sini.</p>
          {me.role !== 'guest' && <Link href="/compose" className="btn btn-primary">Buat postingan</Link>}
        </div>
      ) : (
        <div ref={scroller} className="h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {reels.map((post, i) => (
            <ReelItem
              key={post.id}
              post={post}
              index={i}
              isActive={i === active}
              near={Math.abs(i - active) <= 1}
              muted={muted}
              me={me}
              followed={followSet.has(post.author.id)}
              bump={bumps[post.id] ?? 0}
              setActive={setActive}
              onComments={setSheet}
              onShare={setSharePost}
              onBlocked={onBlocked}
            />
          ))}
        </div>
      )}

      {sheet && (
        <ReelComments
          post={sheet}
          me={me}
          highlightId={highlightComment}
          onClose={closeSheet}
          onAdded={(d = 1) => setBumps((b) => ({ ...b, [sheet.id]: (b[sheet.id] ?? 0) + d }))}
        />
      )}

      {sharePost && (
        <ShareSheet
          postId={sharePost.id}
          shareUrl={`/reels?v=${sharePost.id}`}
          mediaFile={sharePost.media?.file}
          mediaType={sharePost.media?.type}
          canChat={me.role !== 'guest'}
          meId={me.id}
          onClose={() => setSharePost(null)}
        />
      )}
    </div>
  );
}