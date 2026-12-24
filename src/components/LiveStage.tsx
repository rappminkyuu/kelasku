'use client';
import { Participant, Room, RoomEvent, Track, VideoPresets } from 'livekit-client';
import { FlipHorizontal2, Mic, MicOff, SendHorizonal, SwitchCamera, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Comment = { id: string; name: string; text: string };
const post = (url: string, body: object) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function LiveStage({ eventId, title, host, onClose }: { eventId: string; title: string; host: boolean; onClose: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const room = useRef<Room | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('Menyambungkan…');
  const [videos, setVideos] = useState(0);
  const [viewers, setViewers] = useState(0);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [front, setFront] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let closed = false;
    const r = new Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { facingMode: 'environment', resolution: VideoPresets.h540.resolution } });
    room.current = r;
    const add = (track: Track, from?: Participant) => {
      const el = track.attach();
      if (track.kind === Track.Kind.Video) {
        el.className = 'min-h-0 min-w-0 flex-1 object-cover';
        if (from) {
          el.dataset.owner = from.identity; // penonton mengikuti setelan mirror penyiarnya
          el.classList.toggle('-scale-x-100', from.attributes.mirror === '1');
        }
        setVideos((n) => n + 1);
      }
      stage.current?.appendChild(el);
    };
    const drop = (track: Track) => {
      track.detach().forEach((el) => el.remove());
      if (track.kind === Track.Kind.Video) setVideos((n) => n - 1);
    };
    // Penonton = peserta yang tidak boleh menyiarkan
    const count = () => setViewers([...r.remoteParticipants.values()].filter((p) => !p.permissions?.canPublish).length + (host ? 0 : 1));
    r.on(RoomEvent.TrackSubscribed, (t, _pub, from) => add(t, from))
      .on(RoomEvent.ParticipantAttributesChanged, (_changed, p) => {
        if (p.identity === r.localParticipant.identity) return;
        stage.current?.querySelectorAll(`video[data-owner="${p.identity}"]`).forEach((el) => el.classList.toggle('-scale-x-100', p.attributes.mirror === '1'));
      })
      .on(RoomEvent.TrackUnsubscribed, drop)
      .on(RoomEvent.LocalTrackPublished, (p) => p.track?.kind === Track.Kind.Video && add(p.track))
      .on(RoomEvent.LocalTrackUnpublished, (p) => p.track && drop(p.track))
      .on(RoomEvent.ParticipantConnected, count)
      .on(RoomEvent.ParticipantDisconnected, count)
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setBlocked(!r.canPlaybackAudio))
      .on(RoomEvent.Disconnected, () => !closed && setStatus('Siaran terputus. Tutup lalu buka lagi.'));
    (async () => {
      const res = await post('/api/live/token', { event: eventId, publish: host });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Gagal masuk siaran');
      if (closed) return;
      await r.connect(data.url, data.token);
      if (closed) return void r.disconnect();
      if (host) await r.localParticipant.enableCameraAndMicrophone();
      count();
      setStatus('');
    })().catch((e) => !closed && setStatus(e.name === 'NotAllowedError' ? 'Izinkan akses kamera dan mikrofon dulu.' : e.message));
    const node = stage.current;
    return () => { closed = true; r.disconnect(); node?.replaceChildren(); setVideos(0); };
  }, [eventId, host]);

  // Penyiar membagikan setelan mirror ke penonton
  useEffect(() => {
    if (host && !status) room.current?.localParticipant.setAttributes({ mirror: mirror ? '1' : '0' }).catch(() => setError('Setelan mirror belum sampai ke penonton'));
  }, [host, status, mirror]);

  useEffect(() => {
    const load = () => fetch(`/api/live/comments?event=${eventId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null)).then((d) => d && setComments(d.comments)).catch(() => {});
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [eventId]);

  const last = comments[comments.length - 1]?.id;
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last]);

  async function send() {
    const value = text.trim();
    if (!value) return;
    setText(''); setError('');
    const res = await post('/api/live/comments', { event: eventId, text: value }).catch(() => null);
    if (!res?.ok) { setText(value); setError('Komentar gagal terkirim'); }
  }
  async function toggleMic() {
    await room.current?.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  }
  async function flip() {
    const track = room.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    if (!track) return;
    await track.restartTrack({ facingMode: front ? 'environment' : 'user' });
    setMirror(!front); // bawaan: kamera depan mirror, belakang tidak
    setFront(!front);
  }

  const round = 'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/50';
  return (
    <div className="fixed inset-0 z-[60] bg-black">
      <div className="relative mx-auto h-dvh max-w-xl overflow-hidden">
        <div ref={stage} className={`flex h-full flex-col ${mirror ? '[&_video]:-scale-x-100' : ''}`} />
        {(status || videos < 1) && <p className="absolute inset-0 grid place-items-center px-8 text-center text-sm text-white/70">{status || 'Menunggu penyiar…'}</p>}

        <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent p-3 pt-[max(env(safe-area-inset-top),12px)]">
          {videos > 0 && <span className="rounded-md bg-red-600 px-2 py-0.5 text-xs font-extrabold">LIVE</span>}
          <p className="min-w-0 flex-1 truncate text-sm font-bold">{title}</p>
          <span className="shrink-0 text-xs text-white/70">{viewers} penonton</span>
          {host && <button onClick={toggleMic} aria-label={muted ? 'Nyalakan mikrofon' : 'Matikan mikrofon'} className={round}>{muted ? <MicOff size={18} /> : <Mic size={18} />}</button>}
          {host && <button onClick={flip} aria-label="Ganti kamera" className={round}><SwitchCamera size={18} /></button>}
          {host && <button onClick={() => setMirror((m) => !m)} aria-label="Mirror" aria-pressed={mirror} className={mirror ? 'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-black' : round}><FlipHorizontal2 size={18} /></button>}
          <button onClick={onClose} aria-label={host ? 'Akhiri siaranku' : 'Tutup'} className={round}><X size={20} /></button>
        </div>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pb-[max(env(safe-area-inset-bottom),12px)]">
          {blocked && <button onClick={() => room.current?.startAudio()} className="mb-2 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-sm font-bold text-black"><Volume2 size={16} /> Nyalakan suara</button>}
          <div ref={list} className="max-h-[30dvh] space-y-1.5 overflow-y-auto pr-12 text-sm">
            {comments.map((c) => <p key={c.id} className="break-words drop-shadow"><b className="text-white/70">{c.name}</b> {c.text}</p>)}
          </div>
          {error && <p role="alert" className="mt-1 text-sm text-red-400">{error}</p>}
          <div className="mt-2 flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} maxLength={200} placeholder="Tulis komentar" className="min-w-0 flex-1 rounded-full bg-white/15 px-4 py-2" />
            <button onClick={send} aria-label="Kirim komentar" className={round}><SendHorizonal size={18} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
