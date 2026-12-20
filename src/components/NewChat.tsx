'use client';
import { Check, Search, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { handleOf } from '@/lib/format';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { PresenceAvatar } from './PresenceDot';
import { TabBar } from './TabBar';
import { UserName } from './UserName';

type Tab = 'dm' | 'group';

export function NewChat({ users }: { users: PublicUser[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('dm');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const list = users.filter((u) => u.name.toLowerCase().includes(q.trim().toLowerCase()));

  async function create(body: object) {
    setBusy(true);
    setError('');
    const res = await fetch('/api/chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (res?.ok) {
      router.replace(`/chat/${(await res.json()).id}`);
    } else {
      setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal membuat percakapan');
      setBusy(false);
    }
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <>
      <TabBar<Tab>
        tabs={[{ key: 'dm', label: 'Pesan pribadi' }, { key: 'group', label: 'Grup baru' }]}
        value={tab}
        onChange={(t) => { setTab(t); setError(''); }}
        className="sticky top-14 z-20 bg-black/60 backdrop-blur-xl"
      />

      {tab === 'group' && (
        <div className="space-y-3 border-b border-white/10 p-4">
          <input className="input" placeholder="Nama grup" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nama grup" />
          {picked.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {picked.map((id) => {
                const u = users.find((x) => x.id === id);
                return u && (
                  <button key={id} onClick={() => toggle(id)} className="rise flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm hover:bg-white/15">
                    <Avatar user={u} size={22} /> {u.name.split(' ')[0]} <span className="text-white/40">×</span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            className="btn btn-primary w-full"
            disabled={busy || !name.trim() || picked.length < 1}
            onClick={() => create({ kind: 'group', name, memberIds: picked })}
          >
            <Users size={16} /> {busy ? 'Membuat…' : `Buat grup${picked.length ? ` (${picked.length + 1} anggota)` : ''}`}
          </button>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        </div>
      )}

      <div className="relative border-b border-white/10 p-4">
        <Search size={16} className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 text-white/40" />
        <input className="input !pl-10" placeholder="Cari teman" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari teman" />
      </div>

      {tab === 'dm' && error && <p className="px-4 pt-3 text-sm text-red-400" role="alert">{error}</p>}

      {list.length === 0 && <p className="px-8 py-12 text-center text-white/50">Tidak ada teman yang cocok.</p>}
      {list.map((u) => {
        const on = picked.includes(u.id);
        return (
          <button
            key={u.id}
            disabled={busy}
            onClick={() => (tab === 'dm' ? create({ kind: 'dm', userId: u.id }) : toggle(u.id))}
            className="flex w-full items-center gap-3 border-b border-white/10 px-4 py-3 text-left transition-colors hover:bg-white/5 disabled:opacity-50"
          >
            <PresenceAvatar user={u} size={44} />
            <div className="min-w-0 flex-1 leading-tight">
              <UserName user={u} className="font-bold" />
              <p className="truncate text-[15px] text-white/50">{handleOf(u)}</p>
            </div>
            {tab === 'group' && (
              <span className={`grid h-6 w-6 place-items-center rounded-full border-2 transition ${on ? 'border-white bg-white text-black' : 'border-white/30'}`}>
                {on && <Check size={14} strokeWidth={3} className="pop" />}
              </span>
            )}
          </button>
        );
      })}
    </>
  );
}
