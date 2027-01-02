'use client';
import { Maximize2, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { GraphData } from '@/lib/graph';
import type { PublicUser } from '@/lib/types';
import { Avatar } from './Avatar';

interface Node { user: PublicUser; x: number; y: number; vx: number; vy: number; r: number; img: HTMLImageElement | null }
/** mutual = saling follow (Teman). Kalau tidak, arahnya a -> b. */
interface Edge { a: string; b: string; mutual: boolean }

const ACCENT = '#fbbf24';

function buildEdges(follows: [string, string][], ids: Set<string>): Edge[] {
  const all = new Set(follows.map(([a, b]) => `${a}|${b}`));
  const out: Edge[] = [];
  for (const [a, b] of follows) {
    if (a === b || !ids.has(a) || !ids.has(b)) continue;
    const mutual = all.has(`${b}|${a}`);
    if (mutual && a > b) continue; // pasangan yang sama cukup sekali
    out.push({ a, b, mutual });
  }
  return out;
}

/** Jalur terpendek (arah follow diabaikan). null = tidak terhubung. */
function shortestPath(edges: Edge[], from: string, to: string): string[] | null {
  const next = new Map<string, string[]>();
  for (const { a, b } of edges) {
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  const prev = new Map<string, string>([[from, '']]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    for (const n of next.get(queue[i]) ?? []) {
      if (!prev.has(n)) { prev.set(n, queue[i]); queue.push(n); }
    }
  }
  if (!prev.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0])!);
  return path;
}

