'use client';
import { Camera, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { shrinkImage } from '@/lib/image';
import { mediaUrl } from '@/lib/media';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

type Msg = { ok: boolean; text: string } | null;

const Notice = ({ msg }: { msg: Msg }) =>
  msg ? <p className={`text-sm ${msg.ok ? 'text-white/70' : 'text-red-400'}`} role="status">{msg.text}</p> : null;

function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

export function EditProfile({ me, onSaved }: { me: PublicUser; onSaved?: () => void }) {
  const router = useRouter();
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username ?? '');
  const [bio, setBio] = useState(me.bio);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const avatarPreview = usePreview(avatarFile);
  const coverPreview = usePreview(coverFile);

  const coverSrc = removeCover ? null : coverPreview ?? (me.cover ? mediaUrl(me.cover) : null);
  const hasAvatar = !removeAvatar && (avatarPreview || me.avatar);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const form = new FormData();
    form.set('name', name);
    form.set('username', username);
    form.set('bio', bio);
    if (avatarFile) form.set('avatar', await shrinkImage(avatarFile, 640));
    if (coverFile) form.set('cover', await shrinkImage(coverFile, 1600));
    if (removeAvatar) form.set('removeAvatar', '1');
    if (removeCover) form.set('removeCover', '1');
    const res = await fetch('/api/profile', { method: 'PATCH', body: form });
    setBusy(false);
    if (res.ok) {
      setAvatarFile(null); setCoverFile(null);
      setRemoveAvatar(false); setRemoveCover(false);
      setMsg({ ok: true, text: 'Profil disimpan.' });
      router.refresh();
      onSaved?.();
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal menyimpan' });
    }
  }

  const round = 'grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur transition hover:bg-black/80';

  return (
    <form onSubmit={submit} className="pb-4">
      <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => { setCoverFile(e.target.files?.[0] ?? null); setRemoveCover(false); e.target.value = ''; }} />
      <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => { setAvatarFile(e.target.files?.[0] ?? null); setRemoveAvatar(false); e.target.value = ''; }} />

      <div className="relative mt-3 aspect-[3/1] w-full overflow-hidden">
        <div
          className="h-full w-full bg-gradient-to-br from-white/20 via-white/5 to-transparent"
          style={{
            maskImage: 'linear-gradient(to bottom, #000 35%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 35%, transparent 100%)',
          }}
        >
          {coverSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverSrc} alt="Pratinjau sampul" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/30">
          <button type="button" onClick={() => coverInput.current?.click()} aria-label="Ganti foto sampul" title="Ganti foto sampul" className={round}><Camera size={18} /></button>
          {coverSrc && (
            <button type="button" onClick={() => { setCoverFile(null); setRemoveCover(true); }} aria-label="Hapus foto sampul" title="Hapus foto sampul" className={round}><X size={18} /></button>
          )}
        </div>
      </div>

      <div className="px-4">
        <div className="-mt-10 flex items-end gap-3">
          <div className="relative rounded-full border-4 border-black">
            {avatarPreview && !removeAvatar
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={avatarPreview} alt="Pratinjau foto profil" className="h-20 w-20 rounded-full object-cover" />
              : <Avatar user={{ name, avatar: removeAvatar ? null : me.avatar }} size={80} />}
            <button type="button" onClick={() => avatarInput.current?.click()} aria-label="Ganti foto profil" title="Ganti foto profil" className="absolute inset-0 grid place-items-center rounded-full bg-black/45 transition hover:bg-black/60">
              <Camera size={20} />
            </button>
          </div>
          {hasAvatar && (
            <button type="button" onClick={() => { setAvatarFile(null); setRemoveAvatar(true); }} className="mb-1 text-sm font-semibold text-white/60 hover:text-red-400">
              Hapus foto profil
            </button>
          )}
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm text-white/60">Nama</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-white/60">Username</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40">@</span>
              <input className="input !pl-9" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))} maxLength={20} minLength={3} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="username" required />
            </div>
            <span className="mt-1 block text-xs text-white/40">3–20 karakter: huruf kecil, angka, titik, atau _. Beda dari nama.</span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-white/60">Bio</span>
            <textarea className="input resize-none" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
          </label>
          <div className="flex items-center gap-3">
            <button className="btn btn-primary" disabled={busy || !name.trim() || username.length < 3}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
            <Notice msg={msg} />
          </div>
        </div>
      </div>
    </form>
  );
}

export function ChangePin() {
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (newPin.length < 4) return setMsg({ ok: false, text: 'PIN baru minimal 4 angka.' });
    if (newPin !== again) return setMsg({ ok: false, text: 'Konfirmasi PIN tidak sama.' });
    setBusy(true);
    const res = await fetch('/api/profile/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPin, newPin }),
    });
    setBusy(false);
    if (res.ok) {
      setOldPin(''); setNewPin(''); setAgain('');
      setMsg({ ok: true, text: 'PIN berhasil diubah. Pakai PIN baru saat login berikutnya.' });
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal mengubah PIN' });
    }
  }

  const field = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <label className="block">
      <span className="mb-1 block text-sm text-white/60">{label}</span>
      <input className="input tracking-[0.4em]" type="password" inputMode="numeric" autoComplete={auto} value={value} onChange={(e) => set(digits(e.target.value))} maxLength={8} required />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-4 p-4">
      <p className="text-sm text-white/60">PIN terdiri dari 4–8 angka. Admin tidak bisa melihat PIN-mu, hanya bisa meresetnya.</p>
      {field('PIN lama', oldPin, setOldPin, 'current-password')}
      {field('PIN baru', newPin, setNewPin, 'new-password')}
      {field('Ulangi PIN baru', again, setAgain, 'new-password')}
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={busy || !oldPin || !newPin || !again}>{busy ? 'Menyimpan…' : 'Ubah PIN'}</button>
        <Notice msg={msg} />
      </div>
    </form>
  );
}