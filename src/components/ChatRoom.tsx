'use client';
import { AppleEmoji } from './AppleEmoji';
import { ArrowLeft, BookmarkPlus, Check, ImagePlus, Mic, Reply, SendHorizonal, SmilePlus, Sticker, TriangleAlert, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clock, dayLabel, handleOf, sameDay } from '@/lib/format';
import { mediaUrl, uploadMedia } from '@/lib/media';
import type { ChatInfo, MessageView, Presence, ReactionView, ReplyRef } from '@/lib/social';
import { Avatar } from './Avatar';
import { GroupAvatar } from './GroupAvatar';
import { GroupInfo } from './GroupInfo';
import { MediaView } from './MediaView';
import { MessageMenu } from './MessageMenu';
import { StickerPanel } from './StickerPanel';
import { StoryMentionCard } from './StoryMentionCard';
import { SwipeReply } from './SwipeReply';
import { VoicePlayer } from './VoicePlayer';
import { VoiceRecorder } from './VoiceRecorder';
import { UserName } from './UserName';

type Msg = MessageView & { pending?: boolean; failed?: boolean; preview?: string; progress?: number };
const isTemp = (m: Msg) => m.id.startsWith('tmp-');
const POLL_MS = 2500;

const lastSeenLabel = (ts: number) => {
  const day = dayLabel(ts).replace(/^(Hari|Kemarin)/, (w) => w.toLowerCase());
  return `terakhir dilihat ${day} ${clock(ts)}`;
};

/** Pesan sungguhan urut waktu server; pesan yang sedang dikirim selalu di paling bawah. */
const order = (list: Msg[]) => [
  ...list.filter((m) => !isTemp(m)).sort((a, b) => a.createdAt - b.createdAt),
  ...list.filter(isTemp),
];

type Reactions = Record<string, ReactionView[]>;

const labelOf = (m: { text: string; sticker: string | boolean | null; media: { type: string } | string | null }) => {
  if (m.text) return m.text;
  if (m.sticker) return 'Stiker';
  if (!m.media) return 'Pesan';
  const kind = typeof m.media === 'string' ? m.media : m.media.type;
  return kind === 'audio' ? 'Pesan suara' : kind === 'video' ? 'Video' : 'Foto';
};

const refOf = (m: Msg): ReplyRef => ({
  id: m.id, senderId: m.sender.id, senderName: m.sender.name, text: m.text, media: m.media?.type ?? null, sticker: !!m.sticker,
});

