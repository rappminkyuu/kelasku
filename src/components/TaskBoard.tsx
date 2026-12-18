'use client';
import { confirmBox } from '@/lib/dialog';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export interface Task { id: string; subject: string; title: string; note: string; dueAt: number; done: boolean; doneCount: number }
const when = (t: number) => new Date(t).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export function TaskBoard({ tasks, students, canEdit, isAdmin, isStudent }: {
  tasks: Task[]; students: { id: string; name: string; isLeader: boolean }[];
  canEdit: boolean; isAdmin: boolean; isStudent: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<'task' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(body: object) {
    setError('');
    setBusy(true);
    const res = await fetch('/api/tugas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? 'Gagal menyimpan. Coba lagi.');
      return false;
    }
    router.refresh();
    return true;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await send({ op: form, ...Object.fromEntries(new FormData(e.currentTarget)) })) setForm(null);
  }

  const field = (name: string, label: string, type = 'text', required = true) => (
    <label className="block text-[13px] text-white/60">{label}
      <input name={name} type={type} required={required} className="input mt-1 !py-2 [color-scheme:dark]" />
    </label>
  );
  const addButton = (kind: 'task', label: string) => canEdit && (
    <button onClick={() => { setError(''); setForm(form === kind ? null : kind); }} aria-expanded={form === kind} className="btn btn-ghost !px-3 !py-1.5">
      <Plus size={16} /> {label}
    </button>
  );
  const remove = (op: string, id: string, label: string) => canEdit && (
    <button onClick={async () => { if (await confirmBox(`Hapus ${label}?`)) void send({ op, id }); }} aria-label={`Hapus ${label}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-red-400">
      <Trash2 size={16} />
    </button>
  );
  const editor = (kind: 'task') => form === kind && (
    <form onSubmit={submit} className="liquid mt-3 space-y-3 rounded-3xl p-4">
      {field('subject', 'Mata pelajaran')}
      {field('title', 'Tugas')}
      {field('note', 'Catatan (opsional)', 'text', false)}
      {field('due', 'Deadline (WIB)', 'datetime-local')}
      <button disabled={busy} className="btn btn-primary w-full">Posting tugas</button>
    </form>
  );

  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt - b.dueAt);

  return (
    <div className="space-y-6 pt-4">
      {error && <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-300">{error}</p>}

      <section aria-label="Tugas">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Tugas</h2>
          {addButton('task', 'Tugas')}
        </div>
        {editor('task')}
        {!tasks.length && <p className="py-6 text-center text-sm text-white/45">Tidak ada tugas. Santai dulu.</p>}
        <ul className="mt-3 space-y-2.5">
          {sorted.map((t) => {
            const late = !t.done && t.dueAt < Date.now();
            const soon = !t.done && !late && t.dueAt - Date.now() < 86_400_000;
            return (
              <li key={t.id} className={`liquid flex items-start gap-3 rounded-3xl p-4 ${t.done ? 'opacity-50' : ''}`}>
                {isStudent && (
                  <button disabled={busy} onClick={() => void send({ op: 'done', id: t.id, done: !t.done })} aria-pressed={t.done} aria-label={t.done ? 'Batal selesai' : 'Tandai selesai'} className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${t.done ? 'border-white bg-white text-black' : 'border-white/40'}`}>
                    {t.done && <Check size={16} strokeWidth={3} />}
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-white/55">{t.subject}</p>
                  <p className={`break-words font-bold leading-snug ${t.done ? 'line-through' : ''}`}>{t.title}</p>
                  {t.note && <p className="mt-0.5 break-words text-[13px] text-white/60">{t.note}</p>}
                  <p className={`mt-1 text-[13px] ${late ? 'text-red-400' : soon ? 'text-amber-300' : 'text-white/45'}`} suppressHydrationWarning>
                    {late ? 'Terlambat, ' : ''}{when(t.dueAt)}
                  </p>
                  {canEdit && <p className="text-[12px] text-white/40">{t.doneCount}/{students.length} siswa selesai</p>}
                </div>
                {remove('delete_task', t.id, t.title)}
              </li>
            );
          })}
        </ul>
      </section>

      {isAdmin && (
        <label className="block text-[13px] text-white/60">Ketua kelas (boleh posting tugas dan jadwal)
          <select value={students.find((s) => s.isLeader)?.id ?? ''} onChange={(e) => void send({ op: 'leader', id: e.target.value })} className="input mt-1 [color-scheme:dark]">
            <option value="">Belum dipilih</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
