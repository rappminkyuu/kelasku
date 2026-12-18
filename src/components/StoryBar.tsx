import { Archive, Plus } from 'lucide-react';
import Link from 'next/link';
import type { StoryRing } from '@/lib/stories';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

function Ring({ children, seen }: { children: React.ReactNode; seen: boolean }) {
  return (
    <span className={`block rounded-full p-[3px] ${seen ? 'bg-white/20' : 'bg-gradient-to-tr from-white to-white/40'}`}>
      <span className="block rounded-full border-2 border-black">{children}</span>
    </span>
  );
}

export function StoryBar({ me, rings }: { me: PublicUser; rings: StoryRing[] }) {
  const canPost = me.role !== 'guest';
  const mine = rings.find((r) => r.isMe);
  const others = rings.filter((r) => !r.isMe);
  if (!canPost && !others.length) return null;
  const label = 'mt-1.5 block w-[68px] truncate text-center text-[12px] text-white/70';

  return (
    <div className="flex gap-3 overflow-x-auto border-b border-white/10 px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {canPost && (
        <div className="relative shrink-0">
          <Link href={mine ? `/story/${me.id}` : '/story/new'} aria-label={mine ? 'Lihat ceritamu' : 'Buat cerita'}>
            {mine ? <Ring seen={false}><Avatar user={me} size={58} /></Ring> : <span className="block p-[3px]"><Avatar user={me} size={64} /></span>}
            <span className={label}>Ceritamu</span>
          </Link>
          <Link href="/story/new" aria-label="Tambah cerita" className="absolute right-0 top-[42px] grid h-6 w-6 place-items-center rounded-full border-2 border-black bg-white text-black">
            <Plus size={14} strokeWidth={3} />
          </Link>
        </div>
      )}
      {others.map((r) => (
        <Link key={r.user.id} href={`/story/${r.user.id}`} className="shrink-0" aria-label={`Cerita ${r.user.name}`}>
          <Ring seen={r.allSeen}><Avatar user={r.user} size={58} /></Ring>
          <span className={label}>{r.user.name.split(' ')[0]}</span>
        </Link>
      ))}
      {canPost && (
        <Link href="/story/archive" className="shrink-0" aria-label="Arsip cerita">
          <span className="grid h-16 w-16 place-items-center rounded-full border border-white/20 text-white/70"><Archive size={24} /></span>
          <span className={label}>Arsip</span>
        </Link>
      )}
    </div>
  );
}
