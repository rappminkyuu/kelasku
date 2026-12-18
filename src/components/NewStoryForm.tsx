'use client';
import { ArrowLeft, Archive, ImagePlus, SendHorizonal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { shrinkImage } from '@/lib/image';
import { uploadMedia } from '@/lib/media';

export function NewStoryForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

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
        body: JSON.stringify({ text, media }),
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
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              rows={1}
              maxLength={200}
              disabled={!file || busy}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tambahkan keterangan…"
              aria-label="Keterangan story"
              className="input max-h-28 flex-1 resize-none !rounded-3xl !py-2.5"
            />
            {file && !busy && (
              <button type="button" onClick={() => input.current?.click()} aria-label="Ganti media" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/15"><ImagePlus size={20} /></button>
            )}
            <button onClick={post} disabled={!file || busy} aria-label="Kirim story" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:bg-white/15 disabled:text-white/40">
              <SendHorizonal size={19} />
            </button>
          </div>
          <p className="mt-2 text-center text-[12px] text-white/40">Story tampil 24 jam, lalu tersimpan di arsipmu.</p>
        </div>
      </div>
    </div>
  );
}
