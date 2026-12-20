import Link from 'next/link';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

/** Deretan pemeran film: foto bulat berbingkai + nama. Tap = buka profil siswa itu. */
export function FilmCast({ cast }: { cast: PublicUser[] }) {
  if (!cast.length) return null;
  return (
    <div className="mt-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">Pemeran</p>
      <div className="-mx-1 mt-2 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cast.map((u) => (
          <Link key={u.id} href={`/u/${u.id}`} aria-label={`Profil ${u.name}`} className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5">
            <span className="block rounded-full border-2 border-white/30 p-[3px] transition group-hover:border-white group-active:scale-95">
              <Avatar user={u} size={52} />
            </span>
            <span className="w-full truncate text-center text-[12px] font-semibold text-white/80">{u.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
