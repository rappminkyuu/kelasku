// lamejs versi npm error "MPEGMode is not defined" kalau di-bundle Next.js,
// jadi dipakai build browser resminya yang berdiri sendiri.
const LAME_URL = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';

type Mp3Encoder = {
  encodeBuffer(left: Int16Array, right?: Int16Array): Int8Array;
  flush(): Int8Array;
};
type Lame = { Mp3Encoder: new (channels: number, sampleRate: number, kbps: number) => Mp3Encoder };

function loadLame(): Promise<Lame> {
  const w = window as unknown as { lamejs?: Lame };
  if (w.lamejs) return Promise.resolve(w.lamejs);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => { script.remove(); reject(new Error('Gagal memuat encoder MP3. Cek koneksi lalu coba lagi.')); };
    script.src = LAME_URL;
    script.onload = () => (w.lamejs ? resolve(w.lamejs) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
}

/** Decode audio from a local video and encode it as MP3 in the browser. */
export async function videoToMp3(file: File, onProgress?: (value: number) => void): Promise<File> {
  if (!file.type.startsWith('video/') && !/\.mp4$/i.test(file.name)) {
    throw new Error('Pilih video MP4 terlebih dahulu.');
  }
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) throw new Error('Browser ini belum mendukung konversi audio.');
  const context: AudioContext = new AudioContextClass();
  try {
    const lame = await loadLame();
    const decoded = await context.decodeAudioData(await file.arrayBuffer()).catch(() => {
      throw new Error('Audio di video ini tidak bisa dibaca. Pastikan videonya ada suara, atau coba video lain.');
    });
    const channels = Math.min(2, decoded.numberOfChannels);
    const sampleRate = decoded.sampleRate;
    const encoder = new lame.Mp3Encoder(channels, sampleRate, 192);
    const left = decoded.getChannelData(0);
    const right = channels > 1 ? decoded.getChannelData(1) : left;
    const block = 1152;
    const chunks: ArrayBuffer[] = [];
    const toInt16 = (data: Float32Array, start: number, end: number) => {
      const out = new Int16Array(end - start);
      for (let i = start; i < end; i++) {
        const s = Math.max(-1, Math.min(1, data[i]));
        out[i - start] = s < 0 ? s * 32768 : s * 32767;
      }
      return out;
    };
    for (let i = 0; i < left.length; i += block) {
      const end = Math.min(i + block, left.length);
      const mp3 = channels > 1
        ? encoder.encodeBuffer(toInt16(left, i, end), toInt16(right, i, end))
        : encoder.encodeBuffer(toInt16(left, i, end));
      if (mp3.length) {
        const bytes = new Uint8Array(mp3.length);
        bytes.set(mp3);
        chunks.push(bytes.buffer);
      }
      if (i % (block * 80) === 0) {
        onProgress?.(Math.min(0.95, i / left.length));
        await new Promise((r) => setTimeout(r)); // beri jeda supaya progress bar bergerak
      }
    }
    const tail = encoder.flush();
    if (tail.length) {
      const bytes = new Uint8Array(tail.length);
      bytes.set(tail);
      chunks.push(bytes.buffer);
    }
    onProgress?.(1);
    return new File(chunks, `${file.name.replace(/\.[^.]+$/, '') || 'lagu'}.mp3`, { type: 'audio/mpeg' });
  } finally {
    await context.close().catch(() => undefined);
  }
}
