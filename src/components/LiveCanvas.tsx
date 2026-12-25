'use client';
import { Download, Eraser, Hand, ImagePlus, PaintBucket, Pencil, Trash2, Type, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { floodFill } from '@/lib/flood';
import { mediaUrl, uploadMedia } from '@/lib/media';

const W = 1080, H = 1440;
const COLORS = ['#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
type Data = { t: 'line' | 'text' | 'img' | 'fill'; c?: string; w: number; h?: number; p?: number[]; x?: number; y?: number; s?: string; f?: string };
type Item = { id: string; data: Data | null; rev: number; createdAt: number };
type Tool = 'pen' | 'eraser' | 'fill' | 'text' | 'img' | 'move';
type Box = { id: string; f: string; x: number; y: number; w: number; h: number };
type Drag = { resize: boolean; px: number; py: number; from: Box };

export function LiveCanvas({ canDraw, isAdmin }: { canDraw: boolean; isAdmin: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const items = useRef(new Map<string, Item>());
  const images = useRef(new Map<string, HTMLImageElement>());
  const line = useRef<Data | null>(null);
  const pending = useRef<Data[]>([]); // sudah digambar, belum balik dari server
  const cursor = useRef(0);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(8);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ f: string; w: number; h: number } | null>(null);
  const [note, setNote] = useState('');
  const [box, setBox] = useState<Box | null>(null); // foto yang dipilih
  const drag = useRef<Drag | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null); // hasil gambar tersimpan, supaya ember tidak dihitung tiap gerakan
  const dirty = useRef(true);

  const draw = useCallback(() => {
    const g = ref.current?.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    const paint = (g: CanvasRenderingContext2D, d: Data) => {
      if (d.t === 'line') {
        const p = d.p!;
        g.strokeStyle = d.c!; g.lineWidth = d.w; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(p[0], p[1]);
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        g.stroke();
      } else if (d.t === 'fill') {
        floodFill(g, d.x!, d.y!, d.c!);
      } else if (d.t === 'text') {
        g.fillStyle = d.c!; g.font = `700 ${d.w}px sans-serif`; g.textBaseline = 'middle';
        g.fillText(d.s!, d.x!, d.y!);
      } else {
        let img = images.current.get(d.f!);
        if (!img) { img = new Image(); img.onload = () => { dirty.current = true; draw(); }; img.src = mediaUrl(d.f!); images.current.set(d.f!, img); }
        if (img.complete && img.naturalWidth) g.drawImage(img, d.x!, d.y!, d.w, d.h!);
      }
    };
    if (!base.current) { base.current = document.createElement('canvas'); base.current.width = W; base.current.height = H; }
    if (dirty.current) {
      dirty.current = false;
      const b = base.current.getContext('2d', { willReadFrequently: true })!;
      b.fillStyle = '#ffffff';
      b.fillRect(0, 0, W, H);
      for (const i of [...items.current.values()].sort((a, b) => a.createdAt - b.createdAt)) if (i.data) paint(b, i.data);
    }
    g.drawImage(base.current, 0, 0);
    for (const d of [...pending.current, line.current]) if (d) paint(g, d);
  }, []);

  const busy = useRef(false);
  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      // mundur sedikit: simpanan yang bersamaan bisa selesai tidak berurutan
      const res = await fetch(`/api/canvas?after=${Math.max(0, cursor.current - 30)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const list: Item[] = (await res.json()).items;
      let changed = false;
      for (const i of list) {
        if (items.current.get(i.id)?.rev === i.rev) continue;
        items.current.set(i.id, i);
        cursor.current = Math.max(cursor.current, i.rev);
        changed = true;
      }
      if (changed) {
        dirty.current = true; draw();
        setBox((b) => (b && !items.current.get(b.id)?.data ? null : b)); // foto terpilih sudah dihapus
      }
    } catch { /* offline: coba lagi */ } finally { busy.current = false; }
  }, [draw]);

  useEffect(() => {
    draw(); sync();
    const t = setInterval(() => { if (!document.hidden) sync(); }, 1500);
    return () => clearInterval(t);
  }, [draw, sync]);

  async function send(data: Data) {
    pending.current.push(data); draw();
    const res = await fetch('/api/canvas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) }).catch(() => null);
    if (!res?.ok) setNote('Gagal terkirim, cek koneksi');
    while (busy.current) await new Promise((r) => setTimeout(r, 100));
    await sync();
    pending.current = pending.current.filter((d) => d !== data); draw();
  }

  const point = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)];
  };

  function down(e: React.PointerEvent) {
    if (!canDraw || !e.isPrimary) return;
    setNote('');
    const [x, y] = point(e);
    if (tool === 'fill') {
      send({ t: 'fill', c: color, w: 0, x, y });
    } else if (tool === 'move') {
      const near = box && Math.hypot(x - box.x - box.w, y - box.y - box.h) < 70;
      const hit = near ? box : [...items.current.values()].sort((a, b) => b.createdAt - a.createdAt)
        .map((i) => i.data?.t === 'img' ? { id: i.id, f: i.data.f!, x: i.data.x!, y: i.data.y!, w: i.data.w, h: i.data.h! } : null)
        .find((b) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
      setBox(hit);
      if (!hit) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { resize: !!near, px: x, py: y, from: hit };
    } else if (tool === 'text') {
      if (!text.trim()) return setNote('Isi tulisannya dulu');
      send({ t: 'text', s: text, x, y, c: color, w: 24 + size * 3 });
    } else if (tool === 'img') {
      if (!photo) return;
      send({ t: 'img', ...photo, x: x - Math.round(photo.w / 2), y: y - Math.round(photo.h / 2) });
      setPhoto(null); setTool('move'); setNote('Ketuk foto untuk menggeser atau mengubah ukuran');
    } else {
      e.currentTarget.setPointerCapture(e.pointerId);
      line.current = { t: 'line', c: tool === 'eraser' ? '#ffffff' : color, w: tool === 'eraser' ? size * 4 : size, p: [x, y] };
      draw();
    }
  }
  const moved = (d: Drag, x: number, y: number): Box => {
    const { from } = d;
    if (d.resize) {
      const k = Math.max(80 / Math.min(from.w, from.h), Math.min(2000 / Math.max(from.w, from.h), (from.w + x - d.px) / from.w));
      return { ...from, w: Math.round(from.w * k), h: Math.round(from.h * k) };
    }
    const keep = (v: number, size: number, max: number) => Math.round(Math.max(-200, 40 - size, Math.min(max - 40, v)));
    return { ...from, x: keep(from.x + x - d.px, from.w, W), y: keep(from.y + y - d.py, from.h, H) };
  };
  function move(e: React.PointerEvent) {
    if (drag.current && e.isPrimary) return setBox(moved(drag.current, ...(point(e) as [number, number])));
    if (!line.current || !e.isPrimary) return;
    line.current.p!.push(...point(e)); draw();
    if (line.current.p!.length >= 1000) { const l = line.current; line.current = { ...l, p: l.p!.slice(-2) }; send(l); }
  }
  async function place(next: Box) {
    const item = items.current.get(next.id);
    if (!item?.data) return;
    const { id, x, y, w, h } = next;
    item.data = { ...item.data, x, y, w, h }; dirty.current = true; draw();
    const res = await fetch('/api/canvas', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, x, y, w, h }) }).catch(() => null);
    if (!res?.ok) setNote('Foto gagal dipindah, cek koneksi');
  }
  function up(e: React.PointerEvent) {
    const d = drag.current;
    if (d) {
      drag.current = null;
      const next = moved(d, ...(point(e) as [number, number]));
      setBox(next);
      if (next.x !== d.from.x || next.y !== d.from.y || next.w !== d.from.w) place(next);
      return;
    }
    const l = line.current;
    if (!l) return;
    line.current = null;
    if (l.p!.length === 2) l.p!.push(...l.p!); // ketukan = titik
    send(l);
  }

  async function pick(file?: File) {
    if (!file) return;
    setNote('Mengunggah foto…');
    try {
      const up = await uploadMedia(file);
      if (!up.w || !up.h) throw new Error('Foto tidak bisa dibaca');
      const k = Math.min(1, 500 / Math.max(up.w, up.h));
      setPhoto({ f: up.file, w: Math.round(up.w * k), h: Math.round(up.h * k) });
      setTool('img'); setNote('Ketuk kanvas untuk menempel');
    } catch (e) { setNote((e as Error).message); }
  }

  async function remove(all: boolean) {
    if (all && !(await confirmBox('Bersihkan seluruh kanvas untuk semua orang?'))) return;
    await fetch(`/api/canvas${all ? '?all=1' : ''}`, { method: 'DELETE' }).catch(() => null);
    sync();
  }

  function save() {
    ref.current!.toBlob(async (blob) => {
      if (!blob) return setNote('Gagal menyimpan');
      const file = new File([blob], `canvas-kelas-${Date.now()}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }, 'image/png');
  }

  const btn = (on = false) => `grid h-11 flex-1 place-items-center rounded-xl border border-white/10 ${on ? 'bg-white text-black' : 'bg-white/[0.06]'}`;

  return (
    <div className="space-y-2 p-2">
      <div className="relative overflow-hidden rounded-xl">
      <canvas ref={ref} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className={`w-full rounded-xl bg-white ${canDraw ? 'touch-none' : ''}`} />
      {tool === 'move' && box && (
        <div className="pointer-events-none absolute border-2 border-blue-500" style={{ left: `${(box.x / W) * 100}%`, top: `${(box.y / H) * 100}%`, width: `${(box.w / W) * 100}%`, height: `${(box.h / H) * 100}%` }}>
          <img src={mediaUrl(box.f)} alt="" className="h-full w-full opacity-70" />
          <span className="absolute -bottom-3 -right-3 h-6 w-6 rounded-full border-2 border-white bg-blue-500" />
        </div>
      )}
      </div>
      {note && <p className="text-center text-sm text-white/60">{note}</p>}
      {canDraw && (
        <>
          <div className="flex gap-1">
            <button aria-label="Kuas" className={btn(tool === 'pen')} onClick={() => setTool('pen')}><Pencil size={20} /></button>
            <button aria-label="Penghapus" className={btn(tool === 'eraser')} onClick={() => setTool('eraser')}><Eraser size={20} /></button>
            <button aria-label="Ember cat" className={btn(tool === 'fill')} onClick={() => setTool('fill')}><PaintBucket size={20} /></button>
            <button aria-label="Geser foto" className={btn(tool === 'move')} onClick={() => { setTool('move'); setBox(null); }}><Hand size={20} /></button>
            <button aria-label="Tulisan" className={btn(tool === 'text')} onClick={() => setTool('text')}><Type size={20} /></button>
            <label aria-label="Tempel foto" className={btn(tool === 'img')}><ImagePlus size={20} />
              <input type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button aria-label="Batalkan" className={btn()} onClick={() => remove(false)}><Undo2 size={20} /></button>
            <button aria-label="Simpan" className={btn()} onClick={save}><Download size={20} /></button>
            {isAdmin && <button aria-label="Bersihkan kanvas" className={btn()} onClick={() => remove(true)}><Trash2 size={20} /></button>}
          </div>
          {tool === 'text' && <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Tulis, lalu ketuk kanvas" className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2" />}
          <div className="flex items-center justify-between">
            {COLORS.map((c) => <button key={c} aria-label={`Warna ${c}`} onClick={() => setColor(c)} style={{ background: c }} className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-white/20'}`} />)}
          </div>
          <input aria-label="Ukuran" type="range" min={3} max={40} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full" />
        </>
      )}
      {!canDraw && <button className="w-full rounded-xl bg-white py-2 font-bold text-black" onClick={save}>Simpan gambar</button>}
    </div>
  );
}
