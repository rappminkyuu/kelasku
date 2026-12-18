import { NextResponse } from 'next/server';
import { getMe } from './auth';

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
export const ok = (data: object = { ok: true }) => NextResponse.json(data);

/** Pengguna login yang bukan tamu (siswa atau admin). */
export async function needUser() {
  const me = await getMe();
  return me && me.role !== 'guest' ? me : null;
}
export const getMeOrNull = getMe;
export async function needAdmin() {
  const me = await getMe();
  return me && me.role === 'admin' ? me : null;
}
