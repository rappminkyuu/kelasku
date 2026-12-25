'use client';
import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { handleOf } from '@/lib/format';
import { Avatar } from './Avatar';
import { FrameImage, useFrame } from './Frames';
import { UserName } from './UserName';
import { mediaUrl } from '@/lib/media';

type U = { name: string; avatar: string | null; role?: string };

/** Foto profil yang bisa di-tap: foto "terbang" dari tempatnya ke tengah layar dengan animasi. */
export function AvatarZoom({ user, size = 96 }: { user: U; size?: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={ref}
        onClick={() => setOpen(true)}
        aria-label={`Perbesar foto profil ${user.name}`}
        className={`block rounded-full outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-white/70 ${open ? 'invisible' : ''}`}
      >
        <Avatar user={user} size={size} />
      </button>
      {open && <Lightbox user={user} source={ref} onClosed={() => setOpen(false)} />}
    </>
  );
}

const SPRING = 'cubic-bezier(.2,1.25,.35,1)';
const EASE = 'cubic-bezier(.4,0,.2,1)';

function Lightbox({ user, source, onClosed }: { user: U; source: RefObject<HTMLButtonElement>; onClosed: () => void }) {
  const backdrop = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const frame = useFrame(user);
  // Komponen ini baru dipasang setelah di-tap, jadi aman memakai window di sini.
  const [S] = useState(() => Math.round(Math.min(window.innerWidth * 0.78, window.innerHeight * 0.55, 380)));
  const reduced = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Titik asal animasi: posisi foto kecil relatif terhadap posisi akhir di tengah.
  const fromDelta = () => {
    const r = source.current?.getBoundingClientRect();
    if (!r) return { dx: 0, dy: 0, s: 0.2 };
    return {
      dx: r.left + r.width / 2 - window.innerWidth / 2,
      dy: r.top + r.height / 2 - (window.innerHeight / 2 - 24),
      s: r.width / S,
    };
  };

  useLayoutEffect(() => {
    const { dx, dy, s } = fromDelta();
    const from = reduced.current ? { opacity: 0 } : { transform: `translate(${dx}px, ${dy}px) scale(${s})` };
    const to = reduced.current ? { opacity: 1 } : { transform: 'translate(0, 0) scale(1)' };
    photo.current?.animate([from, to], { duration: reduced.current ? 150 : 560, easing: SPRING, fill: 'both' });
    backdrop.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'both' });
    caption.current?.animate(
      [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 380, delay: reduced.current ? 0 : 220, easing: 'ease-out', fill: 'both' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    if (closing.current) return;
    closing.current = true;
    const { dx, dy, s } = fromDelta();
    const dur = reduced.current ? 120 : 380;
    caption.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
    backdrop.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: EASE, fill: 'forwards' });
    const a = photo.current?.animate(
      reduced.current
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }],
      { duration: dur, easing: EASE, fill: 'forwards' },
    );
    if (a) a.onfinish = onClosed;
    else onClosed();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`Foto profil ${user.name}`} onClick={close}>
      <div ref={backdrop} className="absolute inset-0 bg-black/80 backdrop-blur-xl" />
      <button
        onClick={(e) => { e.stopPropagation(); close(); }}
        aria-label="Tutup"
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
      >
        <X size={20} />
      </button>

      <div
        ref={photo}
        className="absolute"
        style={{ width: S, height: S, left: `calc(50% - ${S / 2}px)`, top: `calc(50% - ${S / 2 + 24}px)` }}
      >
        <span aria-hidden className="avatar-glow absolute -inset-4 rounded-full bg-white/20 blur-2xl" />
        {user.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl(user.avatar)}
            alt={`Foto profil ${user.name}`}
            className="relative h-full w-full rounded-full object-cover shadow-[0_30px_80px_rgba(0,0,0,.8)] ring-2 ring-white/25"
          />
        ) : (
          <div
            className="relative grid h-full w-full place-items-center rounded-full bg-white/15 font-extrabold shadow-[0_30px_80px_rgba(0,0,0,.8)] ring-2 ring-white/25"
            style={{ fontSize: S * 0.42 }}
          >
            {user.name.charAt(0).toUpperCase()}
          </div>
        )}
        {frame && <FrameImage src={frame} />}
      </div>

      <div
        ref={caption}
        className="absolute inset-x-0 text-center"
        style={{ top: `calc(50% + ${S / 2 - 24 + 28}px)` }}
      >
        <p className="text-xl font-extrabold"><UserName user={user} badge={20} className="justify-center" /></p>
        <p className="text-[15px] text-white/55">{handleOf(user)}</p>
      </div>
    </div>,
    document.body,
  );
}
