/** Helper sisi klien untuk media di Cloudflare R2. */

/**
 * Alamat media untuk browser: lewat domain sendiri (/m/<file>), yang diteruskan Vercel ke R2 (lihat rewrites di next.config.mjs).
 * Alamat R2 langsung (pub-xxxx.r2.dev) diblokir/dibatasi sebagian provider internet & DNS di Indonesia, jadi foto dan video
 * tidak tampil di sebagian perangkat. Domain Vercel sendiri tidak terkena masalah itu.
 */
export const mediaUrl = (file: string) => `/m/${file}`;

/** Alamat R2 langsung (absolut). Hanya untuk server / tag preview link (og:image, og:video), bukan untuk dibuka browser pengguna. */
export const r2Url = (file: string) => `${(process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? '').replace(/\/$/, '')}/${file}`;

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


/** Ambil satu gambar (JPEG, maks 1280 px) dari video, untuk preview saat link dibagikan. null kalau browser tidak bisa membaca videonya. */
export function makeVideoThumb(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    let settled = false;
    const done = (b: Blob | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(b);
    };
    const timer = setTimeout(() => done(null), 10000);
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.onerror = () => done(null);
    // Sampul = potongan acak dari tengah video (10%–90%), seperti link TikTok.
    v.onloadeddata = () => {
      const d = v.duration;
      v.currentTime = Number.isFinite(d) && d > 1 ? d * (0.1 + Math.random() * 0.8) : 0.1;
    };
    v.onseeked = () => {
      try {
        const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(v.videoWidth * k));
        c.height = Math.max(1, Math.round(v.videoHeight * k));
        c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => done(b), 'image/jpeg', 0.8);
      } catch { done(null); }
    };
    v.src = url;
  });
}

/** Unggah cuplikan untuk video yang barusan diunggah (videoKey = nama file video di R2). Gagal = diam saja, preview pakai kartu cadangan. */
export async function uploadVideoThumb(video: File, videoKey: string): Promise<void> {
  try {
    const blob = await makeVideoThumb(video);
    if (!blob) return;
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'image/jpeg', size: blob.size, thumbFor: videoKey }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return;
    await fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  } catch { /* cuplikan hanya pelengkap */ }
}