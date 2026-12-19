import { Lock, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChatTabs } from '@/components/ChatTabs';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getDetail } from '@/lib/siswa';
import { listChats } from '@/lib/social';
import { HANGOUTS, syncHangouts, type Gender } from '@/lib/tongkrongan';

export const dynamic = 'force-dynamic';

export default async function TongkronganPage() {
  const me = await requireMe('/tongkrongan');
  if (me.role === 'guest') redirect('/');
  await syncHangouts();
  const [{ gender }, chats] = await Promise.all([getDetail(me.id), listChats(me.id)]);

  return (
    <>
      <Header title="Pesan" />
      <ChatTabs active="tongkrongan" />
      <div className="space-y-3 p-4">
        <p className="px-1 text-sm text-white/55">
          Ruang ngobrol khusus. Cowo hanya bisa masuk Tongkrongan Cowo, cewe hanya Tongkrongan Cewe.
        </p>
        {!gender && (
          <p role="status" className="glass rounded-2xl px-4 py-3 text-sm text-yellow-300">
            Jenis kelamin akunmu belum diisi admin, jadi kamu belum bisa masuk tongkrongan mana pun. Minta admin mengisinya.
          </p>
        )}
        {(Object.keys(HANGOUTS) as Gender[]).map((g) => {
          const h = HANGOUTS[g];
          const mine = gender === g;
          const chat = mine ? chats.find((c) => c.id === h.id) : null;
          const body = (
            <>
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full ${mine ? 'bg-white text-black' : 'bg-white/10 text-white/50'}`}>
                {mine ? <MessageCircle size={26} /> : <Lock size={24} />}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block text-lg">{h.name}</b>
                <span className="block truncate text-sm text-white/55">
                  {mine ? (chat ? `${chat.memberCount} anggota · ${chat.preview}` : 'Memuat…') : `Khusus ${h.label.toLowerCase()}`}
                </span>
              </span>
              {chat && chat.unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-xs font-extrabold text-black">{chat.unread}</span>}
            </>
          );
          return mine && chat ? (
            <Link key={g} href={`/chat/${h.id}`} className="liquid flex items-center gap-4 rounded-3xl p-4 hover:bg-white/5">{body}</Link>
          ) : (
            <div key={g} aria-disabled="true" className="liquid flex items-center gap-4 rounded-3xl p-4 opacity-60">{body}</div>
          );
        })}
      </div>
    </>
  );
}
