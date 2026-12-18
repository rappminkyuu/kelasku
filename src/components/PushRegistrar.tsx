'use client';
import { useEffect } from 'react';
import { registerPush } from '@/lib/pushClient';

/** Mendaftarkan HP ini untuk notifikasi push selama siswa/admin login. Tidak tampil apa pun. */
export function PushRegistrar() {
  useEffect(() => { void registerPush(); }, []);
  return null;
}
