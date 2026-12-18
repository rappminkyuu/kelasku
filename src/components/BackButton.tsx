'use client';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function BackButton() {
  const router = useRouter();
  return (
    <button onClick={() => router.back()} aria-label="Kembali" className="-ml-2 grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
      <ArrowLeft size={20} />
    </button>
  );
}
