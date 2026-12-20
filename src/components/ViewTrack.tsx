'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { trackView } from '@/lib/trackView';

/** Menghitung satu penonton kalau foto/video terlihat jelas (60%) di layar selama ±1 detik. */
export function ViewTrack({ postId, children }: { postId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (e.isIntersecting) t = setTimeout(() => { trackView(postId); io.disconnect(); }, 1000);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [postId]);
  return <div ref={ref}>{children}</div>;
}
