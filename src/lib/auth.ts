import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import fs from 'fs';
import path from 'path';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { sql } from './db';
import { toPublic, type PublicUser } from './types';

const COOKIE = 'kelas_session';
const MAX_AGE = 60 * 60 * 24 * 30;

interface Session { id: string; role: 'admin' | 'student' | 'guest'; exp: number }

let cached: string | null = null;
function secret(): string {
  if (cached) return cached;
  if (process.env.SESSION_SECRET) return (cached = process.env.SESSION_SECRET);
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET belum diatur');
  // Hanya untuk development lokal.
  const file = path.join(process.cwd(), 'data', '.secret');
  try {
    cached = fs.readFileSync(file, 'utf8').trim();
  } catch {
    cached = randomBytes(32).toString('hex');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, cached);
  }
  return cached;
}

const mac = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url');

function sign(s: Session): string {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url');
  return `${body}.${mac(body)}`;
}

function verify(token: string | undefined): Session | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(mac(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as Session;
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function setSession(id: string, role: Session['role']) {
  cookies().set(COOKIE, sign({ id, role, exp: Date.now() + MAX_AGE * 1000 }), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
    secure: process.env.COOKIE_SECURE === '1',
  });
}
export const clearSession = () => cookies().delete(COOKIE);

/** Di-cache per permintaan: layout dan halaman sama-sama memanggilnya, tapi database hanya ditanya sekali. */
export const getMe = cache(async (): Promise<PublicUser | null> => {
  const s = verify(cookies().get(COOKIE)?.value);
  if (!s) return null;
  if (s.role === 'guest') return { id: s.id, role: 'guest', name: 'Someone', bio: '', avatar: null, cover: null };
  const [user] = await sql`select id, role, name, bio, avatar, cover, username from users where id = ${s.id}`;
  return user ? toPublic(user as never) : null;
});

/** Hanya terima path internal ("/u/abc"), supaya ?next= tidak bisa dipakai membuka situs lain. */
export const safeNext = (v: unknown): string | null =>
  typeof v === 'string' && /^\/(?![/\\])/.test(v) && !v.startsWith('/login') ? v : null;

export async function requireMe(next?: string): Promise<PublicUser> {
  const me = await getMe();
  if (!me) redirect(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  return me;
}
/** Rahasia server (untuk HMAC turunan, mis. id samaran Identitas Rahasia). */
export const appSecret = secret;
