'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'kelasku:event-btn-pos';
const PAD = 8;

interface Pos { x: number; y: number }

export function EventFloatingButton({ href, label, img }: { href: string; label: string; img: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const drag = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);

  const clamp = (x: number, y: number): Pos => {
    const w = ref.current?.offsetWidth ?? 64;
    const h = ref.current?.offsetHeight ?? 64;
    const maxX = Math.max(PAD, window.innerWidth - w - PAD);
    const maxY = Math.max(PAD, window.innerHeight - h - PAD);
    return {
      x: Math.min(Math.max(PAD, x), maxX),
      y: Math.min(Math.max(PAD, y), maxY),
    };
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Pos | null;
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        setPos(clamp(saved.x, saved.y));
      }
    } catch { /* abaikan storage error */ }
    const onResize = () => setPos((p) => (p ? clamp(p.x, p.y) : p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLAnchorElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    drag.current = { startX: e.clientX, startY: e.clientY, origX: rect.left, origY: rect.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLAnchorElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.moved) setPos(clamp(d.origX + dx, d.origY + dy));
  }

  function onPointerUp(e: React.PointerEvent<HTMLAnchorElement>) {
    const d = drag.current;
    if (!d) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (d.moved) {
      const next = clamp(d.origX + (e.clientX - d.startX), d.origY + (e.clientY - d.startY));
      setPos(next);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* abaikan */ }
    }
    // Reset moved di frame berikutnya agar onClick sempat membatalkan navigasi saat selesai menggeser.
    requestAnimationFrame(() => { drag.current = null; });
  }

  return (
    <Link
      ref={ref}
      href={href}
      aria-label={label}
      title={`${label} (geser untuk memindah)`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; }}
      onClick={(e) => { if (drag.current?.moved) e.preventDefault(); }}
      onDragStart={(e) => e.preventDefault()}
      style={pos ? { left: pos.x, top: pos.y, bottom: 'auto' } : undefined}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+96px)] left-3 z-40 block w-16 touch-none select-none cursor-grab drop-shadow-lg active:scale-95 active:cursor-grabbing"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" className="pointer-events-none w-full" draggable={false} />
    </Link>
  );
}
