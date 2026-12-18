import { Megaphone } from 'lucide-react';
import Link from 'next/link';
import type { ChannelSummary } from '@/lib/channels';
import { timeAgo } from '@/lib/format';
import { ChannelAvatar } from './ChannelAvatar';

function Row({ c }: { c: ChannelSummary }) {
  return (
    <Link href={`/saluran/${c.id}`} className="flex items-center gap-3 border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.04]">
      <ChannelAvatar size={50} avatar={c.avatar} />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate font-bold">{c.name}</span>
          {c.role && <span className="shrink-0 text-[13px] text-white/45" suppressHydrationWarning>{timeAgo(c.lastAt)}</span>}
        </div>
        <p className="mt-1 truncate text-[14px] text-white/50">
          {c.role ? c.preview : `${c.members} pengikut${c.description ? ` · ${c.description}` : ''}`}
        </p>
      </div>
      {c.role === 'admin' && <span className="shrink-0 rounded-full border border-white/20 px-2 py-0.5 text-[11px] font-bold text-white/70">Admin</span>}
      {!c.role && <span className="btn btn-ghost shrink-0 !px-3.5 !py-1.5 !text-[13px]">Lihat</span>}
    </Link>
  );
}

export function ChannelList({ channels }: { channels: ChannelSummary[] }) {
  const mine = channels.filter((c) => c.role);
  const others = channels.filter((c) => !c.role);
  if (!channels.length) {
    return (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
        <Megaphone size={30} className="mb-3" />
        <p className="font-semibold text-white/70">Belum ada saluran</p>
        <p className="mt-1 text-sm">Tap tombol + di atas untuk membuat saluran pertama.</p>
      </div>
    );
  }
  return (
    <>
      {mine.length > 0 && <h2 className="px-4 pb-1 pt-4 text-sm font-bold text-white/50">Saluranmu</h2>}
      {mine.map((c) => <Row key={c.id} c={c} />)}
      {others.length > 0 && <h2 className="px-4 pb-1 pt-4 text-sm font-bold text-white/50">Saluran lain</h2>}
      {others.map((c) => <Row key={c.id} c={c} />)}
    </>
  );
}
