'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'kelasku:event-btn-pos';
const EDGE = 12;
const VPAD = 12;

interface SavedPos { side: 'left' | 'right'; y: number }
interface Coords { x: number; y: number }

export function EventFloatingButton({ href, label, img }: { href: string; label: string; img: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const drag = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [dragging, setDragging] = useState(false);

  const bounds = () => {
    const w = ref.current?.offsetWidth ?? 64;
    const h = ref.current?.offsetHeight ?? 64;
    const maxX = Math.max(EDGE, window.innerWidth - w - EDGE);
    const maxY = Math.max(VPAD, window.innerHeight - h - VPAD);
    return { w, h, maxX, maxY };
  };

  const clampFree = (x: number, y: number): Coords => {
    const { maxX, maxY } = bounds();
    return {
      x: Math.min(Math.max(EDGE, x), maxX),
      y: Math.min(Math.max(VPAD, y), maxY),
    };
  };

  const snapToEdge = (x: number, y: number): { coords: Coords; saved: SavedPos } => {
    const { w, maxX, maxY } = bounds();
    const side: 'left' | 'right' = x + w / 2 < window.innerWidth / 2 ? 'left' : 'right';
    const clampedY = Math.min(Math.max(VPAD, y), maxY);
    return {
      coords: { x: side === 'left' ? EDGE : maxX, y: clampedY },
      saved: { side, y: clampedY },
    };
  };

  useEffect(() => {
    const applySaved = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<SavedPos> | null;
        if (saved && (saved.side === 'left' || saved.side === 'right') && typeof saved.y === 'number') {
          const { maxX, maxY } = bounds();
          setCoords({
            x: saved.side === 'left' ? EDGE : maxX,
            y: Math.min(Math.max(VPAD, saved.y), maxY),
          });
        }
      } catch { /* abaikan storage error */ }
    };
    applySaved();
    window.addEventListener('resize', applySaved);
    return () => window.removeEventListener('resize', applySaved);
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
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) setCoords(clampFree(d.origX + dx, d.origY + dy));
  }

  function finishDrag(e: React.PointerEvent<HTMLAnchorElement>, cancelled = false) {
    const d = drag.current;
    if (!d) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    if (d.moved) {
      const curX = cancelled ? d.origX : d.origX + (e.clientX - d.startX);
      const curY = cancelled ? d.origY : d.origY + (e.clientY - d.startY);
      const { coords: snapped, saved } = snapToEdge(curX, curY);
      setCoords(snapped);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch { /* abaikan */ }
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
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onClick={(e) => { if (drag.current?.moved) e.preventDefault(); }}
      onDragStart={(e) => e.preventDefault()}
      style={coords ? { left: coords.x, top: coords.y, bottom: 'auto' } : undefined}
      className={`fixed bottom-[calc(env(safe-area-inset-bottom)+96px)] left-3 z-40 block w-16 touch-none select-none cursor-grab drop-shadow-lg active:scale-95 active:cursor-grabbing ${
        dragging ? 'transition-none scale-105' : 'transition-[left,top,transform] duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)]'
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" className="pointer-events-none w-full" draggable={false} />
    </Link>
  );
}
