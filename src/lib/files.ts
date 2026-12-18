import { randomUUID } from 'crypto';
import { deleteObject, objectExists, putObject } from './r2';
import type { Media } from './types';

export const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/webm': 'weba', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/aac': 'aac',
};
const KIND: Record<string, 'image' | 'video' | 'audio'> = {
  jpg: 'image', png: 'image', webp: 'image', gif: 'image', avif: 'image', mp4: 'video', webm: 'video', mov: 'video',
  weba: 'audio', ogg: 'audio', m4a: 'audio', mp3: 'audio', aac: 'audio',
};

/** Batas aman satu kali upload ke R2 (5 GB). Praktis tanpa batas untuk foto/video kelas. */
export const MAX_UPLOAD = 5 * 1024 * 1024 * 1024;
/** Foto profil lewat server Vercel, jadi dibatasi ukuran body Vercel (4,5 MB). */
const MAX_AVATAR = 4 * 1024 * 1024;

export const newKey = (contentType: string) => {
  const ext = EXT[contentType];
  return ext ? `${randomUUID()}.${ext}` : null;
};

/** Foto profil / sampul: lewat server, lalu ke R2. */
export async function saveUpload(file: Blob): Promise<string> {
  const key = newKey(file.type);
  if (!key || KIND[key.split('.')[1]] !== 'image') throw new Error('Foto harus JPG, PNG, WebP, GIF, atau AVIF.');
  if (file.size > MAX_AVATAR) throw new Error('Foto profil maksimal 4 MB.');
  await putObject(key, Buffer.from(await file.arrayBuffer()), file.type);
  return key;
}

export async function removeUpload(name: string | null | undefined) {
  if (!name || !/^[\w-]+\.\w+$/.test(name)) return;
  try {
    await deleteObject(name);
  } catch { /* file yatim di R2 tidak boleh menggagalkan penghapusan data */ }
}

/** Validasi media yang sudah diunggah klien langsung ke R2 (post & chat). Audio (pesan suara) hanya diterima kalau opts.audio. */
export async function checkMedia(raw: unknown, opts: { audio?: boolean } = {}): Promise<Media | null> {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const file = typeof m.file === 'string' ? m.file : '';
  if (!/^[\w-]+\.\w+$/.test(file)) throw new Error('File tidak valid');
  const type = KIND[file.split('.').pop()!];
  if (!type || (type === 'audio' && !opts.audio)) throw new Error('Format file tidak didukung');
  if (!(await objectExists(file))) throw new Error('File belum selesai diunggah');
  const dim = (v: unknown) => (typeof v === 'number' && v > 0 && v < 100000 ? Math.round(v) : undefined);
  // Pesan suara tidak punya batas durasi; hanya dijaga supaya angkanya masuk akal (< 11 hari).
  const dur = type === 'audio' && typeof m.dur === 'number' && m.dur > 0 && m.dur < 1e9 ? Math.round(m.dur) : undefined;
  const wave = type === 'audio' && typeof m.wave === 'string' && /^[0-9a-z]{1,96}$/.test(m.wave) ? m.wave : undefined;
  return { type, file, w: dim(m.w), h: dim(m.h), dur, wave };
}

/** Validasi foto profil grup/saluran yang sudah diunggah klien ke R2. null = hapus foto. */
export async function checkAvatarKey(raw: unknown): Promise<string | null> {
  if (raw === null) return null;
  const m = await checkMedia({ file: raw });
  if (!m || m.type !== 'image') throw new Error('Foto harus berupa gambar');
  return m.file;
}

/** Validasi file stiker (WebP/PNG, atau GIF bergerak) yang sudah diunggah klien ke R2. */
export async function checkStickerKey(raw: unknown): Promise<string> {
  const file = typeof raw === 'string' ? raw : '';
  if (!/^[\w-]+\.(webp|png|gif)$/.test(file)) throw new Error('Stiker tidak valid');
  if (!(await objectExists(file))) throw new Error('Stiker belum selesai diunggah');
  return file;
}

export const isBlob = (v: unknown): v is Blob => typeof v === 'object' && v !== null && 'arrayBuffer' in v;
