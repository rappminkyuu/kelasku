'use client';
import { Send } from 'lucide-react';
import { useState } from 'react';

export function SaranForm() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || text.trim().length < 3) return;
    setBusy(true); setMsg(null);
    const res = await fetch('/api/saran', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) { setText(''); setMsg({ ok: true, text: 'Terkirim. Terima kasih atas sarannya!' }); }
    else setMsg({ ok: false, text: data?.error || 'Gagal mengirim saran' });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="border-b border-white/10 px-4 py-4">
      <p className="font-bold">Kirim saran ke admin</p>
      <p className="mt-0.5 text-xs text-white/45">Nama pengirim tidak disimpan, jadi admin tidak bisa tahu siapa yang menulis.</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5} placeholder="Tulis saran, kritik, atau unek-unekmu…" className="mt-3 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-[15px] outline-none focus:border-white/30" />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-white/40">{text.length}/1000</span>
        <button disabled={busy || text.trim().length < 3} className="btn btn-primary !py-2"><Send size={16} /> {busy ? 'Mengirim…' : 'Kirim'}</button>
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-white/70' : 'text-red-400'}`}>{msg.text}</p>}
    </form>
  );
}
