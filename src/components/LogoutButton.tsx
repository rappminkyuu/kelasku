'use client';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { forgetPushToken } from '@/lib/pushClient';

export function LogoutButton({ label = 'Keluar', primary = false }: { label?: string; primary?: boolean }) {
  const router = useRouter();
  async function logout() {
    await forgetPushToken(); // sebelum sesi dihapus, supaya HP ini berhenti menerima notifikasi akun ini
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }
  return (
    <button onClick={logout} className={`btn ${primary ? 'btn-primary' : 'btn-danger'}`}>
      <LogOut size={16} /> {label}
    </button>
  );
}
