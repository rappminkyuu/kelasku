import { randomUUID } from 'crypto';
import { bad, needUser, ok } from '@/lib/api';
import { awardPost } from '@/lib/coin-db';
import { postCoins } from '@/lib/coins';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';
import { checkMedia, removeUpload } from '@/lib/files';
import { checkMusic, ensureMusic, type PostMusic } from '@/lib/music';
import type { Media } from '@/lib/types';

const HOURS = [1, 6, 24, 72, 168];

// Buat postingan: { text, media?: { file, w, h }, poll?: { options: string[], hours }, space?, album?, expiresHours? }
// Media sudah diunggah klien langsung ke R2 lewat /api/upload.
export async function POST(req: Request) {
  const me = await needUser();
  if (!me) return bad('Tamu tidak bisa membuat postingan', 403);

  const body = await req.json().catch(() => null);
  if (!body) return bad('Permintaan tidak valid');
  const space = body.space === 'random' ? 'random' : body.space === 'info' ? 'info' : 'feed';
  // Pengumuman hanya boleh dibuat admin lewat halaman Pengumuman.
  if (space === 'info' && me.role !== 'admin') return bad('Hanya admin yang bisa membuat pengumuman', 403);
  await ensureExtras();
  const text = String(body.text ?? '').trim().slice(0, 500);
  // Khusus RANDOM PICTURE: album (unggahan banyak sekaligus) dan foto yang hilang setelah 24 jam.
  const album = space === 'random' && typeof body.album === 'string' && /^[\w-]{8,40}$/.test(body.album)
    ? body.album
    : null;
  const funny = space === 'random' && body.funny === true;
  const aib = space === 'random' && body.aib === true;
  const rawHours = Number(body.expiresHours);
  const expiresHours = space === 'random' && HOURS.includes(rawHours) ? rawHours : null;

  let media: Media | null = null;
  try {
    media = await checkMedia(body.media);
    if (space === 'info' && media && media.type !== 'image') return bad('Pengumuman hanya menerima foto');
    if (space === 'random' && (!media || media.type !== 'image' || text || body.poll)) return bad('RANDOM PICTURE hanya menerima satu foto tanpa teks atau video');
  } catch (e) {
    return bad((e as Error).message);
  }

  await ensureMusic();
  let music: PostMusic | null = null;
  try {
    if (media && space === 'feed') music = await checkMusic(body.music);
  } catch (e) {
    return bad((e as Error).message);
  }

  let options: string[] = [];
  let hours = 24;
  if (body.poll) {
    options = (Array.isArray(body.poll.options) ? body.poll.options : [])
      .map((o: unknown) => String(o ?? '').trim().slice(0, 50))
      .filter(Boolean);
    hours = HOURS.includes(Number(body.poll.hours)) ? Number(body.poll.hours) : 24;
    if (media && space !== 'info') return bad('Polling tidak bisa digabung dengan foto/video');
    if (options.length < 2 || options.length > 4) return bad('Polling butuh 2–4 pilihan');
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return bad('Pilihan polling tidak boleh sama');
    if (!text) return bad('Tulis pertanyaan polling di kolom postingan');
  }
  if (!text && !media) return bad('Tulis sesuatu atau pilih foto/video');

  const id = randomUUID();
  const now = Date.now();
  const expiresAt = expiresHours ? now + expiresHours * 3600_000 : null;
  try {
    await sql.begin(async (tx) => {
      await tx`
        insert into posts (id, author_id, text, media_type, media_file, media_w, media_h, created_at, space, album, expires_at, funny, aib, music)
        values (${id}, ${me.id}, ${text}, ${media?.type ?? null}, ${media?.file ?? null}, ${media?.w ?? null}, ${media?.h ?? null}, ${now}, ${space}, ${album}, ${expiresAt}, ${funny}, ${aib}, ${music ? tx.json(music as never) : null})`;
      if (options.length) {
        await tx`insert into polls (post_id, ends_at) values (${id}, ${now + hours * 3600_000})`;
        await tx`insert into poll_options ${tx(options.map((label, position) => ({ id: randomUUID(), post_id: id, label, position })))}`;
      }
    });
  } catch (e) {
    await removeUpload(media?.file);
    throw e;
  }
  // Gagal mencatat koin tidak boleh menggagalkan postingan.
  const coins = postCoins({ space, mediaType: media?.type, music: !!music, funny, aib });
  await awardPost(me.id, id, coins).catch((e) => console.error('koin', e));
  return ok({ id });
}
