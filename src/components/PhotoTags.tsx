'use client';
import { Plus, UserPlus, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

/** Nama acara dan orang yang ditandai pada satu foto Galeri. */
export function PhotoTags({ filmId, album, albums, tags, users, meId, isAdmin, canEdit }: {
  filmId: string; album: string; albums: string[]; tags: { user: PublicUser; by: string }[]; users: PublicUser[];
  meId: string; isAdmin: boolean; canEdit: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(album);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');

  async function send(body: object) {
    setNote('');
    const res = await fetch(`/api/galeri/${filmId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) return setNote('Gagal menyimpan. Coba lagi.');
    router.refresh();
  }

  const tagged = new Set(tags.map((t) => t.user.id));
  const choices = users.filter((u) => !tagged.has(u.id) && u.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);

  return (
    <section className="space-y-3 border-b border-white/10 p-4">
      {isAdmin ? (
        <form onSubmit={(e) => { e.preventDefault(); void send({ album: name }); }} className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} list="albums" maxLength={40} placeholder="Nama acara (mis. Class meeting)" aria-label="Nama acara" className="input min-w-0 flex-1 !py-2" />
          <datalist id="albums">{albums.map((a) => <option key={a} value={a} />)}</datalist>
          <button className="btn btn-ghost" disabled={name.trim() === album}>Simpan</button>
        </form>
      ) : album && <Link href={`/galeri?acara=${encodeURIComponent(album)}`} className="text-sm font-bold underline">Acara: {album}</Link>}

      <div className="flex flex-wrap items-center gap-2">
        {tags.map((t) => (
          <span key={t.user.id} className="flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-2 text-[13px] font-bold">
            <Link href={`/galeri?orang=${t.user.id}`} className="flex items-center gap-1.5"><Avatar user={t.user} size={22} />{t.user.name.split(' ')[0]}</Link>
            {canEdit && (isAdmin || t.user.id === meId || t.by === meId) && (
              <button onClick={() => void send({ untag: t.user.id })} aria-label={`Lepas tag ${t.user.name}`} className="text-white/50"><X size={13} /></button>
            )}
          </span>
        ))}
        {canEdit && (
          <button onClick={() => setPicking((p) => !p)} className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-[13px] font-bold">
            <UserPlus size={14} /> Tandai orang
          </button>
        )}
      </div>

      {picking && (
        <div className="space-y-1">
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama" aria-label="Cari nama" className="input !py-2" />
          {choices.map((u) => (
            <button key={u.id} onClick={() => { setQuery(''); void send({ tag: u.id }); }} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm font-bold hover:bg-white/10">
              <Avatar user={u} size={28} /><span className="flex-1">{u.name}</span><Plus size={15} />
            </button>
          ))}
        </div>
      )}
      {note && <p role="alert" className="text-sm text-red-400">{note}</p>}
    </section>
  );
}
