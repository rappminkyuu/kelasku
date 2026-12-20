'use client';
import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Avatar } from './Avatar';

interface Student { id: string; name: string; role: string; avatar: string | null }

/** Pilih pemeran dari siswa yang sudah terdaftar (tanpa mengetik nama). value = daftar id. */
export function CastPicker({ value, onChange, disabled = false }: { value: string[]; onChange: (ids: string[]) => void; disabled?: boolean }) {
  const [users, setUsers] = useState<Student[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    let live = true;
    fetch('/api/users')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Student[]) => live && setUsers(list))
      .catch(() => live && setUsers([]));
    return () => { live = false; };
  }, []);

  const byId = useMemo(() => new Map((users ?? []).map((u) => [u.id, u])), [users]);
  const picked = value.map((id) => byId.get(id)).filter((u): u is Student => !!u);
  const choices = (users ?? []).filter((u) => !value.includes(u.id) && u.name.toLowerCase().includes(q.trim().toLowerCase()));
  const add = (id: string) => onChange([...value, id]);
  const remove = (id: string) => onChange(value.filter((x) => x !== id));

  return (
    <div className="space-y-3">
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {picked.map((u) => (
            <button key={u.id} type="button" disabled={disabled} onClick={() => remove(u.id)} aria-label={`Hapus ${u.name} dari pemeran`} className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1 pl-1 pr-2.5 text-[13px] font-semibold transition hover:bg-white/20">
              <Avatar user={u} size={24} />
              <span className="max-w-[120px] truncate">{u.name}</span>
              <X size={14} className="text-white/60" />
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama siswa…" disabled={disabled} className="input !pl-10" />
      </div>

      <div className="max-h-56 overflow-y-auto rounded-2xl border border-white/10">
        {users === null ? (
          <p className="px-4 py-5 text-center text-sm text-white/50">Memuat daftar siswa…</p>
        ) : choices.length === 0 ? (
          <p className="px-4 py-5 text-center text-sm text-white/50">{q ? 'Tidak ada siswa dengan nama itu.' : 'Semua siswa sudah dipilih.'}</p>
        ) : (
          choices.map((u) => (
            <button key={u.id} type="button" disabled={disabled} onClick={() => add(u.id)} className="flex w-full items-center gap-3 border-b border-white/5 px-3 py-2 text-left transition last:border-b-0 hover:bg-white/5">
              <Avatar user={u} size={32} />
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{u.name}</span>
              <span className="text-[12px] font-bold text-white/40">Tambah</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
