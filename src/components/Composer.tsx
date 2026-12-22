'use client';
import { BarChart3, ImagePlus, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { uploadMedia, uploadVideoThumb } from '@/lib/media';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { MusicPicker } from './MusicPicker';
import type { PostMusic } from '@/lib/music';

const MAX = 500;
const DURATIONS = [
  { h: 1, label: '1 jam' },
  { h: 6, label: '6 jam' },
  { h: 24, label: '1 hari' },
  { h: 72, label: '3 hari' },
  { h: 168, label: '7 hari' },
];

export function Composer({ me, inline = false, announce = false }: { me: PublicUser; inline?: boolean; announce?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pollOn, setPollOn] = useState(false);
  const [options, setOptions] = useState(['', '']);
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function clearFile() {
    setFile(null);
    if (input.current) input.current.value = '';
  }

  const [music, setMusic] = useState<PostMusic | null>(null);
  useEffect(() => setMusic(null), [file]);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const pollValid = !pollOn || (filled.length >= 2 && !!text.trim());
  const canSend = !busy && pollValid && (!!text.trim() || !!file);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      // Foto/video diunggah ASLI langsung ke R2 (tanpa lewat server Vercel).
      const media = file ? await uploadMedia(file, setProgress) : undefined;
      if (file && media && file.type.startsWith('video/')) await uploadVideoThumb(file, media.file);
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, media, music, poll: pollOn ? { options: filled, hours } : undefined, ...(announce ? { space: 'info' } : {}) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Gagal memposting');
      setText('');
      clearFile();
      setPollOn(false);
      setOptions(['', '']);
      if (!inline) router.push('/');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setProgress(null);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex gap-3 border-b border-white/10 px-4 py-3">
      <Avatar user={me} size={42} />
      <div className="min-w-0 flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX}
          rows={inline ? 2 : 5}
          autoFocus={!inline}
          placeholder={pollOn ? 'Tulis pertanyaan polling…' : announce ? 'Tulis pengumuman untuk kelas…' : 'Ada kabar apa di kelas?'}
          aria-label={announce ? 'Isi pengumuman' : 'Isi postingan'}
          className="w-full resize-none bg-transparent pt-2 text-xl outline-none placeholder:text-white/40"
        />

        {preview && file && !music && (
          <div className="relative mb-3">
            {file.type.startsWith('video/')
              ? <video src={preview} controls playsInline className="max-h-96 w-full rounded-2xl border border-white/10 bg-black object-contain" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={preview} alt="Pratinjau" className="max-h-96 w-full rounded-2xl border border-white/10 bg-black object-contain" />}
            <button type="button" onClick={clearFile} disabled={busy} aria-label="Hapus lampiran" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 backdrop-blur hover:bg-black">
              <X size={16} />
            </button>
          </div>
        )}

        {file && preview && !announce && <MusicPicker file={file} preview={preview} value={music} onChange={setMusic} onRemove={clearFile} disabled={busy} />}

        {pollOn && (
          <div className="mb-3 space-y-2 rounded-2xl border border-white/15 p-3">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={o}
                  maxLength={50}
                  onChange={(e) => setOptions((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
                  placeholder={`Pilihan ${i + 1}`}
                  aria-label={`Pilihan ${i + 1}`}
                  className="input !py-2 flex-1"
                />
                {options.length > 2 && (
                  <button type="button" onClick={() => setOptions((p) => p.filter((_, j) => j !== i))} aria-label="Hapus pilihan" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            {options.length < 4 && (
              <button type="button" onClick={() => setOptions((p) => [...p, ''])} className="flex items-center gap-1 text-sm font-semibold text-white/70 hover:text-white">
                <Plus size={16} /> Tambah pilihan
              </button>
            )}
            <div className="border-t border-white/10 pt-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white/70">Berakhir dalam</span>
                <button type="button" onClick={() => setPollOn(false)} className="font-semibold text-red-400 hover:underline">Hapus polling</button>
              </div>
              <div role="radiogroup" aria-label="Durasi polling" className="mt-2.5 flex flex-wrap gap-2">
                {DURATIONS.map((d) => {
                  const on = hours === d.h;
                  return (
                    <button
                      key={d.h}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setHours(d.h)}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold transition active:scale-95 ${on ? 'bg-white text-black' : 'bg-white/10 text-white/70 hover:bg-white/15 hover:text-white'}`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {progress !== null && (
          <div className="mb-3" aria-label="Progres unggahan">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-[12px] text-white/50">Mengunggah {Math.round(progress * 100)}%</p>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-white/10 pt-2">
          <input ref={input} type="file" accept={announce ? 'image/*' : 'image/*,video/*'} hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); if (e.target.files?.[0] && !announce) setPollOn(false); }} />
          <button type="button" disabled={busy || (!announce && pollOn)} onClick={() => input.current?.click()} aria-label={announce ? 'Tambah foto' : 'Tambah foto atau video'} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30">
            <ImagePlus size={20} />
          </button>
          <button type="button" disabled={busy || (!announce && !!file) || pollOn} onClick={() => setPollOn(true)} aria-label="Buat polling" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30">
            <BarChart3 size={20} />
          </button>
          <span className="ml-auto text-sm text-white/50">{text.length > 0 && `${text.length}/${MAX}`}</span>
          <button className="btn btn-primary !py-2" disabled={!canSend}>
            {busy ? 'Mengirim…' : announce ? 'Umumkan' : 'Posting'}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      </div>
    </form>
  );
}