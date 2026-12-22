'use client';
import { ArrowLeft, Archive, AtSign, Check, ImagePlus, Search, SendHorizonal, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { handleOf } from '@/lib/format';
import { shrinkImage } from '@/lib/image';
import { uploadMedia } from '@/lib/media';
import type { PostMusic } from '@/lib/music';
import { Avatar } from './Avatar';
import { StoryMusic } from './StoryMusic';

interface Person { id: string; name: string; role: string; avatar: string | null }
const MAX_MENTIONS = 10;

export function NewStoryForm({ meId }: { meId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [music, setMusic] = useState<PostMusic | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Person[]>([]);
  const [picker, setPicker] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    setMusic(null);
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    fetch('/api/users').then((r) => (r.ok ? r.json() : [])).then((l: Person[]) => setPeople(l.filter((p) => p.id !== meId))).catch(() => {});
  }, [meId]);

  const isPicked = (id: string) => picked.some((p) => p.id === id);
  function toggle(p: Person) {
    setPicked((l) => (l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : l.length >= MAX_MENTIONS ? l : [...l, p]));
  }

  // Ketik "@" di keterangan untuk memilih orang (saran muncul di atas kolom).
  const token = text.match(/(^|\s)@([\p{L}\p{N}_]*)$/u);
  const needle = (token?.[2] ?? '').toLowerCase();
  const suggestions = token
    ? people
        .filter((p) => !isPicked(p.id) && (p.name.toLowerCase().includes(needle) || handleOf(p).slice(1).includes(needle)))
        .slice(0, 5)
    : [];
  function insertMention(p: Person) {
    setText((t) => t.replace(/@([\p{L}\p{N}_]*)$/u, `${handleOf(p)} `).slice(0, 200));
    toggle(p);
  }

  async function post() {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    setProgress(0);
    try {
      const f = file.type.startsWith('image/') ? await shrinkImage(file, 1600) : file;
      const media = await uploadMedia(f, setProgress);
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, media, mentions: picked.map((p) => p.id), music }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal mengirim story');
      router.push('/');
      router.refresh();
    } catch (e) {
      setError((e as Error).message || 'Gagal mengirim story');
      setBusy(false);
    }
  }

  const video = file?.type.startsWith('video/');
  const shown = people.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-[60] bg-black">
      <div className="relative mx-auto flex h-dvh max-w-xl flex-col bg-black">
        <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />

        <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-2 pb-6 pt-[max(env(safe-area-inset-top),8px)]">
          <Link href="/" aria-label="Batal" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={22} /></Link>
          <Link href="/story/archive" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold hover:bg-white/10"><Archive size={16} /> Arsip</Link>
        </header>

        <button onClick={() => !busy && input.current?.click()} className="flex flex-1 items-center justify-center overflow-hidden" aria-label="Pilih foto atau video dari galeri">
          {url ? (
            video
              // eslint-disable-next-line jsx-a11y/media-has-caption
              ? <video src={url} autoPlay loop muted playsInline className="h-full w-full object-contain" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={url} alt="Pratinjau story" className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-3 text-white/60">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-white/10"><ImagePlus size={34} /></span>
              <span className="font-bold text-white">Pilih dari galeri</span>
              <span className="text-sm">Foto atau video</span>
            </span>
          )}
        </button>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-10">
          {busy && (
            <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          {error && <p className="mb-2 text-center text-sm text-red-400" role="alert">{error}</p>}

          {/* Orang yang disebut (tampil sebagai label teks di story) */}
          {picked.length > 0 && (
            <div className="mb-2 flex flex-wrap justify-center gap-1.5">
              {picked.map((p) => (
                <span key={p.id} className="flex items-center gap-1 rounded-lg bg-white py-1 pl-2.5 pr-1.5 text-[14px] font-extrabold text-black">
                  {handleOf(p)}
                  {!busy && <button type="button" onClick={() => toggle(p)} aria-label={`Hapus mention ${p.name}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-black/10"><X size={13} /></button>}
                </span>
              ))}
            </div>
          )}

          {/* Saran saat mengetik @ */}
          {suggestions.length > 0 && !busy && (
            <ul className="mb-2 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950/95 backdrop-blur" role="listbox" aria-label="Saran mention">
              {suggestions.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => insertMention(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-white/10">
                    <Avatar user={p} size={30} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[14px] font-bold">{p.name}</span>
                      <span className="block truncate text-[12px] text-white/50">{handleOf(p)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {file && !video && <StoryMusic value={music} onChange={setMusic} disabled={busy} />}

          <div className="flex items-end gap-2">
            <textarea
              value={text}
              rows={1}
              maxLength={200}
              disabled={!file || busy}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tambahkan keterangan… (ketik @ untuk mention)"
              aria-label="Keterangan story"
              className="input max-h-28 flex-1 resize-none !rounded-3xl !py-2.5"
            />
            <button
              type="button"
              onClick={() => { setQ(''); setPicker(true); }}
              disabled={busy}
              aria-label="Mention orang"
              className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-90 ${picked.length ? 'bg-white text-black' : 'bg-white/10 hover:bg-white/15'}`}
            >
              <AtSign size={20} />
              {picked.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-black px-1 text-[11px] font-extrabold ring-2 ring-white">{picked.length}</span>}
            </button>
            {file && !busy && (
              <button type="button" onClick={() => input.current?.click()} aria-label="Ganti media" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/15"><ImagePlus size={20} /></button>
            )}
            <button onClick={post} disabled={!file || busy} aria-label="Kirim story" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:bg-white/15 disabled:text-white/40">
              <SendHorizonal size={19} />
            </button>
          </div>
          <p className="mt-2 text-center text-[12px] text-white/40">
            {picked.length ? 'Orang yang disebut dapat pesan di DM.' : 'Story tampil 24 jam, lalu tersimpan di arsipmu.'}
          </p>
        </div>

        {picker && (
          <div className="absolute inset-0 z-20 flex items-end justify-center">
            <button aria-label="Tutup" onClick={() => setPicker(false)} className="absolute inset-0 bg-black/60" />
            <div className="rise relative flex max-h-[78dvh] w-full flex-col rounded-t-3xl border-t border-white/10 bg-neutral-950">
              <div className="flex items-center justify-between px-5 pt-4">
                <h2 className="text-lg font-extrabold">Mention <span className="text-sm font-semibold text-white/50">{picked.length}/{MAX_MENTIONS}</span></h2>
                <button onClick={() => setPicker(false)} className="btn btn-primary !px-5 !py-1.5 text-sm">Selesai</button>
              </div>
              <div className="relative mx-5 mt-3">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
                <input className="input !rounded-full !py-2.5 !pl-10" placeholder="Cari teman" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari teman" />
              </div>
              <ul className="flex-1 overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),16px)] pt-2">
                {shown.length === 0 && <li className="py-8 text-center text-sm text-white/50">Tidak ada yang cocok.</li>}
                {shown.map((p) => {
                  const on = isPicked(p.id);
                  return (
                    <li key={p.id}>
                      <button type="button" onClick={() => toggle(p)} aria-pressed={on} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/5">
                        <Avatar user={p} size={42} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate font-bold">{p.name}</span>
                          <span className="block truncate text-[13px] text-white/50">{handleOf(p)}</span>
                        </span>
                        <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${on ? 'border-white bg-white text-black' : 'border-white/30'}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}