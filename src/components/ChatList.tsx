'use client';
import { MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readPrefs } from '@/lib/chatPrefs';
import { timeAgo } from '@/lib/format';
import type { ChatSummary } from '@/lib/social';
import { Avatar } from './Avatar';
import { GroupAvatar } from './GroupAvatar';
import { UserName } from './UserName';

export function ChatList({ initial }: { initial: ChatSummary[] }) {
  const [chats, setChats] = useState(initial);

  // Nama chat buatanmu (tersimpan di perangkat).
  const [nicks, setNicks] = useState<Record<string, string | undefined>>({});
  useEffect(() => setNicks(Object.fromEntries(chats.map((c) => [c.id, readPrefs(c.id).nick]))), [chats]);

  // Segarkan tiap beberapa detik supaya pesan baru dan badge belum-dibaca muncul sendiri.
  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch('/api/chats', { cache: 'no-store' }).catch(() => null);
      if (res?.ok && !stop) setChats((await res.json()).chats);
    };
    const t = setInterval(load, 4000);
    document.addEventListener('visibilitychange', load);
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', load); };
  }, []);

  if (!chats.length) {
    return (
      <div className="flex flex-col items-center px-8 py-20 text-center text-white/50">
        <MessageCircle size={30} className="mb-3" />
        <p className="font-semibold text-white/70">Belum ada percakapan</p>
        <p className="mt-1 text-sm">Tap tombol + di atas, atau tombol Pesan di profil teman, untuk mulai ngobrol atau bikin grup.</p>
      </div>
    );
  }

  return (
    <>
      {chats.map((c) => (
        <Link key={c.id} href={`/chat/${c.id}`} className="flex items-center gap-3 border-b border-white/10 px-4 py-3 transition-colors hover:bg-white/[0.04]">
          <div className="relative shrink-0">
            {c.other ? <Avatar user={c.other} size={50} /> : <GroupAvatar size={50} avatar={c.avatar} />}
            {c.online && <span role="img" aria-label="online" className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-black bg-green-400" />}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex items-baseline gap-2">
              {c.other && !nicks[c.id]
                ? <UserName user={c.other} className={`flex-1 ${c.unread ? 'font-extrabold' : 'font-bold'}`} />
                : <span className={`min-w-0 flex-1 truncate ${c.unread ? 'font-extrabold' : 'font-bold'}`}>{nicks[c.id] || c.title}</span>}
              <span className="shrink-0 text-[13px] text-white/45" suppressHydrationWarning>{timeAgo(c.lastAt)}</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <p className={`min-w-0 flex-1 truncate text-[14px] ${c.typing ? 'text-green-400' : c.unread ? 'font-semibold text-white' : 'text-white/50'}`}>{c.typing ?? c.preview}</p>
              {c.unread > 0 && (
                <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-white px-1.5 text-[11px] font-extrabold text-black">
                  {c.unread > 99 ? '99+' : c.unread}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </>
  );
}
