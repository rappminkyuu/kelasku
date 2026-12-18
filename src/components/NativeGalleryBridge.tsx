'use client';
import { Image as ImageIcon, Video, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/* Di APK (Capacitor) pemilih foto bawaan HP dipakai langsung, tanpa lewat pengelola file.
   Di browser biasa komponen ini tidak melakukan apa-apa. */

type Cap = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  convertFileSrc?: (path: string) => string;
  nativePromise?: (plugin: string, method: string, opts: object) => Promise<unknown>;
  Plugins?: Record<string, Record<string, (o: object) => Promise<unknown>> | undefined>;
};
const cap = () => (window as unknown as { Capacitor?: Cap }).Capacitor;
const has = (name: string) => !!(cap()?.isPluginAvailable?.(name) ?? cap()?.Plugins?.[name]);
/** Panggil plugin native; web ini dimuat dari server, jadi tidak ada import plugin. */
async function call<T>(plugin: string, method: string, opts: object): Promise<T> {
  const c = cap()!;
  const fn = c.Plugins?.[plugin]?.[method];
  return (fn ? fn(opts) : c.nativePromise!(plugin, method, opts)) as Promise<T>;
}

function toFile(b64: string, format = 'jpeg'): File {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const mime = format === 'jpg' ? 'image/jpeg' : `image/${format}`;
  return new File([bytes], `galeri-${Date.now()}.${format === 'jpeg' ? 'jpg' : format}`, { type: mime });
}

function fill(input: HTMLInputElement, file: File) {
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

export function NativeGalleryBridge() {
  const [choice, setChoice] = useState<HTMLInputElement | null>(null);
  const bypass = useRef<HTMLInputElement | null>(null);

  async function pickPhoto(input: HTMLInputElement) {
    try {
      const r = await call<{ base64String?: string; format?: string }>('Camera', 'getPhoto', { source: 'PHOTOS', resultType: 'base64', quality: 92, correctOrientation: true });
      if (r.base64String) fill(input, toFile(r.base64String, r.format));
    } catch { /* dibatalkan */ }
  }

  /** Galeri untuk foto DAN video sekaligus. Kalau gagal dibaca, pakai pemilih file biasa. */
  async function pickAny(input: HTMLInputElement) {
    let picked: { path?: string; name?: string; mimeType?: string } | undefined;
    try {
      picked = (await call<{ files: { path?: string; name?: string; mimeType?: string }[] }>('FilePicker', 'pickMedia', { limit: 1 })).files[0];
    } catch { return; /* dibatalkan */ }
    try {
      if (!picked?.path) throw new Error('no path');
      const blob = await (await fetch(cap()!.convertFileSrc!(picked.path))).blob();
      const type = picked.mimeType || blob.type || 'application/octet-stream';
      fill(input, new File([blob], picked.name || `galeri-${Date.now()}`, { type }));
    } catch {
      bypass.current = input;
      input.click();
    }
  }

  function pickVideo(input: HTMLInputElement) {
    bypass.current = input; // lewati pencegat, pakai pemilih file bawaan untuk video
    input.click();
  }

  useEffect(() => {
    const c = cap();
    if (!c?.isNativePlatform?.() || !(has('Camera') || has('FilePicker'))) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || t.type !== 'file' || t.multiple) return;
      if (bypass.current === t) { bypass.current = null; return; }
      const accept = t.accept || '';
      const img = !accept || accept.includes('image');
      if (!img) return;
      e.preventDefault();
      const mixed = accept.includes('video');
      if (mixed && has('FilePicker')) void pickAny(t);
      else if (mixed) setChoice(t);
      else if (has('Camera')) void pickPhoto(t);
      else if (has('FilePicker')) void pickAny(t);
      else { bypass.current = t; t.click(); }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  if (!choice) return null;
  const close = () => setChoice(null);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Pilih media">
      <button aria-label="Tutup" onClick={close} className="absolute inset-0 bg-black/70" />
      <div className="rise relative w-full max-w-xl space-y-2 rounded-t-3xl border-t border-white/10 bg-neutral-950 p-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        <button onClick={() => { const i = choice; close(); void pickPhoto(i); }} className="btn btn-primary w-full"><ImageIcon size={18} /> Foto dari galeri</button>
        <button onClick={() => { const i = choice; close(); pickVideo(i); }} className="btn btn-ghost w-full"><Video size={18} /> Video</button>
        <button onClick={close} className="btn btn-ghost w-full"><X size={18} /> Batal</button>
      </div>
    </div>
  );
}
