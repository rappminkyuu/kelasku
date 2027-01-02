'use client';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/Avatar';
import { mediaUrl } from '@/lib/media';
import type { WrappedData } from '@/lib/wrapped';

const SLIDE_MS = 7000;
const nf = new Intl.NumberFormat('id-ID');

/** Angka yang menghitung naik dari 0 setiap kali slide-nya tampil. */
function Count({ to, active }: { to: number; active: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) { setN(0); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1200);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, active]);
  return <>{nf.format(n)}</>;
}

function Slide({ bg, active, children }: { bg: string; active: boolean; children: ReactNode }) {
  return (
    <section
      aria-hidden={!active}
      className="relative flex h-full w-full shrink-0 flex-col items-center justify-center overflow-hidden px-7 text-center"
      style={{ background: bg }}
    >
      <div className="wrp-orb" />
      <div key={String(active)} className={`relative z-10 flex w-full max-w-sm flex-col items-center ${active ? 'wrp-in' : 'opacity-0'}`}>{children}</div>
    </section>
  );
}

const Kicker = ({ children }: { children: ReactNode }) => <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-white/70">{children}</p>;
const Big = ({ children }: { children: ReactNode }) => <p className="text-[84px] font-black leading-none tracking-tight">{children}</p>;

export function WrappedStory({ data }: { data: WrappedData }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { year, totals, active, storyMaker, storyMakers, photo, reel, reelMaker, views } = data;
  const top = active[0];

  const slides: { bg: string; node: (a: boolean) => ReactNode }[] = [
    {
      bg: 'linear-gradient(160deg,#1db954 0%,#0b3d2e 55%,#000 100%)',
      node: () => (
        <>
          <Kicker>Kelasku</Kicker>
          <h1 className="text-[64px] font-black leading-[0.95] tracking-tight">Wrapped<br />{year}</h1>
          <p className="mt-6 text-lg text-white/80">Setahun penuh cerita, foto, dan keseruan kelas. Geser untuk melihat rekapnya.</p>
          <Link href="/wrapped/duo" className="mt-6 rounded-full bg-black/30 px-5 py-2.5 text-sm font-bold">Wrapped Duo: kamu &amp; teman</Link>
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#ff6a3d 0%,#7a1f5c 60%,#120212 100%)',
      node: (a) => (
        <>
          <Kicker>Story sepanjang {year}</Kicker>
          <Big><Count to={totals.stories} active={a} /></Big>
          <p className="mt-3 text-xl font-bold">story dibagikan</p>
          {storyMaker ? (
            <div className="mt-8 flex items-center gap-3 rounded-full bg-black/25 py-2 pl-2 pr-5">
              <Avatar user={storyMaker.user} size={44} />
              <p className="text-left text-sm leading-tight">
                <b className="block text-base">{storyMaker.user.name}</b>
                paling rajin: {nf.format(storyMaker.count)} story
              </p>
            </div>
          ) : (
            <p className="mt-6 text-white/75">Belum ada story tahun ini.</p>
          )}
          {storyMakers > 0 && <p className="mt-4 text-sm text-white/70">dari {nf.format(storyMakers)} siswa yang bikin story</p>}
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#6a3df0 0%,#1b1464 60%,#05030f 100%)',
      node: (a) => (
        <>
          <Kicker>Siswa paling aktif</Kicker>
          {top ? (
            <>
              <div className="wrp-pop"><Avatar user={top.user} size={132} /></div>
              <h2 className="mt-5 text-3xl font-black leading-tight">{top.user.name}</h2>
              <p className="mt-1 text-lg text-white/80"><b><Count to={top.total} active={a} /></b> aktivitas</p>
              <p className="mt-1 text-xs text-white/60">{top.posts} postingan · {top.comments} komentar · {top.stories} story</p>
              {active.length > 1 && (
                <ol className="mt-7 w-full space-y-2 text-left">
                  {active.slice(1).map((s, k) => (
                    <li key={s.user.id} className="flex items-center gap-3 rounded-2xl bg-black/25 px-3 py-2">
                      <span className="w-5 text-center text-sm font-black text-white/60">{k + 2}</span>
                      <Avatar user={s.user} size={32} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{s.user.name}</span>
                      <span className="text-sm text-white/70">{nf.format(s.total)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <p className="text-white/75">Belum ada aktivitas tahun ini.</p>
          )}
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#ff3d81 0%,#5b1030 60%,#0e0207 100%)',
      node: (a) => (
        <>
          <Kicker>Foto paling disukai</Kicker>
          {photo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(photo.media.file)} alt="Foto dengan reaksi terbanyak" className="wrp-pop max-h-[46vh] w-auto max-w-full rounded-3xl object-cover shadow-[0_18px_50px_rgba(0,0,0,.55)]" />
              <p className="mt-5 text-5xl font-black leading-none"><Count to={photo.total} active={a} /></p>
              <p className="mt-1 text-sm text-white/75">reaksi dari teman-teman</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {photo.reactions.map((r) => (
                  <span key={r.emoji} className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">{r.emoji} {r.count}</span>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2"><Avatar user={photo.author} size={28} /><span className="text-sm font-bold">{photo.author.name}</span></div>
            </>
          ) : (
            <p className="text-white/75">Belum ada foto yang dapat reaksi tahun ini.</p>
          )}
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#18b7ff 0%,#0a2a6b 60%,#02060f 100%)',
      node: (a) => (
        <>
          <Kicker>Reels paling ramai</Kicker>
          {reel ? (
            <>
              <video
                key={reel.id}
                src={mediaUrl(reel.media.file)}
                muted loop playsInline autoPlay={a}
                ref={(v) => { if (v) { if (a) v.play().catch(() => {}); else v.pause(); } }}
                className="wrp-pop max-h-[46vh] max-w-full rounded-3xl bg-black object-cover shadow-[0_18px_50px_rgba(0,0,0,.55)]"
              />
              <p className="mt-5 text-lg font-black">{reel.author.name}</p>
              <p className="text-sm text-white/75"><Count to={reel.likes} active={a} /> suka · {nf.format(reel.comments)} komentar</p>
            </>
          ) : (
            <p className="text-white/75">Belum ada reels tahun ini.</p>
          )}
          {reelMaker && (
            <p className="mt-5 rounded-full bg-black/30 px-4 py-2 text-sm">
              Paling banyak bikin reels: <b>{reelMaker.user.name}</b> ({nf.format(reelMaker.count)})
            </p>
          )}
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#00d4b4 0%,#064a5a 60%,#010a0f 100%)',
      node: (a) => (
        <>
          <Kicker>Penonton {year}</Kicker>
          <Big><Count to={views.total} active={a} /></Big>
          <p className="mt-3 text-xl font-bold">kali foto & video ditonton</p>
          <div className="mt-8 grid w-full grid-cols-2 gap-3">
            <div className="rounded-3xl bg-black/25 px-3 py-5">
              <p className="text-4xl font-black leading-none"><Count to={views.photos} active={a} /></p>
              <p className="mt-1 text-sm text-white/80">penonton foto</p>
            </div>
            <div className="rounded-3xl bg-black/25 px-3 py-5">
              <p className="text-4xl font-black leading-none"><Count to={views.videos} active={a} /></p>
              <p className="mt-1 text-sm text-white/80">penonton video</p>
            </div>
          </div>
          <p className="mt-5 text-xs text-white/60">Dari postingan, reels, dan story. Satu orang dihitung sekali per foto atau video.</p>
        </>
      ),
    },
    {
      bg: 'linear-gradient(160deg,#ffd23d 0%,#b4590a 55%,#1a0a00 100%)',
      node: (a) => (
        <>
          <Kicker>Total {year}</Kicker>
          <div className="grid w-full grid-cols-2 gap-3">
            {[
              ['Postingan', totals.posts],
              ['Komentar', totals.comments],
              ['Story', totals.stories],
              ['Reels', totals.reels],
            ].map(([label, n]) => (
              <div key={label as string} className="rounded-3xl bg-black/25 px-3 py-5">
                <p className="text-4xl font-black leading-none"><Count to={n as number} active={a} /></p>
                <p className="mt-1 text-sm text-white/80">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-7 text-xl font-black">Makasih udah jadi bagian kelas ini.</p>
          <div className="mt-6 flex gap-3">
            <button onClick={() => setI(0)} className="rounded-full bg-black/30 px-5 py-2.5 text-sm font-bold active:scale-95">Ulangi</button>
            <button onClick={() => router.push('/')} className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black active:scale-95">Selesai</button>
          </div>
        </>
      ),
    },
  ];

  const last = slides.length - 1;
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(last, n))), [last]);

  // Pindah otomatis seperti story; berhenti di slide terakhir atau saat ditahan.
  useEffect(() => {
    if (paused || i === last) return;
    const t = setTimeout(() => setI((c) => Math.min(last, c + 1)), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, paused, last]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === 'Escape') router.push('/');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [i, go, router]);

  const onStart = (e: React.PointerEvent) => { touch.current = { x: e.clientX, y: e.clientY }; setPaused(true); };
  const onEnd = (e: React.PointerEvent) => {
    setPaused(false);
    const s = touch.current; touch.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i + 1 : i - 1); // geser
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && !(e.target as HTMLElement).closest('button, a')) {
      go(e.clientX < window.innerWidth / 3 ? i - 1 : i + 1); // ketuk kiri = mundur, kanan = maju
    }
  };

  return (
    <div className="fixed inset-0 z-[60] select-none overflow-hidden bg-black text-white" role="region" aria-label={`Kelasku Wrapped ${year}`}>
      <style>{`
        @keyframes wrp-fill { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @keyframes wrp-in { from { opacity: 0; transform: translateY(26px) scale(.97) } to { opacity: 1; transform: none } }
        @keyframes wrp-pop { 0% { opacity: 0; transform: scale(.6) rotate(-4deg) } 70% { transform: scale(1.05) rotate(1deg) } 100% { opacity: 1; transform: none } }
        @keyframes wrp-orb { 0%,100% { transform: translate(-20%,-10%) scale(1) } 50% { transform: translate(15%,10%) scale(1.25) } }
        .wrp-in { animation: wrp-in .6s cubic-bezier(.2,.9,.3,1) both }
        .wrp-pop { animation: wrp-pop .8s cubic-bezier(.2,.9,.3,1.1) .15s both }
        .wrp-orb { position: absolute; top: -20%; left: -20%; width: 90%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.22), transparent 65%); animation: wrp-orb 9s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) { .wrp-in, .wrp-pop, .wrp-orb { animation: none } }
      `}</style>

      <div
        className="flex h-full touch-pan-y transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ width: `${slides.length * 100}%`, transform: `translateX(-${(i * 100) / slides.length}%)` }}
        onPointerDown={onStart}
        onPointerUp={onEnd}
        onPointerCancel={() => { touch.current = null; setPaused(false); }}
      >
        {slides.map((s, k) => (
          <div key={k} className="h-full" style={{ width: `${100 / slides.length}%` }}>
            <Slide bg={s.bg} active={k === i}>{s.node(k === i)}</Slide>
          </div>
        ))}
      </div>

      {/* Penanda kemajuan ala Spotify */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex gap-1.5 px-3 pt-[max(env(safe-area-inset-top),12px)]">
        {slides.map((_, k) => (
          <div key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full origin-left rounded-full bg-white"
              style={k < i || (k === i && k === last)
                ? { transform: 'scaleX(1)' }
                : k === i
                  ? { animation: `wrp-fill ${SLIDE_MS}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }
                  : { transform: 'scaleX(0)' }}
            />
          </div>
        ))}
      </div>

      <button
        onClick={() => router.push('/')}
        aria-label="Tutup"
        className="absolute right-3 top-[calc(max(env(safe-area-inset-top),12px)+14px)] z-20 grid h-9 w-9 place-items-center rounded-full bg-black/30 active:scale-90"
      >
        <X size={20} />
      </button>
      {i > 0 && (
        <button onClick={() => go(i - 1)} aria-label="Sebelumnya" className="absolute left-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 hover:bg-black/50 md:grid">
          <ChevronLeft size={22} />
        </button>
      )}
      {i < last && (
        <button onClick={() => go(i + 1)} aria-label="Berikutnya" className="absolute right-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 hover:bg-black/50 md:grid">
          <ChevronRight size={22} />
        </button>
      )}
    </div>
  );
}
