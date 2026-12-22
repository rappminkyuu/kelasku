'use client';
import { Check, Heart, MessageCircle, Music2, Play, Repeat2, Send, Volume2, VolumeX } from 'lucide-react';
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
import { UserName } from './UserName';

const fmt = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}jt` : n >= 1000 ? `${(n / 1000).toFixed(1)}rb` : String(n));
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

function ReelItem({ post, index, isActive, near, muted, me, followed, bump, setActive, onComments, onBlocked }: {
  post: PostView; index: number; isActive: boolean; near: boolean; muted: boolean; me: PublicUser;
  followed: boolean; bump: number; setActive: (i: number) => void; onComments: (p: PostView) => void; onBlocked: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const likeIcon = useRef<HTMLSpanElement>(null);
  const lastTap = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const burstId = useRef(0);

  const [paused, setPaused] = useState(false);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likeCount);
  const [reposted, setReposted] = useState(post.reposted);
  const [reposts, setReposts] = useState(post.repostCount);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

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
      a?.pause();
      if (v) {
        v.pause();
        v.currentTime = vs;
      }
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
  useEffect(() => () => clearTimeout(timer.current), []);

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

  async function share() {
    const url = `${location.origin}/reels?v=${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
      void fetch(`/api/posts/${post.id}/share`, { method: 'POST' }).catch(() => {});
    } catch { /* dibatalkan */ }
  }

  // Ketuk sekali = jeda/putar, ketuk dua kali = love.
  function onTap(e: React.MouseEvent) {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      clearTimeout(timer.current);
      lastTap.current = 0;
      const r = box.current!.getBoundingClientRect();
      setBursts((b) => [...b, { id: ++burstId.current, x: e.clientX - r.left, y: e.clientY - r.top }]);
      void like(true);
    } else {
      lastTap.current = now;
      timer.current = setTimeout(togglePlay, 280);
    }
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
          onTimeUpdate={photo ? onPhotoTime : undefined}
          onEnded={photo ? () => { audio.current!.currentTime = music.start; playMusic(); } : undefined}
        />
      )}

      <div onClick={onTap} className="absolute inset-0 z-[1]" aria-label="Ketuk untuk jeda, ketuk dua kali untuk suka" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[55%] bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-28 bg-gradient-to-b from-black/50 to-transparent" />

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
          <Act onClick={() => void share()} label="Bagikan" count={copied ? 'Disalin' : ''}>
            {copied ? <Check size={28} /> : <Send size={27} />}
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

      {/* Garis progres */}
      <div style={{ bottom: `calc(${NAV_GAP} - 8px)` }} className="pointer-events-none absolute inset-x-0 z-[4] h-[2.5px] bg-white/25">
        <div ref={bar} className="h-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} />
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
    </div>
  );
}