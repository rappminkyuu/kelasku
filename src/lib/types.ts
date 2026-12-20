export type Role = 'admin' | 'student';

export interface User {
  id: string;
  role: Role;
  name: string;
  bio: string;
  avatar: string | null;
  cover?: string | null;
  pinHash: string;
  createdAt: number;
}
/** w/h = resolusi asli (piksel), dipakai supaya tampilan tidak melompat saat media dimuat. */
/** dur = durasi suara (ms), wave = bentuk gelombang (base36, satu karakter per batang). Hanya untuk type 'audio' (pesan suara di chat). */
export interface Media { type: 'image' | 'video' | 'audio'; file: string; w?: number; h?: number; dur?: number; wave?: string }

export interface PublicUser {
  id: string;
  role: Role | 'guest';
  name: string;
  bio: string;
  avatar: string | null;
  cover: string | null;
  /** Username unik (huruf kecil), terpisah dari nama tampilan. Null = belum diatur, tampil turunan dari nama. */
  username?: string | null;
  /** Identitas Rahasia di grup: nama samaran, bukan akun asli. */
  secret?: boolean;
}
export const toPublic = (u: Pick<User, 'id' | 'role' | 'name' | 'bio' | 'avatar' | 'cover'> & { username?: string | null }): PublicUser => ({
  id: u.id, role: u.role, name: u.name, bio: u.bio, avatar: u.avatar, cover: u.cover ?? null, username: u.username ?? null,
});
