'use client';
import { useEffect, useState } from 'react';
import { uploadMedia, mediaUrl } from '@/lib/media';
import type { Song } from '@/lib/music';

export function SongAdmin() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => fetch('/api/songs').then((r) => r.json()).then((d) => setSongs(d.songs ?? []));
  useEffect(() => { void load(); }, []);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true); setMsg('Mengunggah…');
    try {
      const cover = await uploadMedia(f.get('cover') as File);
      const audio = await uploadMedia(f.get('audio') as File);
      const res = await fetch('/api/songs', { method: 'POST', body: JSON.stringify({ title: f.get('title'), artist: f.get('artist'), cover: cover.file, audio: audio.file }) });
      if (!res.ok) throw new Error((await res.json()).error);
      form.reset(); setMsg('Lagu ditambahkan'); await load();
    } catch (err) { setMsg((err as Error).message); }
    setBusy(false);
  }

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">Kelola Lagu</h1>
      <form onSubmit={add} className="space-y-2">
        <input name="title" required placeholder="Judul lagu" className="input w-full" />
        <input name="artist" required placeholder="Artis" className="input w-full" />
        <label className="block text-sm">Cover album<input name="cover" type="file" accept="image/*" required className="block w-full" /></label>
        <label className="block text-sm">File lagu<input name="audio" type="file" accept="audio/*" required className="block w-full" /></label>
        <button disabled={busy} className="w-full rounded-full bg-white py-2 font-bold text-black disabled:opacity-50">Tambah lagu</button>
        <p className="text-sm text-white/60">{msg}</p>
      </form>
      {songs.map((s) => (
        <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-2">
          <img src={mediaUrl(s.cover)} alt="" className="h-12 w-12 rounded-lg object-cover" />
          <span className="min-w-0 flex-1 truncate text-sm"><b>{s.title}</b><br />{s.artist}</span>
          <button onClick={() => fetch(`/api/songs?id=${s.id}`, { method: 'DELETE' }).then(load)} className="text-sm text-red-400">Hapus</button>
        </div>
      ))}
    </main>
  );
}
