'use client';
import { confirmBox } from '@/lib/dialog';
import { ArrowLeft, ImagePlus, Lock, SendHorizonal, Trash2, TriangleAlert, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChannelInfo, ChannelMessage } from '@/lib/channels';
import { clock, dayLabel, sameDay } from '@/lib/format';
import { uploadMedia } from '@/lib/media';
import { ChannelAvatar } from './ChannelAvatar';
import { ChannelInfoSheet } from './ChannelInfo';
import { MediaView } from './MediaView';
import { RichText } from './RichText';
import { StickerImage, StickerPick } from './Stickers';

type Msg = ChannelMessage & { pending?: boolean; failed?: boolean; preview?: string; progress?: number };
const isTemp = (m: Msg) => m.id.startsWith('tmp-');
const POLL_MS = 2500;
const order = (list: Msg[]) => [...list.filter((m) => !isTemp(m)).sort((a, b) => a.createdAt - b.createdAt), ...list.filter(isTemp)];

export function ChannelRoom({
  channelId, initialChannel, initialMessages, appAdmin,
}: { channelId: string; initialChannel: ChannelInfo; initialMessages: ChannelMessage[]; appAdmin: boolean }) {
  const router = useRouter();
  const [channel, setChannel] = useState(initialChannel);
  const [msgs, setMsgs] = useState<Msg[]>(initialMessages);
  const [text, setText] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [attach, setAttach] = useState<File | null>(null);
  const [attachUrl, setAttachUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const pending = useRef(new Map<string, { file: File; url: string }>());
  const sent = useRef(new Map<string, ChannelMessage>()); // baru terkirim: jaga supaya tidak hilang sesaat oleh polling lama
  const poll = useRef<() => void>(() => {});
  const admin = channel.role === 'admin';

  useEffect(() => {
    if (!attach) return setAttachUrl(null);
    const url = URL.createObjectURL(attach);
    setAttachUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attach]);

  const toBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);
  useLayoutEffect(() => toBottom(false), [toBottom]);

  const lastLen = useRef(msgs.length);
  useEffect(() => {
    const grew = msgs.length > lastLen.current;
    lastLen.current = msgs.length;
    if (grew && (stick.current || isTemp(msgs[msgs.length - 1]))) toBottom(true);
  }, [msgs, toBottom]);

  // Polling: server mengirim 200 pesan terbaru; pesan yang dihapus admin lain ikut hilang.
  useEffect(() => {
    let stopped = false;
    let inflight = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (inflight) return;
      clearTimeout(timer);
      if (!document.hidden) {
        inflight = true;
        try {
          const res = await fetch(`/api/channels/${channelId}`, { cache: 'no-store' });
          if (res.status === 404 || res.status === 401 || res.status === 403) {
            router.replace('/saluran'); // saluran dihapus / tidak lagi mengikuti
            return;
          }
          if (res.ok && !stopped) {
            const data = (await res.json()) as { channel: ChannelInfo; messages: ChannelMessage[] };
            setChannel(data.channel);
            const ids = new Set(data.messages.map((m) => m.id));
            for (const id of ids) sent.current.delete(id);
            const cutoff = Date.now() - 15_000;
            for (const [id, m] of sent.current) if (m.createdAt < cutoff) sent.current.delete(id);
            setMsgs((prev) => order([...data.messages, ...sent.current.values(), ...prev.filter(isTemp)]));
          }
        } catch { /* jaringan putus: coba lagi */ }
        inflight = false;
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    poll.current = tick;
    timer = setTimeout(tick, POLL_MS);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [channelId, router]);

  async function deliver(tmpId: string, body: string, file?: File, sticker?: string) {
    const fail = () => setMsgs((prev) => prev.map((m) => (m.id === tmpId ? { ...m, pending: false, failed: true } : m)));
    let media: { file: string; w?: number; h?: number } | undefined;
    if (file) {
      try {
        media = await uploadMedia(file, (p) => setMsgs((prev) => prev.map((m) => (m.id === tmpId ? { ...m, progress: p } : m))));
      } catch {
        return fail();
      }
    }
    const res = await fetch(`/api/channels/${channelId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body, media, sticker }),
    }).catch(() => null);
    if (res?.ok) {
      const { message } = (await res.json()) as { message: ChannelMessage };
      const held = pending.current.get(tmpId);
      if (held) { URL.revokeObjectURL(held.url); pending.current.delete(tmpId); }
      sent.current.set(message.id, message);
      setMsgs((prev) => {
        const rest = prev.filter((m) => m.id !== tmpId);
        return order(rest.some((m) => m.id === message.id) ? rest : [...rest, message]);
      });
    } else {
      fail();
    }
  }

  function send() {
    const body = text.trim();
    const file = attach;
    if (!body && !file) return;
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let preview: string | undefined;
    if (file) {
      preview = URL.createObjectURL(file);
      pending.current.set(tmpId, { file, url: preview });
    }
    const mine: Msg = {
      id: tmpId, text: body, sticker: null, createdAt: Date.now(), pending: true, preview, progress: file ? 0 : undefined,
      media: file ? { type: file.type.startsWith('video/') ? 'video' : 'image', file: '' } : null,
    };
    setMsgs((prev) => order([...prev, mine]));
    setText('');
    setAttach(null);
    if (fileInput.current) fileInput.current.value = '';
    if (input.current) input.current.style.height = 'auto';
    void deliver(tmpId, body, file ?? undefined);
  }

  function sendSticker(file: string) {
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setMsgs((prev) => order([...prev, { id: tmpId, text: '', sticker: file, media: null, createdAt: Date.now(), pending: true }]));
    void deliver(tmpId, '', undefined, file);
  }

  function retry(m: Msg) {
    setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, failed: false, pending: true } : x)));
    void deliver(m.id, m.text, pending.current.get(m.id)?.file, m.sticker ?? undefined);
  }

  async function remove(m: Msg) {
    if (!(await confirmBox('Hapus pesan ini untuk semua pengikut?'))) return;
    const res = await fetch(`/api/channels/${channelId}/messages/${m.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) {
      sent.current.delete(m.id);
      setSelected(null);
      setMsgs((prev) => prev.filter((x) => x.id !== m.id));
    }
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const touch = matchMedia('(pointer: coarse)').matches;
    if (e.key === 'Enter' && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }
  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div className="mx-auto flex h-dvh max-w-xl flex-col border-x border-white/10 bg-black">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-white/10 bg-black/80 px-2 backdrop-blur-xl">
          <Link href="/saluran" aria-label="Kembali ke daftar saluran" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10">
            <ArrowLeft size={20} />
          </Link>
          <button onClick={() => setInfoOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 pr-2 hover:bg-white/5" aria-label="Info saluran">
            <ChannelAvatar size={40} avatar={channel.avatar} />
            <div className="min-w-0 text-left leading-tight">
              <p className="truncate text-[17px] font-extrabold">{channel.name}</p>
              <p className="truncate text-[13px] text-white/50">{channel.members} pengikut</p>
            </div>
          </button>
        </header>

        <div
          ref={scroller}
          onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140; }}
          className="flex-1 overflow-y-auto overscroll-contain px-3 py-4"
        >
          {msgs.length === 0 && (
            <p className="px-6 py-16 text-center text-sm text-white/45">
              {admin ? 'Belum ada pesan. Kirim yang pertama untuk pengikutmu.' : 'Belum ada pesan dari admin saluran.'}
            </p>
          )}
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            return (
              <div key={m.id}>
                {newDay && <p className="my-3 text-center text-[12px] font-semibold text-white/35" suppressHydrationWarning>{dayLabel(m.createdAt)}</p>}
                <div className="mt-2 flex flex-col items-center">
                  <div
                    onClick={() => admin && !isTemp(m) && setSelected((s) => (s === m.id ? null : m.id))}
                    className={`max-w-[88%] overflow-hidden whitespace-pre-wrap break-words rounded-[20px] bg-white/10 text-[15px] leading-snug ${m.media ? 'w-[min(78vw,360px)] p-1' : 'px-3.5 py-2'} ${admin && !isTemp(m) ? 'cursor-pointer' : ''} ${m.pending ? 'opacity-60' : ''} ${m.failed ? '!bg-red-500/20 ring-1 ring-red-400/50' : ''} ${selected === m.id ? 'ring-1 ring-white/40' : ''}`}
                  >
                    {m.media && (
                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <MediaView media={m.media} src={m.preview} maxH="60vh" className="rounded-2xl" />
                        {m.pending && typeof m.progress === 'number' && (
                          <div className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/50">
                            <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(m.progress * 100)}%` }} />
                          </div>
                        )}
                      </div>
                    )}
                    <div className={m.media ? 'px-2.5 pb-1 pt-1.5' : ''}>
                      {m.sticker && <StickerImage file={m.sticker} />}
                      {m.text && <RichText text={m.text} />}
                      <span className="ml-2 inline-block translate-y-[3px] text-[11px] text-white/40" suppressHydrationWarning>{clock(m.createdAt)}</span>
                    </div>
                  </div>
                  {admin && selected === m.id && (
                    <button onClick={() => remove(m)} className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-red-400 hover:underline">
                      <Trash2 size={13} /> Hapus untuk semua
                    </button>
                  )}
                  {m.failed && (
                    <button onClick={() => retry(m)} className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-red-400 hover:underline">
                      <TriangleAlert size={13} /> Gagal terkirim. Tap untuk coba lagi
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {admin ? (
          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="relative flex shrink-0 items-end gap-2 border-t border-white/10 bg-black/80 px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl"
          >
            {attach && attachUrl && (
              <div className="absolute bottom-full left-3 mb-2 flex items-center gap-2 rounded-2xl border border-white/15 bg-black/90 p-1.5 backdrop-blur">
                {attach.type.startsWith('video/')
                  ? <video src={attachUrl} muted className="h-16 w-16 rounded-xl object-cover" />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={attachUrl} alt="Lampiran" className="h-16 w-16 rounded-xl object-cover" />}
                <button type="button" onClick={() => { setAttach(null); if (fileInput.current) fileInput.current.value = ''; }} aria-label="Hapus lampiran" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
                  <X size={16} />
                </button>
              </div>
            )}
            <input ref={fileInput} type="file" accept="image/*,video/*" hidden onChange={(e) => setAttach(e.target.files?.[0] ?? null)} />
            <button type="button" onClick={() => fileInput.current?.click()} aria-label="Kirim foto atau video" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
              <ImagePlus size={21} />
            </button>
            <StickerPick onSend={sendSticker} />
            <textarea
              ref={input}
              value={text}
              rows={1}
              maxLength={2000}
              placeholder="Kirim ke pengikut (anonim)…"
              aria-label="Tulis pesan saluran"
              onChange={(e) => { setText(e.target.value); grow(e.target); }}
              onKeyDown={onKey}
              className="input max-h-[132px] flex-1 resize-none !rounded-3xl !py-2.5"
            />
            <button type="submit" disabled={!text.trim() && !attach} aria-label="Kirim" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90 disabled:bg-white/15 disabled:text-white/40">
              <SendHorizonal size={19} />
            </button>
          </form>
        ) : (
          <div className="flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-black/80 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3.5 text-[13px] text-white/50">
            <Lock size={14} /> Hanya admin saluran yang bisa mengirim pesan
          </div>
        )}
      </div>

      {infoOpen && (
        <ChannelInfoSheet
          channel={channel}
          appAdmin={appAdmin}
          onClose={() => setInfoOpen(false)}
          onChanged={() => poll.current()}
          onGone={() => { router.replace('/saluran'); router.refresh(); }}
        />
      )}
    </div>
  );
}
