'use client';
import { useCallback, useEffect, useState } from 'react';

/** Tampilan chat per percakapan. Disimpan di perangkat ini saja, orang lain tidak melihatnya. */
export interface ChatPrefs { nick?: string; wall?: string; color?: string; shape?: string }

export const WALLS = [
  { id: 'hitam', label: 'Hitam', css: '#000' },
  { id: 'malam', label: 'Malam', css: 'linear-gradient(160deg,#0f172a,#1e1b4b 55%,#020617)' },
  { id: 'hutan', label: 'Hutan', css: 'linear-gradient(160deg,#052e2b,#14532d 55%,#021a12)' },
  { id: 'senja', label: 'Senja', css: 'linear-gradient(160deg,#4a1942,#7c2d12 60%,#1c0a14)' },
  { id: 'laut', label: 'Laut', css: 'linear-gradient(160deg,#082f49,#155e75 55%,#031a2b)' },
  { id: 'titik', label: 'Titik', css: 'radial-gradient(#ffffff2b 1.2px,transparent 1.3px) 0 0/18px 18px,#0a0a0a' },
];
export const COLORS = [
  { id: 'putih', label: 'Putih', hex: '#ffffff' },
  { id: 'hijau', label: 'Hijau', hex: '#bbf7d0' },
  { id: 'biru', label: 'Biru', hex: '#bae6fd' },
  { id: 'pink', label: 'Pink', hex: '#fbcfe8' },
  { id: 'ungu', label: 'Ungu', hex: '#ddd6fe' },
  { id: 'kuning', label: 'Kuning', hex: '#fde68a' },
];
export const SHAPES = [
  { id: 'bulat', label: 'Bulat', r: '20px', tail: '6px' },
  { id: 'pil', label: 'Pil', r: '24px', tail: '24px' },
  { id: 'kotak', label: 'Kotak', r: '8px', tail: '2px' },
];

const key = (id: string) => `chatprefs:${id}`;
export function readPrefs(id: string): ChatPrefs {
  try { return JSON.parse(localStorage.getItem(key(id)) ?? '{}') ?? {}; } catch { return {}; }
}

export function useChatPrefs(id: string) {
  const [prefs, setPrefs] = useState<ChatPrefs>({});
  useEffect(() => setPrefs(readPrefs(id)), [id]);
  /** false = gagal disimpan (penyimpanan penuh / diblokir); tampilan tetap berubah. */
  const save = useCallback((patch: ChatPrefs) => {
    const next = { ...readPrefs(id), ...patch };
    setPrefs((p) => ({ ...p, ...patch }));
    try { localStorage.setItem(key(id), JSON.stringify(next)); return true; } catch { return false; }
  }, [id]);
  return [prefs, save] as const;
}

/** Variabel CSS untuk gelembung dan latar. */
export function chatStyle(p: ChatPrefs) {
  const shape = SHAPES.find((s) => s.id === p.shape) ?? SHAPES[0];
  return {
    '--me': COLORS.find((c) => c.id === p.color)?.hex ?? '#ffffff',
    '--them': '#1f1f22',
    '--r': shape.r,
    '--tail': shape.tail,
  } as React.CSSProperties;
}
export const wallCss = (wall?: string) =>
  wall?.startsWith('data:') ? `linear-gradient(#0006,#0006),url("${wall}") center/cover` : WALLS.find((w) => w.id === wall)?.css ?? '#000';
