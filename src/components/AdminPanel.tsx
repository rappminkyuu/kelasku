'use client';
import { confirmBox } from '@/lib/dialog';
import { Camera, Dices, Pencil, Search, Trash2, UserPlus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { handleOf } from '@/lib/format';
import { shrinkImage } from '@/lib/image';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { UserName } from './UserName';

interface Stats { students: number; posts: number; comments: number }

export function AdminPanel({ users, meId, stats }: { users: PublicUser[]; meId: string; stats: Stats }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [resetPin, setResetPin] = useState('');
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!photo) return setPhotoUrl(null);
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);
  const random = () => String(Math.floor(1000 + Math.random() * 9000));

  async function call(url: string, method: string, body?: object, okText = 'Berhasil') {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) {
      setMsg({ ok: true, text: okText });
      router.refresh();
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal' });
    }
    return res.ok;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const form = new FormData();
    form.set('name', name);
    form.set('pin', pin);
    form.set('role', isAdmin ? 'admin' : 'student');
    if (photo) form.set('avatar', await shrinkImage(photo, 640));
    const res = await fetch('/api/admin/users', { method: 'POST', body: form });
    setCreating(false);
    if (res.ok) {
      setMsg({ ok: true, text: `Akun ${name} dibuat. PIN awalnya ${pin}.` });
      setName(''); setPin(''); setIsAdmin(false); setPhoto(null);
      router.refresh();
    } else {
      setMsg({ ok: false, text: (await res.json().catch(() => ({}))).error ?? 'Gagal membuat akun' });
    }
  }

  async function reset(id: string, who: string) {
    const done = await call(`/api/admin/users/${id}`, 'PATCH', { pin: resetPin }, `PIN ${who} direset ke ${resetPin}.`);
    if (done) { setEditing(null); setResetPin(''); }
  }

  async function rename(u: PublicUser) {
    const done = await call(`/api/admin/users/${u.id}`, 'PATCH', { name: newName }, `Nama ${u.name} diganti jadi ${newName.trim()}.`);
    if (done) { setEditing(null); setNewName(''); }
  }

  async function changeUsername(u: PublicUser) {
    const done = await call(`/api/admin/users/${u.id}`, 'PATCH', { username: newUsername }, `Username ${u.name} diganti jadi @${newUsername.trim().replace(/^@/, '').toLowerCase()}.`);
    if (done) { setEditing(null); setNewUsername(''); }
  }

  async function remove(u: PublicUser) {
    if (!(await confirmBox(`Hapus akun ${u.name}? Semua postingan dan komentarnya ikut terhapus.`))) return;
    await call(`/api/admin/users/${u.id}`, 'DELETE', undefined, `Akun ${u.name} dihapus.`);
  }

  const shown = users.filter((u) => u.name.toLowerCase().includes(q.toLowerCase()));
  const tiles: [number, string][] = [[stats.students, 'Siswa'], [stats.posts, 'Postingan'], [stats.comments, 'Balasan']];

  return (
    <div className="space-y-4 p-4">
      <div className="grid grid-cols-3 gap-3">
        {tiles.map(([n, label]) => (
          <div key={label} className="glass rounded-2xl px-3 py-3 text-center">
            <p className="text-2xl font-extrabold leading-none">{n}</p>
            <p className="mt-1 text-xs text-white/55">{label}</p>
          </div>
        ))}
      </div>

      {msg && (
        <p role="status" className={`glass rounded-2xl px-4 py-3 text-sm ${msg.ok ? 'text-white' : 'text-red-400'}`}>{msg.text}</p>
      )}

      <form onSubmit={add} className="glass space-y-3 rounded-2xl p-4">
        <h2 className="flex items-center gap-2 font-bold"><UserPlus size={18} /> Tambah akun</h2>
        <div className="flex items-center gap-3">
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => { setPhoto(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          <button type="button" onClick={() => photoInput.current?.click()} aria-label="Pilih foto akun" className="group relative shrink-0 rounded-full">
            {photoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photoUrl} alt="Pratinjau foto akun" className="h-16 w-16 rounded-full object-cover" />
              : <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 text-xl font-bold">{name.trim().charAt(0).toUpperCase() || <Camera size={22} />}</span>}
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Camera size={20} /></span>
          </button>
          <div className="text-sm text-white/55">
            <p>Foto akun (opsional). Muncul otomatis di layar login dan profil.</p>
            {photo && (
              <button type="button" onClick={() => setPhoto(null)} className="mt-1 inline-flex items-center gap-1 font-semibold text-white/70 hover:text-red-400">
                <X size={14} /> Hapus foto
              </button>
            )}
          </div>
        </div>
        <input className="input" placeholder="Nama" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        <div className="flex gap-2">
          <input className="input tracking-[0.3em]" placeholder="PIN awal (4–8 angka)" inputMode="numeric" value={pin} onChange={(e) => setPin(digits(e.target.value))} required />
          <button type="button" className="btn btn-ghost !px-4" onClick={() => setPin(random())} aria-label="Acak PIN"><Dices size={18} /></button>
        </div>
        <label className="flex items-center gap-2 text-sm text-white/70">
          <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} className="h-4 w-4 accent-white" />
          Jadikan admin (dapat centang biru)
        </label>
        <button className="btn btn-primary w-full" disabled={creating || !name.trim() || pin.length < 4}>{creating ? 'Membuat…' : 'Buat akun'}</button>
      </form>

      <section className="glass overflow-hidden rounded-2xl">
        <div className="space-y-3 border-b border-white/10 p-4">
          <h2 className="font-bold">Semua akun ({users.length})</h2>
          <p className="text-sm text-white/50">PIN tersimpan terenkripsi, jadi tidak bisa dilihat. Klik ikon pensil untuk ganti nama akun atau reset PIN (berlaku juga untuk admin). Kalau siswa lupa PIN, reset di sini lalu minta dia menggantinya sendiri di Profil.</p>
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input className="input !rounded-full !py-2.5 !pl-10" placeholder="Cari akun" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {shown.length === 0 && <p className="p-6 text-center text-sm text-white/50">Tidak ada akun yang cocok.</p>}
        {shown.map((u) => (
          <div key={u.id} className="border-b border-white/10 px-4 py-3 last:border-b-0">
            <div className="flex items-center gap-3">
              <Avatar user={u} size={42} />
              <div className="min-w-0 flex-1 leading-tight">
                <UserName user={u} className="font-bold" />
                <p className="truncate text-sm text-white/50">{handleOf(u)} · {u.role === 'admin' ? 'Admin' : 'Siswa'}</p>
              </div>
              <button
                className="grid h-9 w-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                onClick={() => { setEditing(editing === u.id ? null : u.id); setResetPin(''); setNewName(u.name); setNewUsername(u.username ?? ''); }}
                aria-label={`Ubah nama / reset PIN ${u.name}`}
                aria-expanded={editing === u.id}
              >
                <Pencil size={17} />
              </button>
              {u.id !== meId && (
                <button className="grid h-9 w-9 place-items-center rounded-full text-white/60 hover:bg-red-500/10 hover:text-red-400" onClick={() => remove(u)} aria-label={`Hapus ${u.name}`}>
                  <Trash2 size={17} />
                </button>
              )}
            </div>
            {editing === u.id && (
              <div className="mt-3 space-y-2">
              <div className="flex gap-2">
                <input className="input" placeholder="Nama baru" maxLength={40} value={newName} onChange={(e) => setNewName(e.target.value)} />
                <button className="btn btn-primary" disabled={!newName.trim() || newName.trim() === u.name} onClick={() => rename(u)}>Ganti</button>
              </div>
              <div className="flex gap-2">
                <input className="input" placeholder="Username baru" maxLength={20} autoCapitalize="none" value={newUsername} onChange={(e) => setNewUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.@]/g, ''))} />
                <button className="btn btn-primary" disabled={newUsername.replace(/^@/, '').length < 3 || newUsername.replace(/^@/, '') === (u.username ?? '')} onClick={() => changeUsername(u)}>Ganti</button>
              </div>
              <div className="flex gap-2">
                <input className="input tracking-[0.3em]" placeholder="PIN baru" inputMode="numeric" value={resetPin} onChange={(e) => setResetPin(digits(e.target.value))} autoFocus />
                <button type="button" className="btn btn-ghost !px-4" onClick={() => setResetPin(random())} aria-label="Acak PIN"><Dices size={18} /></button>
                <button className="btn btn-primary" disabled={resetPin.length < 4} onClick={() => reset(u.id, u.name)}>Simpan</button>
              </div>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}