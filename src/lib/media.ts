/** Helper sisi klien untuk media di Cloudflare R2. */
export const mediaUrl = (file: string) => `${(process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? '').replace(/\/$/, '')}/${file}`;

export interface Uploaded { file: string; w?: number; h?: number }

/** Resolusi asli foto/video (piksel). */
export function readSize(file: File): Promise<{ w?: number; h?: number }> {
  return new Promise((resolve) => {
    if (file.type.startsWith('audio/')) return resolve({}); // suara tidak punya ukuran piksel
    const url = URL.createObjectURL(file);
    const done = (w?: number, h?: number) => {
      URL.revokeObjectURL(url);
      resolve(w && h ? { w, h } : {});
    };
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
      v.onerror = () => done();
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => done(img.naturalWidth, img.naturalHeight);
      img.onerror = () => done();
      img.src = url;
    }
  });
}

/** Unggah file ASLI (tanpa dikompres) langsung ke R2, tidak lewat Vercel. */
export async function uploadMedia(file: File, onProgress?: (fraction: number) => void): Promise<Uploaded> {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: file.type, size: file.size }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Gagal menyiapkan unggahan');

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', data.uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Unggahan ke penyimpanan gagal')));
    xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah'));
    xhr.send(file);
  });
  return { file: data.key, ...(await readSize(file)) };
}
