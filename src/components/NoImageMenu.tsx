'use client';
import { useEffect } from 'react';

/** Matikan menu bawaan browser ("Buka gambar di tab baru", "Download gambar", dst.) saat gambar/video ditahan lama. */
export function NoImageMenu() {
  useEffect(() => {
    const block = (e: Event) => {
      const t = e.target as Element | null;
      if (t && t.closest && t.closest('img, video, canvas, svg')) e.preventDefault();
    };
    document.addEventListener('contextmenu', block);
    return () => document.removeEventListener('contextmenu', block);
  }, []);
  return null;
}