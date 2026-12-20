'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, LogOut, Pencil, UserMinus, UserPlus, VenetianMask, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { handleOf } from '@/lib/format';
import type { ChatInfo } from '@/lib/social';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { AvatarEditor } from './AvatarEditor';
import { GroupAvatar } from './GroupAvatar';
import { PresenceAvatar, PresenceText } from './PresenceDot';
import { UserName } from './UserName';

export function GroupInfo({
  chat, meId, onClose, onChanged, onLeft, onIdentity,
}: { chat: ChatInfo; meId: string; onClose: () => void; onChanged: () => void; onLeft: () => void; onIdentity?: () => void }) {
  const owner = chat.creatorId === meId && !chat.locked;
  const [name, setName] = useState(chat.title);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState<PublicUser[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (adding && !all) fetch('/api/users').then((r) => r.json()).then(setAll).catch(() => setAll([]));
  }, [adding, all]);

  async function act(body: object): Promise<boolean> {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/chats/${chat.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      onChanged();
      return true;
    }
    setError((await res?.json().catch(() => ({})))?.error ?? 'Gagal, coba lagi');
    return false;
  }

  const memberIds = new Set(chat.members.map((m) => m.id));
  const candidates = (all ?? []).filter((u) => !memberIds.has(u.id));

  return (
    <div className="absolute inset-0 z-10 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Info grup">
      <button aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="rise glass relative flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl !bg-neutral-950/95 sm:rounded-3xl">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-lg font-extrabold">Info grup</h2>
          <button onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5">
          <div className="flex flex-col items-center pt-3 text-center">
            {owner ? (
              <AvatarEditor label="Ganti foto grup" hasPhoto={!!chat.avatar} save={(key) => act({ op: 'avatar', avatar: key })}>
                <GroupAvatar size={72} avatar={chat.avatar} />
              </AvatarEditor>
            ) : (
              <GroupAvatar size={72} avatar={chat.avatar} />
            )}
            {editing ? (
              <form
                className="mt-3 flex w-full max-w-xs gap-2"
                onSubmit={async (e) => { e.preventDefault(); if (await act({ op: 'rename', name })) setEditing(false); }}
              >
                <input className="input !py-2" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Nama grup" />
                <button className="btn btn-primary !px-3" disabled={busy || !name.trim()} aria-label="Simpan nama"><Check size={16} /></button>
              </form>
            ) : (
              <h3 className="mt-3 flex items-center gap-2 text-xl font-extrabold">
                {chat.title}
                {owner && (
                  <button onClick={() => { setName(chat.title); setEditing(true); }} aria-label="Ganti nama grup" className="grid h-7 w-7 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                    <Pencil size={14} />
                  </button>
                )}
              </h3>
            )}
            <p className="text-sm text-white/50">{chat.members.length} anggota</p>
          </div>

          {error && <p className="mt-3 text-center text-sm text-red-400" role="alert">{error}</p>}

          {onIdentity && (
            <button
              type="button"
              onClick={onIdentity}
              className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-left hover:bg-white/[0.07]"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><VenetianMask size={19} /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-bold">Identitas Rahasia</span>
                <span className="block truncate text-[13px] text-white/50">{chat.myAlias ? `Nama samaranmu: ${chat.myAlias}` : 'Punya nama kedua khusus di grup ini'}</span>
              </span>
            </button>
          )}

          <div className="mt-5 flex items-center justify-between">
            <h4 className="text-sm font-bold text-white/60">Anggota</h4>
            {!chat.locked && (
              <button onClick={() => { setAdding((a) => !a); setPicked([]); }} className="flex items-center gap-1.5 text-sm font-bold hover:underline">
                <UserPlus size={15} /> {adding ? 'Batal' : 'Tambah'}
              </button>
            )}
          </div>

          {adding && (
            <div className="rise mt-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
              {all === null && <p className="p-3 text-sm text-white/50">Memuat…</p>}
              {all !== null && candidates.length === 0 && <p className="p-3 text-sm text-white/50">Semua teman sudah ada di grup ini.</p>}
              <div className="max-h-44 overflow-y-auto">
                {candidates.map((u) => {
                  const on = picked.includes(u.id);
                  return (
                    <button key={u.id} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== u.id) : [...p, u.id]))} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5">
                      <Avatar user={u} size={34} />
                      <UserName user={u} className="flex-1 text-[15px] font-semibold" />
                      <span className={`grid h-5 w-5 place-items-center rounded-full border-2 ${on ? 'border-white bg-white text-black' : 'border-white/30'}`}>
                        {on && <Check size={12} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {picked.length > 0 && (
                <button
                  className="btn btn-primary mt-2 w-full !py-2"
                  disabled={busy}
                  onClick={async () => { if (await act({ op: 'add', userIds: picked })) { setAdding(false); setPicked([]); setAll(null); } }}
                >
                  Tambahkan {picked.length} orang
                </button>
              )}
            </div>
          )}

          <ul className="mt-2">
            {chat.members.map((u) => (
              <li key={u.id} className="flex items-center gap-3 py-2">
                <Link href={u.id === meId ? '/profile' : `/u/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <PresenceAvatar user={u} size={40} />
                  <div className="min-w-0 leading-tight">
                    <UserName user={u} className="font-bold" />
                    <p className="truncate text-[13px] text-white/45">
                      {u.id === meId ? 'Kamu' : handleOf(u)}{u.id === chat.creatorId ? ' · pembuat grup' : ''}
                    </p>
                    {u.id !== meId && <PresenceText userId={u.id} className="block truncate text-[12px]" />}
                  </div>
                </Link>
                {owner && u.id !== meId && (
                  <button
                    disabled={busy}
                    onClick={async () => { if (await confirmBox(`Keluarkan ${u.name} dari grup?`)) void act({ op: 'remove', userId: u.id }); }}
                    aria-label={`Keluarkan ${u.name}`}
                    title="Keluarkan"
                    className="grid h-9 w-9 place-items-center rounded-full text-white/45 hover:bg-red-500/10 hover:text-red-400"
                  >
                    <UserMinus size={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {chat.locked
            ? <p className="mt-4 text-center text-sm text-white/45">Anggota tongkrongan diatur otomatis dari jenis kelamin akun.</p>
            : <button
            disabled={busy}
            onClick={async () => { if ((await confirmBox('Keluar dari grup ini?')) && (await act({ op: 'leave' }))) onLeft(); }}
            className="btn btn-danger mt-4 w-full"
          >
            <LogOut size={16} /> Keluar dari grup
          </button>}
        </div>
      </div>
    </div>
  );
}
