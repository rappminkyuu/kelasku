'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Kalau manusia kebetulan membuka halaman preview ini, langsung arahkan ke postingannya. */
export function GoNow({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); }, [href, router]);
  return null;
}