/** Pasang / ganti / lepas reaksiku secara lokal (sama aturannya dengan server: emoji sama = lepas). */
function toggled(list: ReactionView[], emoji: string): ReactionView[] {
  const current = list.find((r) => r.mine)?.emoji;
  let next = list.map((r) => (r.mine ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0);
  if (current !== emoji) {
    const hit = next.find((r) => r.emoji === emoji);
    next = hit ? next.map((r) => (r === hit ? { ...r, count: r.count + 1, mine: true } : r)) : [...next, { emoji, count: 1, mine: true }];
  }
  return next;
}

export function ChatRoom({
  chatId, initialChat, initialMessages, initialReactions, meId, initialPresence,
}: { chatId: string; initialChat: ChatInfo; initialMessages: MessageView[]; initialReactions: Reactions; meId: string; initialPresence: Presence }) {
  const router = useRouter();
  const [chat, setChat] = useState(initialChat);
  const [presence, setPresence] = useState(initialPresence);
  const typingSent = useRef(0); // kapan terakhir memberi tahu "sedang mengetik" (0 = tidak)
  const typingIdle = useRef<ReturnType<typeof setTimeout>>();
  const [msgs, setMsgs] = useState<Msg[]>(initialMessages);
  const [text, setText] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const [stickers, setStickers] = useState(false);
  const [recording, setRecording] = useState(false);
  const [reactions, setReactions] = useState<Reactions>(initialReactions);
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [menuFor, setMenuFor] = useState<Msg | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [attach, setAttach] = useState<File | null>(null);
  const [attachUrl, setAttachUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef(new Map<string, { file: File; url: string; dur?: number; wave?: string }>()); // lampiran yang sedang dikirim

  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true); // pengguna sedang di dasar percakapan?
  const lastTs = useRef(initialMessages.reduce((n, m) => Math.max(n, m.createdAt), 0));
  const poll = useRef<() => void>(() => {});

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

  // Gulir ke bawah saat ada pesan baru, kecuali pengguna sedang membaca pesan lama.
  const lastLen = useRef(msgs.length);
  useEffect(() => {
    const grew = msgs.length > lastLen.current;
    lastLen.current = msgs.length;
    if (grew && (stick.current || msgs[msgs.length - 1]?.mine)) toBottom(true);
  }, [msgs, toBottom]);

  // Polling pesan baru. Satu rantai timer saja, berhenti saat tab tersembunyi.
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
          const res = await fetch(`/api/chats/${chatId}?after=${lastTs.current}`, { cache: 'no-store' });
          if (res.status === 404 || res.status === 401) {
            router.replace('/chat'); // dikeluarkan dari grup / sesi habis
            return;
          }
          if (res.ok && !stopped) {
            const data = (await res.json()) as { chat: ChatInfo; messages: MessageView[]; reactions?: Reactions; presence: Presence };
            setChat(data.chat);
            setPresence(data.presence);
            if (data.reactions) setReactions(data.reactions);
            if (data.messages.length) {
              lastTs.current = Math.max(lastTs.current, ...data.messages.map((m) => m.createdAt));
              setMsgs((prev) => {
                const have = new Set(prev.map((m) => m.id));
                const add = data.messages.filter((m) => !have.has(m.id));
                return add.length ? order([...prev, ...add]) : prev;
              });
            }
          }
        } catch {
          setPresence((p) => ({ ...p, other: null, typing: [], onlineCount: 0 })); // jaringan putus: jangan tampilkan status basi
        }
        inflight = false;
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };

    poll.current = tick;
    timer = setTimeout(tick, POLL_MS);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [chatId, router]);

  const postTyping = useCallback((on: boolean) => {
    void fetch(`/api/chats/${chatId}/typing`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }), keepalive: true,
    }).catch(() => {});
  }, [chatId]);

  const stopTyping = useCallback(() => {
    clearTimeout(typingIdle.current);
    if (!typingSent.current) return;
    typingSent.current = 0;
    postTyping(false);
  }, [postTyping]);

  /** Dipanggil tiap ketikan; server hanya diberi tahu paling sering tiap 3 detik. */
  function noteTyping(value: string) {
    if (!value.trim()) return stopTyping();
    if (Date.now() - typingSent.current > 3000) {
      typingSent.current = Date.now();
      postTyping(true);
    }
    clearTimeout(typingIdle.current);
    typingIdle.current = setTimeout(stopTyping, 4000);
  }

  useEffect(() => stopTyping, [stopTyping]);

  // Gelembung "mengetik" ikut terlihat kalau kamu sedang di dasar percakapan.
  const someoneTyping = presence.typing.length > 0;
  useEffect(() => {
    if (someoneTyping && stick.current) toBottom(true);
  }, [someoneTyping, toBottom]);

  async function deliver(tmpId: string, body: string, file?: File, sticker?: string, replyToId?: string) {
    const fail = () => setMsgs((prev) => prev.map((m) => (m.id === tmpId ? { ...m, pending: false, failed: true } : m)));
    let media: { file: string; w?: number; h?: number; dur?: number; wave?: string } | undefined;
    if (file) {
      try {
        // Lampiran diunggah ASLI langsung ke R2, baru pesannya dikirim.
        media = await uploadMedia(file, (p) => setMsgs((prev) => prev.map((m) => (m.id === tmpId ? { ...m, progress: p } : m))));
        const held = pending.current.get(tmpId);
        if (held?.dur) media = { ...media, dur: held.dur, wave: held.wave };
      } catch {
        return fail();
      }
    }
    const res = await fetch(`/api/chats/${chatId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body, media, sticker, replyTo: replyToId }),
    }).catch(() => null);
    if (res?.ok) {
      const { message } = (await res.json()) as { message: MessageView };
      lastTs.current = Math.max(lastTs.current, message.createdAt);
      const held = pending.current.get(tmpId);
      if (held) { URL.revokeObjectURL(held.url); pending.current.delete(tmpId); }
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
    const me = chat.members.find((m) => m.id === meId);
    const reply = replyTo;
    let preview: string | undefined;
    if (file) {
      preview = URL.createObjectURL(file);
      pending.current.set(tmpId, { file, url: preview });
    }
    const mine: Msg = {
      id: tmpId, text: body, system: false, createdAt: Date.now(), mine: true, pending: true, sticker: null, replyTo: reply ? refOf(reply) : null,
      media: file ? { type: file.type.startsWith('video/') ? 'video' : 'image', file: '' } : null,
      preview, progress: file ? 0 : undefined,
      sender: me ?? { id: meId, role: 'student', name: 'Kamu', bio: '', avatar: null, cover: null },
    };
    stopTyping();
    setMsgs((prev) => order([...prev, mine]));
    setText('');
    setReplyTo(null);
    setAttach(null);
    if (fileInput.current) fileInput.current.value = '';
    if (input.current) input.current.style.height = 'auto';
    void deliver(tmpId, body, file ?? undefined, undefined, reply?.id);
  }

  /** Pesan suara dari perekam: tampil dulu di daftar (bisa diputar dari file lokal), diunggah, lalu dikirim. */
  function sendVoice(file: File, dur: number, wave?: string) {
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const me = chat.members.find((m) => m.id === meId);
    const reply = replyTo;
    const url = URL.createObjectURL(file);
    pending.current.set(tmpId, { file, url, dur, wave });
    const mine: Msg = {
      id: tmpId, text: '', system: false, createdAt: Date.now(), mine: true, pending: true, sticker: null, replyTo: reply ? refOf(reply) : null,
      media: { type: 'audio', file: '', dur, wave }, preview: url, progress: 0,
      sender: me ?? { id: meId, role: 'student', name: 'Kamu', bio: '', avatar: null, cover: null },
    };
    setMsgs((prev) => order([...prev, mine]));
    setReplyTo(null);
    setRecording(false);
    void deliver(tmpId, '', file, undefined, reply?.id);
  }

  function sendSticker(file: string) {
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const me = chat.members.find((m) => m.id === meId);
    const reply = replyTo;
    const mine: Msg = {
      id: tmpId, text: '', system: false, createdAt: Date.now(), mine: true, pending: true, media: null, sticker: file, replyTo: reply ? refOf(reply) : null,
      sender: me ?? { id: meId, role: 'student', name: 'Kamu', bio: '', avatar: null, cover: null },
    };
    setMsgs((prev) => order([...prev, mine]));
    setReplyTo(null);
    void deliver(tmpId, '', undefined, file, reply?.id);
  }

  function retry(m: Msg) {
    setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, failed: false, pending: true } : x)));
    void deliver(m.id, m.text, pending.current.get(m.id)?.file, m.sticker ?? undefined, m.replyTo?.id);
  }

  function startReply(m: Msg) {
    if (isTemp(m) || m.system) return;
    setMenuFor(null);
    setReplyTo(m);
    input.current?.focus();
  }

  async function react(m: Msg, emoji: string) {
    if (isTemp(m)) return;
    const before = reactions[m.id] ?? [];
    setReactions((prev) => ({ ...prev, [m.id]: toggled(before, emoji) }));
    const res = await fetch(`/api/chats/${chatId}/messages/${m.id}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    }).catch(() => null);
    if (res?.ok) {
      const { reactions: fresh } = (await res.json()) as { reactions: ReactionView[] };
      setReactions((prev) => ({ ...prev, [m.id]: fresh }));
    } else {
      setReactions((prev) => ({ ...prev, [m.id]: before })); // gagal: kembalikan
    }
  }

  /** Ketuk kutipan -> gulir ke pesan aslinya dan sorot sebentar. */
  function jump(id: string) {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlash(id);
    setTimeout(() => setFlash((f) => (f === id ? null : f)), 1200);
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Di HP Enter = baris baru; di komputer Enter = kirim (Shift+Enter = baris baru).
    const touch = matchMedia('(pointer: coarse)').matches;
    if (e.key === 'Enter' && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function grow(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  const isGroup = chat.kind === 'group';
  const profileHref = chat.other && chat.other.id !== 'gone' ? `/u/${chat.other.id}` : null;

  const typingLabel = !someoneTyping ? null
    : !isGroup ? 'sedang mengetik…'
    : presence.typing.length === 1 ? `${presence.typing[0].split(' ')[0]} sedang mengetik…`
    : `${presence.typing.length} orang sedang mengetik…`;
  const seen = presence.other;
  const statusLabel = isGroup
    ? `${chat.members.length} anggota${presence.onlineCount > 1 ? `, ${presence.onlineCount} online` : ''}`
    : seen?.online ? 'online'
    : seen?.lastSeen ? lastSeenLabel(seen.lastSeen)
    : chat.other ? handleOf(chat.other.name) : '';

  const headerBody = (
    <>
      {chat.other ? <Avatar user={chat.other} size={40} /> : <GroupAvatar size={40} avatar={chat.avatar} />}
      <div className="min-w-0 text-left leading-tight">
        {chat.other
          ? <UserName user={chat.other} className="text-[17px] font-extrabold" badge={16} />
          : <p className="truncate text-[17px] font-extrabold">{chat.title}</p>}
        <p className={`truncate text-[13px] ${typingLabel || seen?.online ? 'text-green-400' : 'text-white/50'}`} aria-live="polite" suppressHydrationWarning>
          {typingLabel ?? statusLabel}
        </p>
      </div>
    </>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <div className="mx-auto flex h-dvh max-w-xl flex-col border-x border-white/10 bg-black">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-white/10 bg-black/80 px-2 backdrop-blur-xl">
          <Link href="/chat" aria-label="Kembali ke daftar pesan" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10">
            <ArrowLeft size={20} />
          </Link>
          {isGroup ? (
            <button onClick={() => setInfoOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 pr-2 hover:bg-white/5" aria-label="Info grup">
              {headerBody}
            </button>
          ) : profileHref ? (
            <Link href={profileHref} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 pr-2 hover:bg-white/5">{headerBody}</Link>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-3 py-1">{headerBody}</div>
          )}
        </header>

        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
          }}
          className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-4"
        >
          {msgs.length === 0 && (
            <p className="px-6 py-16 text-center text-sm text-white/45">
              Belum ada pesan. Sapa {isGroup ? 'grupmu' : chat.other?.name.split(' ')[0] ?? 'temanmu'} duluan 👋
            </p>
          )}
          {msgs.map((m, i) => {
            const prev = msgs[i - 1];
            const next = msgs[i + 1];
            const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
            const groupedWithPrev = !!prev && !newDay && !prev.system && !m.system && prev.sender.id === m.sender.id;
            const groupedWithNext = !!next && sameDay(next.createdAt, m.createdAt) && !next.system && !m.system && next.sender.id === m.sender.id;
            return (
              <div key={m.id} id={`msg-${m.id}`} className={`rounded-xl transition-colors duration-500 ${flash === m.id ? 'bg-white/15' : ''}`}>
                {newDay && (
                  <p className="my-3 text-center text-[12px] font-semibold text-white/35" suppressHydrationWarning>{dayLabel(m.createdAt)}</p>
                )}
                {m.system ? (
                  <p className="my-2 px-6 text-center text-[12.5px] text-white/45">{m.text}</p>
                ) : (
                  <Bubble
                    m={m}
                    meId={meId}
                    isGroup={isGroup}
                    showName={isGroup && !m.mine && !groupedWithPrev}
                    showAvatar={isGroup && !m.mine && !groupedWithNext}
                    tight={groupedWithPrev}
                    reactions={reactions[m.id] ?? []}
                    onRetry={() => retry(m)}
                    onReply={() => startReply(m)}
                    onMenu={() => setMenuFor(m)}
                    onReact={(emoji) => void react(m, emoji)}
                    onJump={jump}
                  />
                )}
              </div>
            );
          })}
          {someoneTyping && (
            <div className="mt-2.5 flex w-fit gap-1 rounded-[20px] rounded-bl-md bg-white/10 px-4 py-3.5" aria-hidden>
              {[0, 150, 300].map((d) => (
                <span key={d} className="h-2 w-2 rounded-full bg-white/60 motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          )}
        </div>

        {replyTo && (
          <div className="flex shrink-0 items-center gap-3 border-t border-white/10 bg-black/80 px-4 py-2 backdrop-blur-xl">
            <Reply size={18} className="shrink-0 text-white/50" />
            <div className="min-w-0 flex-1 border-l-4 border-white/60 pl-2.5 text-[13px] leading-tight">
              <p className="truncate font-bold">{replyTo.mine ? 'Kamu' : replyTo.sender.name}</p>
              <p className="truncate text-white/60">{labelOf(replyTo)}</p>
            </div>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Batal membalas" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/10">
              <X size={16} />
            </button>
          </div>
        )}
        {recording ? (
          <VoiceRecorder onSend={sendVoice} onClose={() => setRecording(false)} />
        ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          className="relative flex shrink-0 items-end gap-2 border-t border-white/10 bg-black/80 px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl"
        >
          {attach && attachUrl && (
            <div className={`absolute bottom-full left-3 flex items-center gap-2 rounded-2xl border border-white/15 bg-black/90 p-1.5 backdrop-blur ${replyTo ? "mb-16" : "mb-2"}`}>
              {attach.type.startsWith('video/')
                ? <video src={attachUrl} muted className="h-16 w-16 rounded-xl object-cover" />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={attachUrl} alt="Lampiran" className="h-16 w-16 rounded-xl object-cover" />}
              <button type="button" onClick={() => { setAttach(null); if (fileInput.current) fileInput.current.value = ''; }} aria-label="Hapus lampiran" className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
                <X size={16} />
              </button>
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/*,video/*"
            hidden
            onChange={(e) => setAttach(e.target.files?.[0] ?? null)}
          />
          <button type="button" onClick={() => fileInput.current?.click()} aria-label="Kirim foto atau video" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
            <ImagePlus size={21} />
          </button>
          <button type="button" onClick={() => setStickers((o) => !o)} aria-pressed={stickers} aria-label="Stiker" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/10 ${stickers ? 'bg-white/10' : ''}`}>
            <Sticker size={21} />
          </button>
          <textarea
            ref={input}
            value={text}
            rows={1}
            maxLength={2000}
            placeholder="Tulis pesan…"
            aria-label="Tulis pesan"
            onChange={(e) => { setText(e.target.value); grow(e.target); noteTyping(e.target.value); }}
            onBlur={stopTyping}
            onKeyDown={onKey}
            className="input max-h-[132px] flex-1 resize-none !rounded-3xl !py-2.5"
          />
          {text.trim() || attach ? (
            <button
              type="submit"
              aria-label="Kirim"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90"
            >
              <SendHorizonal size={19} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setStickers(false); setRecording(true); }}
              aria-label="Rekam pesan suara"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-black transition active:scale-90"
            >
              <Mic size={19} />
            </button>
          )}
        </form>
        )}
        {stickers && !recording && <StickerPanel onSend={sendSticker} onClose={() => setStickers(false)} />}
      </div>

      {menuFor && (
        <MessageMenu
          label={`${menuFor.mine ? 'Kamu' : menuFor.sender.name}: ${labelOf(menuFor)}`}
          text={menuFor.text}
          mineEmoji={(reactions[menuFor.id] ?? []).find((r) => r.mine)?.emoji ?? null}
          onReact={(emoji) => void react(menuFor, emoji)}
          onReply={() => startReply(menuFor)}
          onClose={() => setMenuFor(null)}
        />
      )}

      {infoOpen && isGroup && (
        <GroupInfo chat={chat} meId={meId} onClose={() => setInfoOpen(false)} onChanged={() => poll.current()} onLeft={() => router.replace('/chat')} />
      )}
    </div>
  );
}

interface BubbleProps {
  m: Msg;
  meId: string;
  isGroup: boolean;
  showName: boolean;
  showAvatar: boolean;
  tight: boolean;
  reactions: ReactionView[];
  onRetry: () => void;
  onReply: () => void;
  onMenu: () => void;
  onReact: (emoji: string) => void;
  onJump: (id: string) => void;
}

function Bubble(props: BubbleProps) {
  const locked = isTemp(props.m) || props.m.failed;
  return (
    <SwipeReply disabled={locked} onReply={props.onReply} onMenu={props.onMenu}>
      <BubbleBody {...props} />
    </SwipeReply>
  );
}

/** Kutipan pesan yang dibalas, di atas isi gelembung. */
function Quote({ r, meId, mine, onJump }: { r: ReplyRef; meId: string; mine: boolean; onJump: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onJump(r.id)}
      className={`block w-full rounded-xl border-l-4 px-2.5 py-1.5 text-left text-[13px] leading-tight ${mine ? 'border-black/60 bg-black/10' : 'border-white/60 bg-white/10'}`}
    >
      <span className="block truncate font-bold">{r.senderId === meId ? 'Kamu' : r.senderName}</span>
      <span className={`block truncate ${mine ? 'text-black/65' : 'text-white/65'}`}>{labelOf({ text: r.text, sticker: r.sticker, media: r.media })}</span>
    </button>
  );
}

/** Reaksi emoji di bawah gelembung. Ketuk satu = pasang / lepas reaksi itu. */
function ReactionChips({ list, mine, onReact }: { list: ReactionView[]; mine: boolean; onReact: (emoji: string) => void }) {
  if (!list.length) return null;
  return (
    <div className={`relative z-10 -mt-1.5 mb-1 flex flex-wrap gap-1 ${mine ? 'justify-end pr-2' : 'pl-2'}`}>
      {list.map((r) => (
        <button
          key={r.emoji}
          type="button"
          onClick={() => onReact(r.emoji)}
          aria-label={`${r.emoji} ${r.count}`}
          aria-pressed={r.mine}
          className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[12px] leading-none ${r.mine ? 'border-white/60 bg-neutral-800' : 'border-white/15 bg-neutral-900'}`}
        >
          <span><AppleEmoji text={r.emoji} /></span>
          {r.count > 1 && <span className="font-semibold text-white/80">{r.count}</span>}
        </button>
      ))}
    </div>
  );
}

function BubbleBody({
  m, meId, isGroup, showName, showAvatar, tight, reactions, onRetry, onMenu, onReact, onJump,
}: BubbleProps) {
  const mine = m.mine;
  const voice = m.media?.type === 'audio';
  /** Tombol di samping pesan untuk komputer (di HP pakai tahan lama / geser). */
  const hover = !isTemp(m) && (
    <button type="button" onClick={onMenu} aria-label="Opsi pesan" className="hidden h-7 w-7 shrink-0 self-center place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white md:group-hover:grid">
      <SmilePlus size={16} />
    </button>
  );
  const [menu, setMenu] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save(file: string) {
    const res = await fetch('/api/stickers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file }) }).catch(() => null);
    if (res?.ok) { setSaved(true); setTimeout(() => setMenu(false), 1200); }
  }

  if (m.sticker) {
    return (
      <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${tight ? 'mt-0.5' : 'mt-2.5'}`}>
        {isGroup && !mine && <div className="w-7 shrink-0">{showAvatar && <Avatar user={m.sender} size={28} />}</div>}
        {mine && hover}
        <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
          {showName && <span className="mb-0.5 ml-1 text-[12px] font-semibold text-white/50">{m.sender.name}</span>}
          {m.replyTo && (
            <div className="mb-1 w-44 rounded-2xl bg-white/10 p-1">
              <Quote r={m.replyTo} meId={meId} mine={false} onJump={onJump} />
            </div>
          )}
          <button type="button" disabled={mine || m.pending} onClick={() => setMenu((v) => !v)} className={`block ${m.pending ? 'opacity-60' : ''} ${m.failed ? 'rounded-2xl ring-1 ring-red-400/50' : ''}`} aria-label="Stiker">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(m.sticker)} alt="Stiker" draggable={false} className="h-36 w-36 object-contain" />
          </button>
          <span className="mx-1 text-[11px] text-white/40" suppressHydrationWarning>{clock(m.createdAt)}</span>
          <ReactionChips list={reactions} mine={mine} onReact={onReact} />
          {menu && !mine && (
            <button onClick={() => !saved && save(m.sticker!)} className="mt-1 flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[12px] font-bold hover:bg-white/15">
              {saved ? <><Check size={14} /> Tersimpan di stikerku</> : <><BookmarkPlus size={14} /> Simpan ke stikerku</>}
            </button>
          )}
          {m.failed && (
            <button onClick={onRetry} className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-red-400 hover:underline">
              <TriangleAlert size={13} /> Gagal terkirim. Tap untuk coba lagi
            </button>
          )}
        </div>
        {!mine && hover}
      </div>
    );
  }

  return (
    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${tight ? 'mt-0.5' : 'mt-2.5'}`}>
      {isGroup && !mine && (
        <div className="w-7 shrink-0">{showAvatar && <Avatar user={m.sender} size={28} />}</div>
      )}
      {mine && hover}
      <div className={`flex max-w-[78%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        {showName && <span className="mb-0.5 ml-1 text-[12px] font-semibold text-white/50">{m.sender.name}</span>}
        <div
          className={`overflow-hidden whitespace-pre-wrap break-words rounded-[20px] text-[15px] leading-snug ${voice ? 'w-[min(72vw,280px)] px-3 py-2' : m.media ? 'w-[min(72vw,320px)] p-1' : 'px-3.5 py-2'} ${
            mine ? 'rounded-br-md bg-white text-black' : 'rounded-bl-md bg-white/10'
          } ${m.pending ? 'opacity-60' : ''} ${m.failed ? '!bg-red-500/20 !text-white ring-1 ring-red-400/50' : ''}`}
        >
          {m.story?.kind === 'mention' && <StoryMentionCard story={m.story} mine={mine} />}
          {m.story && m.story.kind !== 'mention' && (
            <div className={`mb-1.5 mt-0.5 flex items-center gap-2 rounded-xl border-l-4 px-2.5 py-1.5 text-[13px] ${mine ? 'border-black/60 bg-black/10' : 'border-white/60 bg-white/10'}`}>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-bold">{mine ? 'Kamu membalas story' : 'Membalas storymu'}</span>
                {!m.story.media && <span className="block opacity-65">Story sudah tidak tersedia</span>}
              </span>
              {m.story.media?.type === 'image' && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(m.story.media.file)} alt="Story" className="h-14 w-10 rounded-md object-cover" />
              )}
              {m.story.media?.type === 'video' && <video src={mediaUrl(m.story.media.file)} muted preload="metadata" className="h-14 w-10 rounded-md object-cover" />}
            </div>
          )}
          {m.replyTo && (
            <div className={m.media && !voice ? 'p-1 pb-1.5' : 'mb-1.5 mt-0.5'}>
              <Quote r={m.replyTo} meId={meId} mine={mine} onJump={onJump} />
            </div>
          )}
          {voice && m.media && (
            <VoicePlayer url={m.preview ?? mediaUrl(m.media.file)} dur={m.media.dur} wave={m.media.wave} mine={mine} uploading={m.pending ? m.progress : undefined} />
          )}
          {m.media && !voice && (
            <div className="relative">
              <MediaView media={m.media} src={m.preview} maxH="60vh" className="rounded-2xl" />
              {m.pending && typeof m.progress === 'number' && (
                <div className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/50">
                  <div className="h-full bg-white transition-[width]" style={{ width: `${Math.round(m.progress * 100)}%` }} />
                </div>
              )}
            </div>
          )}
          <div className={voice ? 'text-right' : m.media ? 'px-2.5 pb-1 pt-1.5' : ''}>
            {m.story?.kind !== 'mention' && <AppleEmoji text={m.text} />}
            <span className={`ml-2 inline-block translate-y-[3px] text-[11px] ${mine && !m.failed ? 'text-black/45' : 'text-white/40'}`} suppressHydrationWarning>
              {clock(m.createdAt)}
            </span>
          </div>
        </div>
        <ReactionChips list={reactions} mine={mine} onReact={onReact} />
        {m.failed && (
          <button onClick={onRetry} className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-red-400 hover:underline">
            <TriangleAlert size={13} /> Gagal terkirim. Tap untuk coba lagi
          </button>
        )}
      </div>
      {!mine && hover}
    </div>
  );
}