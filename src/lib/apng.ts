/** Gabungkan beberapa PNG berukuran sama menjadi satu APNG (PNG bergerak, berulang terus). */
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(data.length + 8, (c ^ 0xffffffff) >>> 0);
  return out;
}

function parse(png: Uint8Array) {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let ihdr: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let p = 8; p < png.length; ) {
    const len = view.getUint32(p);
    const type = String.fromCharCode(...Array.from(png.subarray(p + 4, p + 8)));
    const data = png.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') ihdr = data;
    if (type === 'IDAT') idat.push(data);
    p += len + 12;
  }
  if (!ihdr || !idat.length) throw new Error('Frame tidak valid');
  return { ihdr, idat };
}

const u32 = (...n: number[]) => {
  const out = new Uint8Array(n.length * 4);
  const view = new DataView(out.buffer);
  n.forEach((v, i) => view.setUint32(i * 4, v));
  return out;
};

export function encodeApng(frames: Uint8Array[], delayMs: number): Uint8Array[] {
  const parts = frames.map(parse);
  const head = parts[0].ihdr;
  const size = new DataView(head.buffer, head.byteOffset, 8);
  const out: Uint8Array[] = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('acTL', u32(frames.length, 0))];
  let seq = 0;
  parts.forEach((f, i) => {
    if (f.ihdr.join() !== head.join()) throw new Error('Format frame berbeda');
    const fc = new Uint8Array(26);
    fc.set(u32(seq++, size.getUint32(0), size.getUint32(4), 0, 0));
    const view = new DataView(fc.buffer);
    view.setUint16(20, delayMs);
    view.setUint16(22, 1000);
    out.push(chunk('fcTL', fc));
    for (const d of f.idat) {
      if (i === 0) { out.push(chunk('IDAT', d)); continue; }
      const fd = new Uint8Array(d.length + 4);
      fd.set(u32(seq++));
      fd.set(d, 4);
      out.push(chunk('fdAT', fd));
    }
  });
  out.push(chunk('IEND', new Uint8Array(0)));
  return out;
}