export function SocialGraph({ data, meId, control }: { data: GraphData; meId: string; control?: React.ReactNode }) {
  const [onlyFriends, setOnlyFriends] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const byId = useMemo(() => new Map(data.users.map((u) => [u.id, u])), [data]);
  const allEdges = useMemo(() => buildEdges(data.follows, new Set(byId.keys())), [data, byId]);
  const edges = useMemo(() => (onlyFriends ? allEdges.filter((e) => e.mutual) : allEdges), [allEdges, onlyFriends]);
  const path = useMemo(
    () => (selected && selected !== meId && byId.has(meId) ? shortestPath(edges, meId, selected) : null),
    [edges, selected, meId, byId],
  );

  const canvas = useRef<HTMLCanvasElement>(null);
  const nodes = useRef(new Map<string, Node>());
  const view = useRef({ x: 0, y: 0, k: 1 });
  const size = useRef({ w: 0, h: 0 });
  const autoFit = useRef(true);
  const heat = useRef(1);
  const frame = useRef(0);
  const dragging = useRef<Node | null>(null);
  const live = useRef({ edges, selected, path });
  live.current = { edges, selected, path };

  const fit = () => {
    const list = [...nodes.current.values()];
    const { w, h } = size.current;
    if (!list.length || !w) return;
    const xs = list.map((n) => n.x), ys = list.map((n) => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const k = Math.min(1.4, (w - 70) / Math.max(maxX - minX, 1), (h - 170) / Math.max(maxY - minY, 1)); // sisakan ruang untuk kolom cari & keterangan
    view.current = { k, x: w / 2 - ((minX + maxX) / 2) * k, y: h / 2 - ((minY + maxY) / 2) * k };
  };

  /** Satu langkah simulasi gaya: saling tolak, garis menarik, semua ditarik ke tengah. */
  const step = () => {
    const list = [...nodes.current.values()];
    const t = heat.current;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = a.x - b.x || 0.1, dy = a.y - b.y || 0.1;
        const d2 = dx * dx + dy * dy;
        const d = Math.sqrt(d2);
        let f = (4200 / Math.max(d2, 100)) * t;
        const gap = a.r + b.r + 14;
        if (d < gap) f += (gap - d) * 0.06; // jangan menumpuk
        a.vx += (dx / d) * f; a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
      }
      a.vx -= a.x * 0.012 * t; a.vy -= a.y * 0.006 * t; // layar HP tinggi: biarkan melebar ke bawah
    }
    for (const e of live.current.edges) {
      const a = nodes.current.get(e.a), b = nodes.current.get(e.b);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - 110) * (e.mutual ? 0.012 : 0.004) * t;
      a.vx += (dx / d) * f; a.vy += (dy / d) * f;
      b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
    }
    for (const n of list) {
      if (n === dragging.current) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.8; n.vy *= 0.8;
      n.x += Math.max(-12, Math.min(12, n.vx));
      n.y += Math.max(-12, Math.min(12, n.vy));
    }
    heat.current *= 0.985;
  };

  const draw = () => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const { edges, selected, path } = live.current;
    const dpr = window.devicePixelRatio || 1;
    const { x, y, k } = view.current;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);

    const near = new Set<string>();
    if (selected) {
      near.add(selected);
      for (const e of edges) {
        if (e.a === selected) near.add(e.b);
        if (e.b === selected) near.add(e.a);
      }
    }
    const onPath = new Set<string>();
    path?.forEach((id, i) => { if (i) { onPath.add(`${path[i - 1]}|${id}`); onPath.add(`${id}|${path[i - 1]}`); } });

    for (const e of edges) {
      const a = nodes.current.get(e.a), b = nodes.current.get(e.b);
      if (!a || !b) continue;
      const hot = selected === e.a || selected === e.b;
      const inPath = onPath.has(`${e.a}|${e.b}`);
      const color = inPath ? ACCENT : '#ffffff';
      ctx.globalAlpha = inPath ? 1 : selected ? (hot ? 0.85 : 0.06) : e.mutual ? 0.38 : 0.2;
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = (inPath ? 2.5 : e.mutual ? 1.6 : 1) / Math.sqrt(k);
      ctx.setLineDash(e.mutual ? [] : [4, 4]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (!e.mutual) {
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const tx = b.x - Math.cos(ang) * (b.r + 2), ty = b.y - Math.sin(ang) * (b.r + 2);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - Math.cos(ang - 0.45) * 8, ty - Math.sin(ang - 0.45) * 8);
        ctx.lineTo(tx - Math.cos(ang + 0.45) * 8, ty - Math.sin(ang + 0.45) * 8);
        ctx.fill();
      }
    }
    ctx.setLineDash([]);

    for (const n of nodes.current.values()) {
      const id = n.user.id;
      const lit = !selected || near.has(id) || !!path?.includes(id);
      ctx.globalAlpha = lit ? 1 : 0.18;
      ctx.save();
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
      if (n.img?.complete && n.img.naturalWidth) {
        const side = Math.min(n.img.naturalWidth, n.img.naturalHeight);
        ctx.drawImage(n.img, (n.img.naturalWidth - side) / 2, (n.img.naturalHeight - side) / 2, side, side, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${n.r}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(n.user.name.charAt(0).toUpperCase(), n.x, n.y + 1);
      }
      ctx.restore();
      const isMe = id === meId;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = isMe ? ACCENT : id === selected ? '#fff' : 'rgba(255,255,255,.3)';
      ctx.lineWidth = isMe || id === selected ? 3 : 1;
      ctx.stroke();
      // Nama disembunyikan saat terlalu diperkecil, kecuali yang sedang disorot.
      if (k > 0.65 || isMe || (selected && lit)) {
        const label = isMe ? 'Kamu' : n.user.name.split(' ')[0];
        ctx.font = `600 ${11 / Math.min(k, 1)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.lineWidth = 3 / k; ctx.strokeStyle = '#000';
        ctx.strokeText(label, n.x, n.y + n.r + 4);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, n.x, n.y + n.r + 4);
      }
    }
    ctx.globalAlpha = 1;
  };

  /** Jalankan animasi sampai jaringan tenang, lalu berhenti (hemat baterai). */
  const run = () => {
    if (frame.current) return;
    const tick = () => {
      frame.current = 0;
      if (heat.current > 0.02) {
        step();
        if (autoFit.current) fit();
        frame.current = requestAnimationFrame(tick);
      }
      draw();
    };
    frame.current = requestAnimationFrame(tick);
  };

  // Siapkan titik-titik; posisi lama dipertahankan.
  useEffect(() => {
    const followers = new Map<string, number>();
    for (const [, b] of data.follows) followers.set(b, (followers.get(b) ?? 0) + 1);
    const old = nodes.current;
    nodes.current = new Map(data.users.map((user, i) => {
      const prev = old.get(user.id);
      const angle = i * 2.4, radius = 18 * Math.sqrt(i + 1);
      let img = prev?.img ?? null;
      if (!img && user.avatar) {
        img = new Image();
        img.onload = () => draw();
        img.src = mediaUrl(user.avatar);
      }
      return [user.id, {
        user, img,
        x: prev?.x ?? Math.cos(angle) * radius,
        y: prev?.y ?? Math.sin(angle) * radius,
        vx: 0, vy: 0,
        r: 13 + Math.min(11, Math.sqrt(followers.get(user.id) ?? 0) * 3),
      }];
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    heat.current = 1;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      while (heat.current > 0.02) step();
      if (autoFit.current) fit();
    }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edges, data]);

  useEffect(() => { draw(); run(); });

  useEffect(() => {
    const el = canvas.current!;
    const resize = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      size.current = { w: el.clientWidth, h: el.clientHeight };
      el.width = el.clientWidth * dpr;
      el.height = el.clientHeight * dpr;
      if (autoFit.current) fit();
      draw();
    });
    resize.observe(el);

    const local = (e: { clientX: number; clientY: number }) => {
      const box = el.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const zoom = (px: number, py: number, factor: number) => {
      const v = view.current;
      const k = Math.max(0.2, Math.min(4, v.k * factor));
      view.current = { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
      autoFit.current = false;
    };
    const hit = (px: number, py: number) => {
      const v = view.current;
      const x = (px - v.x) / v.k, y = (py - v.y) / v.k;
      return [...nodes.current.values()].reverse().find((n) => Math.hypot(n.x - x, n.y - y) <= n.r + 8 / v.k) ?? null;
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0 };
    let moved = false;

    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      const p = local(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 1) { start = p; moved = false; dragging.current = hit(p.x, p.y); }
      else { dragging.current = null; moved = true; }
    };
    const move = (e: PointerEvent) => {
      const before = pointers.get(e.pointerId);
      if (!before) return;
      const p = local(e);
      if (pointers.size === 2) {
        const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
        const d0 = Math.hypot(before.x - other.x, before.y - other.y);
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        view.current.x += (p.x - before.x) / 2;
        view.current.y += (p.y - before.y) / 2;
        if (d0 > 0) zoom((p.x + other.x) / 2, (p.y + other.y) / 2, d1 / d0);
        pointers.set(e.pointerId, p);
        draw();
        return;
      }
      if (!moved && Math.hypot(p.x - start.x, p.y - start.y) < 7) return;
      moved = true;
      autoFit.current = false;
      const n = dragging.current;
      if (n) {
        n.x = (p.x - view.current.x) / view.current.k;
        n.y = (p.y - view.current.y) / view.current.k;
        heat.current = Math.max(heat.current, 0.3);
        run();
      } else {
        view.current.x += p.x - before.x;
        view.current.y += p.y - before.y;
      }
      pointers.set(e.pointerId, p);
      draw();
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && !moved) setSelected(hit(start.x, start.y)?.user.id ?? null);
      dragging.current = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoom(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
      draw();
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focus = (id: string) => {
    const n = nodes.current.get(id);
    if (n) {
      const k = Math.max(view.current.k, 1.2);
      view.current = { k, x: size.current.w / 2 - n.x * k, y: size.current.h / 2.6 - n.y * k };
      autoFit.current = false;
    }
    setSelected(id);
    setQuery('');
  };

  const q = query.trim().toLowerCase();
  const matches = q ? data.users.filter((u) => u.name.toLowerCase().includes(q) || u.username?.includes(q)).slice(0, 6) : [];

  const user = selected ? byId.get(selected) : undefined;
  const friends = user ? allEdges.filter((e) => e.mutual && (e.a === user.id || e.b === user.id)).length : 0;
  const following = user ? data.follows.filter(([a, b]) => a === user.id && byId.has(b)).length : 0;
  const followers = user ? data.follows.filter(([a, b]) => b === user.id && byId.has(a)).length : 0;

  return (
    <div className="relative h-[calc(100dvh-3.5rem-8rem)] min-h-[380px] overflow-hidden">
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Jaringan ${data.users.length} akun dan ${allEdges.length} hubungan. Gunakan kolom cari untuk memilih orang.`}
        className="absolute inset-0 h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
      />

      <div className="pointer-events-none absolute inset-x-3 top-3 space-y-2">
        <div className="flex gap-2">
          <label className="pointer-events-auto relative min-w-0 flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/50" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama" aria-label="Cari nama" className="input !rounded-full !bg-black/80 !py-2.5 !pl-10" />
          </label>
          <button
            onClick={() => setOnlyFriends((v) => !v)}
            aria-pressed={onlyFriends}
            className={`pointer-events-auto shrink-0 rounded-full border border-white/15 px-4 text-sm font-bold ${onlyFriends ? 'bg-white text-black' : 'bg-black/80 text-white'}`}
          >
            Teman saja
          </button>
        </div>
        {q && (
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-white/15 bg-neutral-900">
            {matches.map((u) => (
              <button key={u.id} onClick={() => focus(u.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-bold hover:bg-white/10">
                <Avatar user={u} size={30} />
                <span className="truncate">{u.name}</span>
              </button>
            ))}
            {!matches.length && <p className="px-4 py-3 text-sm text-white/60">Tidak ada nama yang cocok.</p>}
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-2 space-y-2">
        <button
          onClick={() => { autoFit.current = true; fit(); draw(); }}
          aria-label="Tampilkan semua"
          title="Tampilkan semua"
          className="pointer-events-auto ml-auto grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/80"
        >
          <Maximize2 size={17} />
        </button>
        {!user && control}
        {user ? (
          <section aria-live="polite" className="pointer-events-auto rounded-2xl border border-white/15 bg-neutral-900 p-3">
            <div className="flex items-center gap-3">
              <Avatar user={user} size={44} />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate font-extrabold">{user.name}</p>
                <p className="text-[13px] text-white/60">{friends} teman, {followers} pengikut, {following} mengikuti</p>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
                <X size={17} />
              </button>
            </div>
            {user.id !== meId && byId.has(meId) && (
              <p className="mt-2 text-[13px] text-white/70">
                {path
                  ? path.length === 2
                    ? 'Terhubung langsung denganmu.'
                    : `Jalur: ${path.map((id) => (id === meId ? 'Kamu' : byId.get(id)!.name.split(' ')[0])).join(' → ')}`
                  : 'Belum terhubung denganmu.'}
              </p>
            )}
            <Link href={user.id === meId ? '/profile' : `/u/${user.id}`} className="btn btn-primary mt-3 w-full">
              Lihat profil
            </Link>
          </section>
        ) : (
          <p className="rounded-2xl bg-black/80 px-4 py-2 text-center text-[12px] text-white/60">
            {edges.length
              ? 'Garis utuh: saling follow. Garis putus: satu arah. Ketuk foto untuk detail.'
              : onlyFriends ? 'Belum ada yang saling follow.' : 'Belum ada yang saling mengikuti. Mulai dari tab Teman.'}
          </p>
        )}
      </div>
    </div>
  );
}
