/** Rekap: beberapa foto instant disusun jadi satu gambar story (1080x1920). Berjalan di browser. */
import { INSTANT_PATH } from './instantShape';

export const RECAP_MAX = 9;

export async function makeRecap(blobs: Blob[]): Promise<File> {
  const W = 1080, H = 1920, GAP = 24;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const cols = blobs.length === 1 ? 1 : blobs.length <= 4 ? 2 : 3;
  const size = (W - GAP * (cols + 1)) / cols;
  const rows = Math.ceil(blobs.length / cols);
  const top = (H - rows * size - (rows - 1) * GAP) / 2;

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '800 64px sans-serif';
  ctx.fillText('Rekap instant', W / 2, Math.max(90, top - 48));

  for (let k = 0; k < blobs.length; k++) {
    const bmp = await createImageBitmap(blobs[k]);
    const side = Math.min(bmp.width, bmp.height);
    const inRow = Math.min(cols, blobs.length - Math.floor(k / cols) * cols); // baris terakhir diratakan ke tengah
    const x = (W - inRow * size - (inRow - 1) * GAP) / 2 + (k % cols) * (size + GAP);
    const y = top + Math.floor(k / cols) * (size + GAP);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    ctx.clip(new Path2D(INSTANT_PATH));
    ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 100, 100);
    ctx.restore();
    bmp.close();
  }
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Gagal membuat gambar rekap');
  return new File([blob], 'rekap-instant.jpg', { type: 'image/jpeg' });
}
