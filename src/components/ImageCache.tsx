'use client';
import { useEffect } from 'react';

/** Memasang service worker (public/sw.js) yang menyimpan gambar di HP. */
export function ImageCache() {
  useEffect(() => {
    navigator.serviceWorker?.register('/sw.js').catch(() => { /* tidak didukung: web tetap jalan biasa */ });
  }, []);
  return null;
}
