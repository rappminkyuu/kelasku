'use client';
import { Download, Eraser, ImagePlus, Pencil, Trash2, Type, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { confirmBox } from '@/lib/dialog';
import { mediaUrl, uploadMedia } from '@/lib/media';

const W = 1080, H = 1440;
const COLORS = ['#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
type Data = { t: 'line' | 'text' | 'img'; c?: string; w: number; h?: number; p?: number[]; x?: number; y?: number; s?: string; f?: string };
type Item = { id: string; data: Data | null; rev: number; createdAt: number };
type Tool = 'pen' | 'eraser' | 'text' | 'img';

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

  const draw = useCallback(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    const saved = [...items.current.values()].sort((a, b) => a.createdAt - b.createdAt).map((i) => i.data);
    for (const d of [...saved, ...pending.current, line.current]) {
      if (!d) continue;
      if (d.t === 'line') {
        const p = d.p!;
        g.strokeStyle = d.c!; g.lineWidth = d.w; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(p[0], p[1]);
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        g.stroke();
      } else if (d.t === 'text') {
        g.fillStyle = d.c!; g.font = `700 ${d.w}px sans-serif`; g.textBaseline = 'middle';
        g.fillText(d.s!, d.x!, d.y!);
      } else {
        let img = images.current.get(d.f!);
        if (!img) { img = new Image(); img.onload = draw; img.src = mediaUrl(d.f!); images.current.set(d.f!, img); }
        if (img.complete && img.naturalWidth) g.drawImage(img, d.x!, d.y!, d.w, d.h!);
      }
    }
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
      if (changed) draw();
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
    if (tool === 'text') {
      if (!text.trim()) return setNote('Isi tulisannya dulu');
      send({ t: 'text', s: text, x, y, c: color, w: 24 + size * 3 });
    } else if (tool === 'img') {
      if (!photo) return;
      send({ t: 'img', ...photo, x: x - Math.round(photo.w / 2), y: y - Math.round(photo.h / 2) });
      setPhoto(null); setTool('pen');
    } else {
      e.currentTarget.setPointerCapture(e.pointerId);
      line.current = { t: 'line', c: tool === 'eraser' ? '#ffffff' : color, w: tool === 'eraser' ? size * 4 : size, p: [x, y] };
      draw();
    }
  }
  function move(e: React.PointerEvent) {
    if (!line.current || !e.isPrimary) return;
    line.current.p!.push(...point(e)); draw();
    if (line.current.p!.length >= 1000) { const l = line.current; line.current = { ...l, p: l.p!.slice(-2) }; send(l); }
  }
  function up() {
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
      <canvas ref={ref} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className={`w-full rounded-xl bg-white ${canDraw ? 'touch-none' : ''}`} />
      {note && <p className="text-center text-sm text-white/60">{note}</p>}
      {canDraw && (
        <>
          <div className="flex gap-1.5">
            <button aria-label="Kuas" className={btn(tool === 'pen')} onClick={() => setTool('pen')}><Pencil size={20} /></button>
            <button aria-label="Penghapus" className={btn(tool === 'eraser')} onClick={() => setTool('eraser')}><Eraser size={20} /></button>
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
