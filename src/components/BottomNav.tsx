'use client';
import { Clapperboard, Home, MessageCircle, Plus, UserRound, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { PublicUser } from '@/lib/types';

export function BottomNav({ me }: { me: PublicUser }) {
  const path = usePathname();
  const [unread, setUnread] = useState(0);

  // Hitung pesan belum dibaca: saat pindah halaman, lalu tiap beberapa detik.
  useEffect(() => {
    if (me.role === 'guest') return;
    let stop = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch('/api/chats/unread', { cache: 'no-store' }).catch(() => null);
      if (res?.ok && !stop) { const d = await res.json(); setUnread(d.total ?? d.count); } // pesan belum dibaca + aktivitas baru
    };
    load();
    const t = setInterval(load, 6000);
    document.addEventListener('visibilitychange', load);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, [me.role, path]);

  // room game punya menu sendiri
  if (path.startsWith('/werewolf/')) return null;

  const items = [
    { href: '/', label: 'Beranda', Icon: Home, active: path === '/' || path.startsWith('/post/'), bordered: false },
    { href: '/reels', label: 'Reels', Icon: Clapperboard, active: path.startsWith('/reels'), bordered: false },
    { href: '/siswa', label: 'Teman', Icon: Users, active: path.startsWith('/siswa') || path.startsWith('/u/'), bordered: false },
    ...(me.role !== 'guest' ? [{ href: '/chat', label: 'Pesan', Icon: MessageCircle, active: path.startsWith('/chat') || path.startsWith('/saluran'), bordered: false }] : []),
    { href: '/profile', label: 'Profil', Icon: UserRound, active: path === '/profile', bordered: false },
  ];
  const index = items.findIndex((i) => i.active);

  // Tombol posting mengambang ala Twitter, hanya di halaman utama, teman, dan profil.
  const showFab = me.role !== 'guest' && (path === '/' || path.startsWith('/siswa') || path === '/profile');

  return (
    <>
    {showFab && (
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),14px)+84px)] z-40 mx-auto max-w-xl transform-gpu will-change-transform"
        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
      >
        <Link
          href="/compose"
          aria-label="Buat postingan"
          title="Buat postingan"
          className="pointer-events-auto absolute bottom-0 right-4 grid h-14 w-14 place-items-center rounded-full bg-white text-black shadow-[0_6px_24px_rgba(0,0,0,0.55)] transition active:scale-90"
        >
          <Plus size={28} strokeWidth={2.6} />
        </Link>
      </div>
    )}
    <nav
      aria-label="Navigasi utama"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex transform-gpu justify-center px-4 pb-[max(env(safe-area-inset-bottom),14px)] will-change-transform"
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
    >
      <div className="glass-nav pointer-events-auto w-full max-w-md rounded-full p-1.5">
        <div className="relative flex">
          <span
            aria-hidden
            className="lens"
            style={{ width: `${100 / items.length}%`, transform: `translateX(${Math.max(index, 0) * 100}%)`, opacity: index < 0 ? 0 : 1 }}
          />
          {items.map(({ href, label, Icon, active, bordered }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition-colors ${active ? 'text-white' : 'text-white/50 hover:text-white/80'}`}
            >
              {bordered ? (
                <span className="grid h-[22px] w-[22px] place-items-center rounded-full border-2 border-current">
                  <Icon size={14} strokeWidth={3} />
                </span>
              ) : (
                <span className="relative">
                  <Icon size={22} strokeWidth={active ? 2.6 : 2} />
                  {href === '/chat' && unread > 0 && (
                    <span key={unread} className="pop absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-extrabold leading-none text-black ring-2 ring-black">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
              )}
              {label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
    </>
  );
}