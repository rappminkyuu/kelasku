'use client';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { handleOf } from '@/lib/format';
import type { PublicUser } from '@/lib/types';
import type { StudentDetail } from '@/lib/siswa';
import { PresenceAvatar, PresenceText } from './PresenceDot';
import { FollowButton } from './FollowButton';
import { UserName } from './UserName';

export function FriendList({
  users, meId, canFollow, followingIds, details = null,
}: { users: PublicUser[]; meId: string; canFollow: boolean; followingIds: string[]; details?: Record<string, StudentDetail> | null }) {
  const [q, setQ] = useState('');
  const following = new Set(followingIds);
  const term = q.trim().toLowerCase().replace(/^@/, '');
  const list = users.filter((u) => !term || u.name.toLowerCase().includes(term) || handleOf(u).slice(1).includes(term));

  return (
    <>
      <div className="relative border-b border-white/10 p-4">
        <Search size={16} className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 text-white/40" />
        <input className="input !pl-10" placeholder="Cari nama atau @username" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari teman" />
      </div>
      {list.length === 0 && <p className="px-8 py-14 text-center text-white/50">Tidak ada yang cocok dengan “{q}”.</p>}
      {list.map((u) => (
        <div key={u.id} className="flex items-center gap-3 border-b border-white/10 px-4 py-3 hover:bg-white/5">
          <Link href={u.id === meId ? '/profile' : `/u/${u.id}`} className="flex min-w-0 flex-1 items-start gap-3">
            <PresenceAvatar user={u} size={44} />
            <div className="min-w-0 leading-tight">
              <UserName user={u} className="font-bold" />
              <p className="text-[15px] text-white/50">{handleOf(u)}</p>
              {u.id !== meId && <PresenceText userId={u.id} className="block text-[13px]" />}
              {details?.[u.id]?.birthDate && (
                <p className="text-sm text-white/40">{[details[u.id].birthPlace, details[u.id].birthDate].filter(Boolean).join(', ')}</p>
              )}
              {u.bio && <p className="mt-1 line-clamp-2 text-[15px]">{u.bio}</p>}
            </div>
          </Link>
          {canFollow && u.id !== meId && <FollowButton userId={u.id} following={following.has(u.id)} size="sm" />}
        </div>
      ))}
    </>
  );
}
