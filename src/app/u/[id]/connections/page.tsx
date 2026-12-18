import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { FollowButton } from '@/components/FollowButton';
import { Header } from '@/components/Header';
import { UserName } from '@/components/UserName';
import { requireMe } from '@/lib/auth';
import { handleOf } from '@/lib/format';
import { getUser } from '@/lib/queries';
import { listConnections, profileStats } from '@/lib/social';

export default async function ConnectionsPage({
  params, searchParams,
}: { params: { id: string }; searchParams: { tab?: string } }) {
  const me = await requireMe(`/u/${params.id}/connections`);
  const user = await getUser(params.id);
  if (!user) notFound();
  const tab = searchParams.tab === 'following' ? 'following' : 'followers';
  const [rows, stats] = await Promise.all([listConnections(me.id, user.id, tab), profileStats(me.id, user.id)]);
  const canFollow = me.role !== 'guest';

  const tabs = [
    { key: 'following', label: `${stats.following} Mengikuti` },
    { key: 'followers', label: `${stats.followers} Pengikut` },
  ] as const;

  return (
    <>
      <Header title={user.name} back badge={user.role === 'admin'} />
      <div role="tablist" className="sticky top-14 z-20 flex border-b border-white/10 bg-black/60 backdrop-blur-xl">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/u/${user.id}/connections?tab=${t.key}`}
            replace
            role="tab"
            aria-selected={tab === t.key}
            className={`relative flex-1 py-3.5 text-center text-[15px] font-bold transition-colors hover:bg-white/5 ${tab === t.key ? 'text-white' : 'text-white/45'}`}
          >
            <span className="relative">
              {t.label}
              {tab === t.key && <span className="absolute -bottom-3.5 left-0 right-0 h-1 rounded-full bg-white" />}
            </span>
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="px-8 py-16 text-center font-semibold text-white/60">
          {tab === 'followers' ? `${user.id === me.id ? 'Kamu' : user.name} belum punya pengikut.` : `${user.id === me.id ? 'Kamu' : user.name} belum mengikuti siapa pun.`}
        </p>
      ) : (
        rows.map((u) => (
          <div key={u.id} className="flex items-center gap-3 border-b border-white/10 px-4 py-3 hover:bg-white/[0.03]">
            <Link href={u.isMe ? '/profile' : `/u/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar user={u} size={44} />
              <div className="min-w-0 leading-tight">
                <UserName user={u} className="font-bold" />
                <p className="truncate text-[15px] text-white/50">{handleOf(u.name)}</p>
              </div>
            </Link>
            {canFollow && !u.isMe && <FollowButton userId={u.id} following={u.following} size="sm" />}
          </div>
        ))
      )}
    </>
  );
}
