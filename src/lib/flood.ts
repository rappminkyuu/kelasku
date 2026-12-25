/** Ember cat: warnai area yang warnanya mirip dan menyambung dari titik (x, y). */
export function floodFill(g: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const { width: w, height: h } = g.canvas;
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const img = g.getImageData(0, 0, w, h);
  const px = img.data;
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const start = (y * w + x) * 4;
  const from = [px[start], px[start + 1], px[start + 2]];
  const seen = new Uint8Array(w * h);
  const stack = [y * w + x];
  const paint = (p: number) => { px[p * 4] = rgb[0]; px[p * 4 + 1] = rgb[1]; px[p * 4 + 2] = rgb[2]; };
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    seen[p] = 1;
    const i = p * 4;
    const same = Math.abs(px[i] - from[0]) + Math.abs(px[i + 1] - from[1]) + Math.abs(px[i + 2] - from[2]) <= 96;
    paint(p); // piksel tepi ikut diwarnai supaya tidak ada pinggiran putih
    if (!same) continue;
    if (p % w > 0) stack.push(p - 1);
    if (p % w < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  g.putImageData(img, 0, 0);
}
