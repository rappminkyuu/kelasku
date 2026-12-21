'use client';
import { useEffect, useRef, useState } from 'react';
import { Music2, UploadCloud, ImagePlus, AudioLines, Trash2, Play, Pause, Film, CheckCircle2 } from 'lucide-react';
import { uploadMedia, mediaUrl } from '@/lib/media';
import { videoToMp3 } from '@/lib/convert-video-audio';
import type { Song } from '@/lib/music';

export function SongAdmin() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [msg, setMsg] = useState('');
  const [audioError, setAudioError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audio, setAudio] = useState<File | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [converting, setConverting] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [preview, setPreview] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [tiktok, setTiktok] = useState('');
  const [fetching, setFetching] = useState(false);
  const [coverError, setCoverError] = useState('');
  const coverRequest = useRef(0);
  const load = () => fetch('/api/songs').then((r) => r.json()).then((d) => setSongs(d.songs ?? []));
  useEffect(() => { void load(); }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => { if (coverPreview) URL.revokeObjectURL(coverPreview); }, [coverPreview]);

  function pickCover(file: File) {
    coverRequest.current++; // batalkan pengambilan TikTok yang masih jalan
    setFetching(false); setCoverError('');
    setCoverFile(file); setCoverPreview(URL.createObjectURL(file));
  }

  async function fetchTiktok(value: string) {
    const id = ++coverRequest.current;
    setFetching(true); setCoverError('');
    try {
      const res = await fetch(`/api/songs/tiktok-avatar?u=${encodeURIComponent(value.trim())}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal mengambil foto profil.');
      const blob = await res.blob();
      if (id !== coverRequest.current) return;
      pickCover(new File([blob], `tiktok.${blob.type.split('/')[1]}`, { type: blob.type }));
    } catch (e) {
      if (id !== coverRequest.current) return;
      setFetching(false); setCoverError((e as Error).message);
    }
  }

  async function chooseAudio(file?: File) {
    if (!file) return;
    setMsg(''); setAudioError(''); setPlaying(false); setDuration(0);
    setAudio(null); setPreview(''); setSourceName(file.name);
    let result = file;
    if (file.type.startsWith('video/') || /\.mp4$/i.test(file.name)) {
      setConverting(true); setProgress(0); setMsg('Mengambil audio dari video dan mengubah ke MP3…');
      try { result = await videoToMp3(file, setProgress); }
      catch (e) { setAudioError((e as Error).message); setMsg(''); setConverting(false); return; }
      setConverting(false);
    } else if (!file.type.startsWith('audio/')) {
      setAudioError('Pilih file audio atau video MP4.'); return;
    }
    setAudio(result); setPreview(URL.createObjectURL(result)); setMsg('File siap. Dengarkan dulu sebelum disimpan.');
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!audio) { setMsg('Pilih file audio atau video MP4 terlebih dahulu.'); return; }
    const form = e.currentTarget; const f = new FormData(form);
    setBusy(true); setProgress(0); setMsg('Mengunggah cover album…');
    try {
      if (!coverFile) throw new Error('Cover album wajib dipilih.');
      const cover = await uploadMedia(coverFile);
      setMsg('Mengunggah lagu MP3…');
      const uploaded = await uploadMedia(audio, (p) => setProgress(p));
      const res = await fetch('/api/songs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: f.get('title'), artist: f.get('artist'), cover: cover.file, audio: uploaded.file }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal menyimpan lagu.');
      form.reset(); setAudio(null); setSourceName(''); setCoverFile(null); setTiktok(''); setDuration(0); setPlaying(false);
      if (preview) URL.revokeObjectURL(preview); setPreview('');
      setCoverPreview('');
      setMsg('Lagu berhasil ditambahkan ke perpustakaan.'); await load();
    } catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  }

  const togglePreview = () => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.pause(); else void audioRef.current.play();
    setPlaying(!playing);
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl space-y-6 px-4 py-7 text-white">
      <header className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-950/40"><Music2 size={23}/></div>
        <div><p className="text-xs font-bold uppercase tracking-[.2em] text-violet-300">KELASKU · ADMIN</p><h1 className="text-2xl font-black tracking-tight">Perpustakaan Lagu</h1><p className="text-sm text-white/50">Tambah musik untuk dipakai saat membuat postingan.</p></div>
      </header>

      <form onSubmit={add} className="overflow-hidden rounded-[30px] border border-white/10 bg-gradient-to-b from-[#201c30] to-[#15131e] shadow-2xl shadow-black/25">
        <div className="border-b border-white/[.07] bg-white/[.025] px-5 py-5"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-violet-300">Music studio</p><h2 className="mt-1 text-lg font-extrabold">Tambah lagu baru</h2><p className="mt-1 text-xs text-white/45">Lengkapi detail dan siapkan audio untuk KelasKu.</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-violet-300/15 bg-violet-400/10 text-violet-200"><AudioLines size={21}/></span></div></div>
        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-white/50">Judul lagu<input name="title" required maxLength={100} placeholder="Contoh: Sampai Jadi Debu" className="w-full rounded-xl border border-white/10 bg-[#0e0c16]/70 px-3.5 py-3.5 text-sm font-medium normal-case tracking-normal text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/70 focus:ring-2 focus:ring-violet-400/10" /></label>
            <label className="space-y-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-white/50">Artis / pemilik<input name="artist" required maxLength={100} placeholder="Nama penyanyi" className="w-full rounded-xl border border-white/10 bg-[#0e0c16]/70 px-3.5 py-3.5 text-sm font-medium normal-case tracking-normal text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/70 focus:ring-2 focus:ring-violet-400/10" /></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div className="flex flex-col gap-2">
            <label className="group relative flex min-h-48 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-violet-300/35 bg-gradient-to-br from-violet-500/[.12] to-fuchsia-500/[.06] p-4 text-center transition hover:border-violet-300/75 hover:bg-violet-400/10">
              {coverPreview ? <img src={coverPreview} alt="Preview cover album" className="absolute inset-0 h-full w-full object-cover"/> : <><span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-violet-400/15 text-violet-200"><ImagePlus size={23}/></span><b className="text-sm">Pilih cover album</b><small className="mt-1 text-xs text-white/40">JPG, PNG, atau WebP</small></>}
              {coverPreview && <span className="absolute inset-x-2 bottom-2 rounded-xl bg-black/65 px-3 py-2 text-xs font-bold text-white backdrop-blur">Ganti cover album</span>}
              <input type="file" accept="image/*" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) pickCover(file); }}/>
            </label>
              <input type="text" inputMode="url" value={tiktok} placeholder="Atau tempel link profil TikTok" aria-label="Link profil TikTok"
                onChange={(e) => setTiktok(e.target.value)}
                onPaste={(e) => { const text = e.clipboardData.getData('text'); if (/tiktok\.com|^@/i.test(text.trim())) { e.preventDefault(); setTiktok(text.trim()); void fetchTiktok(text); } }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (tiktok.trim()) void fetchTiktok(tiktok); } }}
                className="w-full rounded-xl border border-white/10 bg-[#0e0c16]/70 px-3.5 py-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-violet-400/70" />
              <button type="button" disabled={!tiktok.trim() || fetching} onClick={() => void fetchTiktok(tiktok)} className="rounded-xl bg-white/10 py-2.5 text-xs font-bold disabled:opacity-40">{fetching ? 'Mengambil foto profil…' : 'Ambil foto profil'}</button>
              {coverError && <p role="alert" className="text-xs leading-relaxed text-red-300">{coverError}</p>}
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="mb-3 flex items-center gap-2"><AudioLines size={18} className="text-violet-300"/><b className="text-sm">File musik</b></div>
              <label className="flex min-h-28 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-white/15 bg-white/[.04] p-3 transition hover:border-violet-300/50 hover:bg-violet-400/[.06]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-400/15 text-violet-200"><Film size={20}/></span><span className="min-w-0 flex-1"><b className="block text-sm">Pilih video dari galeri</b><small className="mt-1 block text-xs leading-relaxed text-white/45">Suaranya otomatis diambil dan dijadikan MP3.</small></span><UploadCloud size={19} className="shrink-0 text-violet-200"/>
                <input type="file" accept="video/*" className="hidden" disabled={busy || converting} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void chooseAudio(file); }}/>
              </label>
              <label className="mt-2 cursor-pointer text-center text-xs text-violet-300 underline">Atau pilih file audio
                <input type="file" accept="audio/*" className="hidden" disabled={busy || converting} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void chooseAudio(file); }}/>
              </label>
            {sourceName && <p className="mt-2 truncate text-xs text-white/45">Sumber: {sourceName}</p>}
            {audioError && <p role="alert" className="mt-3 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2.5 text-xs leading-relaxed text-red-200">{audioError}</p>}
            {converting && <div className="mt-3"><div className="mb-1 flex justify-between text-xs text-white/55"><span>Konversi MP3</span><span>{Math.round(progress * 100)}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${progress * 100}%` }}/></div></div>}
            {audio && preview && <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[.06] p-3"><button type="button" onClick={togglePreview} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-500 text-white">{playing ? <Pause size={17}/> : <Play size={17} fill="currentColor"/>}</button><div className="min-w-0 flex-1"><b className="block text-sm">{audio.name}</b><small className="text-xs text-emerald-300">MP3 siap · {(audio.size / 1024 / 1024).toFixed(1)} MB{duration ? ` · ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, '0')}` : ''}</small></div><CheckCircle2 size={18} className="text-emerald-400"/><audio ref={audioRef} src={preview} onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} onEnded={() => setPlaying(false)} className="hidden"/></div>}
          </div>
          </div>
          <button type="submit" disabled={busy || converting || fetching || !audio || !coverFile} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 py-3.5 text-sm font-extrabold shadow-lg shadow-violet-950/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"><Music2 size={17}/>{busy ? 'Menyimpan lagu…' : 'Simpan ke perpustakaan'}</button>
          {msg && <p className="text-center text-xs text-white/60">{msg}</p>}
        </div>
      </form>

      <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-extrabold">Lagu tersimpan</h2><span className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/60">{songs.length} lagu</span></div>
        {!songs.length && <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-white/40">Belum ada lagu. Tambahkan lagu pertamamu di atas.</div>}
        {songs.map((s) => <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.04] p-3"><img src={mediaUrl(s.cover)} alt="" className="h-12 w-12 rounded-xl object-cover"/><span className="min-w-0 flex-1 truncate text-sm"><b className="block truncate">{s.title}</b><small className="text-white/45">{s.artist}</small></span><button type="button" aria-label={`Hapus ${s.title}`} onClick={async () => { if (!confirm(`Hapus lagu “${s.title}” dari perpustakaan?`)) return; const r = await fetch(`/api/songs?id=${s.id}`, { method: 'DELETE' }); if (r.ok) await load(); }} className="grid h-9 w-9 place-items-center rounded-full text-white/40 hover:bg-red-500/10 hover:text-red-300"><Trash2 size={16}/></button></div>)}
      </section>
    </main>
  );
}
