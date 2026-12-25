'use client';
import { Check, Download, Link2, Loader2, Search, Send, Share2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { mediaUrl } from '@/lib/media';
import type { ChatSummary } from '@/lib/social';
import { Avatar } from './Avatar';
import { GroupAvatar } from './GroupAvatar';

interface Target {
  key: string;
  kind: 'chat' | 'user';
  id: string;
  name: string;
  avatar: string | null;
  isGroup?: boolean;
}

interface LiteUser { id: string; name: string; role: string; avatar: string | null }

export function ShareSheet({
  postId,
  shareUrl,
  mediaFile,
  mediaType,
  canChat = true,
  meId,
  onClose,
}: {
  postId: string;
  shareUrl: string;
  mediaFile?: string | null;
  mediaType?: 'image' | 'video' | 'audio' | null;
  canChat?: boolean;
  meId?: string;
  onClose: () => void;
}) {
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(canChat);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNote, setSentNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!canChat) return;
    let stop = false;
    (async () => {
      const [cRes, uRes] = await Promise.all([
        fetch('/api/chats', { cache: 'no-store' }).catch(() => null),
        fetch('/api/users', { cache: 'no-store' }).catch(() => null),
      ]);
      if (stop) return;
      const chats: ChatSummary[] = cRes?.ok ? (await cRes.json()).chats ?? [] : [];
      const users: LiteUser[] = uRes?.ok ? await uRes.json() : [];
      const dmUserIds = new Set(chats.filter((c) => c.kind === 'dm' && c.other).map((c) => c.other!.id));
      const list: Target[] = [
        ...chats.map((c): Target => ({
          key: `chat:${c.id}`,
          kind: 'chat',
          id: c.id,
          name: c.title,
          avatar: c.kind === 'dm' ? (c.other?.avatar ?? null) : c.avatar,
          isGroup: c.kind === 'group',
        })),
        ...users
          .filter((u) => u.id !== meId && !dmUserIds.has(u.id))
          .map((u): Target => ({
            key: `user:${u.id}`,
            kind: 'user',
            id: u.id,
            name: u.name,
            avatar: u.avatar,
          })),
      ];
      setTargets(list);
      setLoading(false);
    })();
    return () => { stop = true; };
  }, [canChat, meId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? targets.filter((t) => t.name.toLowerCase().includes(q)) : targets;
  }, [targets, query]);

  function toggle(key: string) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function sendToFriends(e: React.FormEvent) {
    e.preventDefault();
    if (sending || !selected.length) return;
    setSending(true);
    setSentNote('');
    const chatIds = selected.filter((k) => k.startsWith('chat:')).map((k) => k.slice(5));
    const userIds = selected.filter((k) => k.startsWith('user:')).map((k) => k.slice(5));
    const res = await fetch(`/api/posts/${postId}/share-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatIds, userIds, text: note }),
    }).catch(() => null);
    setSending(false);
    if (res?.ok) {
      setSentNote(`Terkirim ke ${selected.length} obrolan`);
      setTimeout(onClose, 750);
    } else {
      const data = await res?.json().catch(() => ({}));
      setSentNote(data?.error || 'Gagal mengirim ke pesan');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}${shareUrl}`);
      setCopied(true);
      void fetch(`/api/posts/${postId}/share`, { method: 'POST' }).catch(() => {});
      setTimeout(() => setCopied(false), 1600);
    } catch { /* dibatalkan */ }
  }

  async function nativeShare() {
    try {
      if (navigator.share) {
        await navigator.share({ url: `${location.origin}${shareUrl}` });
        void fetch(`/api/posts/${postId}/share`, { method: 'POST' }).catch(() => {});
      }
    } catch { /* dibatalkan */ }
  }

  async function downloadMedia() {
    if (!mediaFile || downloading) return;
    setDownloading(true);
    const src = mediaUrl(mediaFile);
    try {
      const r = await fetch(src);
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = mediaFile.split('/').pop() || (mediaType === 'video' ? 'reels.mp4' : 'foto.jpg');
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 1500);
      setSentNote(mediaType === 'video' ? 'Reels diunduh' : 'Foto diunduh');
    } catch {
      window.open(src, '_blank');
    }
    setDownloading(false);
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/65" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bagikan"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-t-3xl border border-b-0 border-white/10 bg-[#141416] pb-[max(env(safe-area-inset-bottom),16px)]"
      >
        <div className="relative flex items-center justify-center border-b border-white/10 py-3.5">
          <span className="text-[15px] font-extrabold">Bagikan ke</span>
          <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-3 grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        {canChat && (
          <form onSubmit={sendToFriends} className="border-b border-white/10 px-4 py-3">
            <div className="relative mb-3">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari teman atau grup…"
                className="w-full rounded-full bg-white/[0.08] py-2 pl-9 pr-3 text-sm outline-none placeholder:text-white/40 focus:bg-white/[0.12]"
              />
            </div>

            {loading ? (
              <p className="py-5 text-center text-xs text-white/45">Memuat daftar teman…</p>
            ) : filtered.length === 0 ? (
              <p className="py-5 text-center text-xs text-white/45">Teman atau grup tidak ditemukan.</p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {filtered.map((t) => {
                  const on = selected.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => toggle(t.key)}
                      className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center"
                    >
                      <div className={`relative rounded-full p-0.5 transition ${on ? 'ring-2 ring-white' : ''}`}>
                        {t.isGroup
                          ? <GroupAvatar size={48} avatar={t.avatar} />
                          : <Avatar user={{ name: t.name, avatar: t.avatar }} size={48} />}
                        {on && (
                          <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-white text-black ring-2 ring-[#141416]">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                      <span className="line-clamp-1 w-full text-[11px] font-medium text-white/80">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {selected.length > 0 && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  placeholder="Tambahkan pesan…"
                  className="min-w-0 flex-1 rounded-full bg-white/[0.08] px-4 py-2 text-sm outline-none placeholder:text-white/40 focus:bg-white/[0.12]"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="btn btn-primary !px-4 !py-2 text-sm"
                >
                  {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                  Kirim ({selected.length})
                </button>
              </div>
            )}
          </form>
        )}

        <div className="flex items-center justify-around px-4 pt-3">
          <button type="button" onClick={() => void copyLink()} className="flex flex-col items-center gap-1.5 text-xs text-white/80">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 transition active:scale-90">
              {copied ? <Check size={20} /> : <Link2 size={20} />}
            </span>
            <span>{copied ? 'Disalin' : 'Salin tautan'}</span>
          </button>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button type="button" onClick={() => void nativeShare()} className="flex flex-col items-center gap-1.5 text-xs text-white/80">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 transition active:scale-90">
                <Share2 size={20} />
              </span>
              <span>Lainnya</span>
            </button>
          )}

          {mediaFile && (
            <button type="button" onClick={() => void downloadMedia()} disabled={downloading} className="flex flex-col items-center gap-1.5 text-xs text-white/80 disabled:opacity-50">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 transition active:scale-90">
                {downloading ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
              </span>
              <span>{downloading ? 'Mengunduh…' : mediaType === 'video' ? 'Unduh Reels' : 'Unduh Foto'}</span>
            </button>
          )}
        </div>

        {sentNote && <p className="mt-3 text-center text-xs font-bold text-white/80">{sentNote}</p>}
      </div>
    </div>,
    document.body,
  );
}
