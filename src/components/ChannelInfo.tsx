'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, LogOut, Pencil, Share2, ShieldPlus, Trash2, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChannelInfo as Info } from '@/lib/channels';
import { copyText } from '@/lib/clipboard';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { AvatarEditor } from './AvatarEditor';
import { ChannelAvatar } from './ChannelAvatar';
import { UserName } from './UserName';

type Pick = 'invite' | 'invite_admin' | null;

export function ChannelInfoSheet({
  channel, appAdmin, onClose, onChanged, onGone,
}: { channel: Info; appAdmin: boolean; onClose: () => void; onChanged: () => void; onGone: () => void }) {
  const admin = channel.role === 'admin';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(channel.name);
  const [desc, setDesc] = useState(channel.description);
  const [picking, setPicking] = useState<Pick>(null);
  const [all, setAll] = useState<PublicUser[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (picking && !all) fetch('/api/users').then((r) => r.json()).then(setAll).catch(() => setAll([]));
  }, [picking, all]);

  async function act(body: object): Promise<boolean> {
    setBusy(true);
    setError('');
    const res = await fetch(`/api/channels/${channel.id}`, {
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

  async function share() {
    const url = `${location.origin}/saluran/${channel.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: channel.name, url }); return; }
    } catch { return; /* dibatalkan */ }
    if (await copyText(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  }

  async function remove() {
    if (!(await confirmBox('Hapus saluran ini beserta semua pesannya? Tidak bisa dikembalikan.'))) return;
    const res = await fetch(`/api/channels/${channel.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) onGone();
    else setError('Gagal menghapus saluran');
  }

  const roleById = new Map((channel.roster ?? []).map((m) => [m.user.id, m.role]));
  const candidates = (all ?? []).filter((u) => (picking === 'invite_admin' ? roleById.get(u.id) !== 'admin' : !roleById.has(u.id)));
  const admins = (channel.roster ?? []).filter((m) => m.role === 'admin');

  return (
    <div className="absolute inset-0 z-10 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Info saluran">
      <button aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div className="rise glass relative flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl !bg-neutral-950/95 sm:rounded-3xl">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-lg font-extrabold">Info saluran</h2>
          <button onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5">
          <div className="flex flex-col items-center pt-3 text-center">
            {admin ? (
              <AvatarEditor label="Ganti foto saluran" hasPhoto={!!channel.avatar} save={(key) => act({ op: 'avatar', avatar: key })}>
                <ChannelAvatar size={72} avatar={channel.avatar} />
              </AvatarEditor>
            ) : (
              <ChannelAvatar size={72} avatar={channel.avatar} />
            )}
            {editing ? (
              <form
                className="mt-3 w-full max-w-xs space-y-2"
                onSubmit={async (e) => { e.preventDefault(); if (await act({ op: 'edit', name, description: desc })) setEditing(false); }}
              >
                <input className="input !py-2" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Nama saluran" />
                <textarea className="input resize-none !py-2" rows={3} value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} aria-label="Deskripsi saluran" placeholder="Deskripsi" />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-ghost flex-1 !py-2" onClick={() => setEditing(false)}>Batal</button>
                  <button className="btn btn-primary flex-1 !py-2" disabled={busy || !name.trim()}><Check size={16} /> Simpan</button>
                </div>
              </form>
            ) : (
              <>
                <h3 className="mt-3 flex items-center gap-2 text-xl font-extrabold">
                  {channel.name}
                  {admin && (
                    <button onClick={() => { setName(channel.name); setDesc(channel.description); setEditing(true); }} aria-label="Ubah nama dan deskripsi" className="grid h-7 w-7 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                      <Pencil size={14} />
                    </button>
                  )}
                </h3>
                <p className="text-sm text-white/50">{channel.members} pengikut</p>
                {channel.description && <p className="mt-3 max-w-sm whitespace-pre-wrap break-words text-[15px] text-white/80">{channel.description}</p>}
              </>
            )}
          </div>

          <button onClick={share} className="btn btn-ghost mt-5 w-full">
            {copied ? <><Check size={16} /> Tautan disalin</> : <><Share2 size={16} /> Bagikan saluran</>}
          </button>

          {error && <p className="mt-3 text-center text-sm text-red-400" role="alert">{error}</p>}

          {admin && (
            <>
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[13px] leading-relaxed text-white/55">
                Pesan saluran anonim: nama pengirim tidak ditampilkan dan tidak disimpan. Daftar admin hanya terlihat oleh admin.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button onClick={() => { setPicking(picking === 'invite' ? null : 'invite'); setPicked([]); }} className={`btn ${picking === 'invite' ? 'btn-primary' : 'btn-ghost'} !px-3 !py-2 !text-[13px]`}>
                  <UserPlus size={15} /> Undang pengikut
                </button>
                <button onClick={() => { setPicking(picking === 'invite_admin' ? null : 'invite_admin'); setPicked([]); }} className={`btn ${picking === 'invite_admin' ? 'btn-primary' : 'btn-ghost'} !px-3 !py-2 !text-[13px]`}>
                  <ShieldPlus size={15} /> Undang admin
                </button>
              </div>

              {picking && (
                <div className="rise mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
                  {all === null && <p className="p-3 text-sm text-white/50">Memuat…</p>}
                  {all !== null && candidates.length === 0 && <p className="p-3 text-sm text-white/50">Tidak ada lagi yang bisa diundang.</p>}
                  <div className="max-h-48 overflow-y-auto">
                    {candidates.map((u) => {
                      const on = picked.includes(u.id);
                      return (
                        <button key={u.id} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== u.id) : [...p, u.id]))} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5">
                          <Avatar user={u} size={34} />
                          <UserName user={u} className="flex-1 text-[15px] font-semibold" />
                          {roleById.get(u.id) === 'follower' && <span className="text-[12px] text-white/40">pengikut</span>}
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
                      onClick={async () => { if (await act({ op: picking, userIds: picked })) { setPicking(null); setPicked([]); setAll(null); } }}
                    >
                      {picking === 'invite_admin' ? `Jadikan ${picked.length} orang admin` : `Undang ${picked.length} orang`}
                    </button>
                  )}
                </div>
              )}

              <h4 className="mt-5 text-sm font-bold text-white/60">Admin saluran ({admins.length})</h4>
              <ul className="mt-1">
                {admins.map((m) => (
                  <li key={m.user.id} className="flex items-center gap-3 py-2">
                    <Avatar user={m.user} size={36} />
                    <UserName user={m.user} className="font-semibold" />
                  </li>
                ))}
              </ul>
            </>
          )}

          {channel.role && (
            <button
              disabled={busy}
              onClick={async () => { if ((await confirmBox(admin ? 'Keluar sebagai admin dan berhenti mengikuti saluran ini?' : 'Berhenti mengikuti saluran ini?')) && (await act({ op: 'unfollow' }))) onGone(); }}
              className="btn btn-danger mt-5 w-full"
            >
              <LogOut size={16} /> {admin ? 'Keluar dari saluran' : 'Berhenti mengikuti'}
            </button>
          )}
          {(admin || appAdmin) && (
            <button onClick={remove} className="btn btn-danger mt-2 w-full"><Trash2 size={16} /> Hapus saluran</button>
          )}
        </div>
      </div>
    </div>
  );
}
