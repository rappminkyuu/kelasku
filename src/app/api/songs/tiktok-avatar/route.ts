import { bad, needUser } from '@/lib/api';

export const dynamic = 'force-dynamic';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const get = (url: string) => fetch(url, { headers: { 'User-Agent': UA }, cache: 'no-store', signal: AbortSignal.timeout(8000) });

/** Ambil username dari "@nama", link profil/video, atau link pendek vt.tiktok.com. */
async function findUsername(input: string): Promise<string | null> {
  const direct = input.match(/^@([\w.]{2,24})$/);
  if (direct) return direct[1];
  const link = input.match(/https?:\/\/[^\s]+/)?.[0] ?? (/tiktok\.com\//i.test(input) ? `https://${input}` : '');
  if (!link) return null;
  let url = new URL(link);
  if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) return null;
  if (!url.pathname.startsWith('/@')) url = new URL((await get(url.href)).url);
  return url.pathname.match(/^\/@([\w.]{2,24})/)?.[1] ?? null;
}

// Sumber utama: ttsave.app (halaman https://ttsave.app/id/profile).
async function fromTtsave(user: string): Promise<string | null> {
  const res = await fetch('https://ttsave.app/download', {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*', Origin: 'https://ttsave.app', Referer: 'https://ttsave.app/id/profile' },
    body: JSON.stringify({ query: `https://www.tiktok.com/@${user}`, language_id: '2' }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = (await res.text()).replace(/&amp;/g, '&');
  const links = html.match(/https:\/\/[^"'\s<>\\]*tiktokcdn[^"'\s<>\\]*/g) ?? [];
  return links.find((l) => /avt-/.test(l)) ?? null; // "avt" = foto profil
}

async function fromPage(user: string): Promise<string | null> {
  const html = await (await get(`https://www.tiktok.com/@${user}`)).text();
  const raw = html.match(/"avatarLarger":("(?:[^"\\]|\\.)*")/)?.[1];
  return raw ? (JSON.parse(raw) as string) : null;
}

// Cadangan kalau TikTok memblokir server.
async function fromTikwm(user: string): Promise<string | null> {
  const data = await (await get(`https://www.tikwm.com/api/user/info?unique_id=${user}`)).json();
  const src = data?.data?.user?.avatarLarger;
  return src ? new URL(src, 'https://www.tikwm.com').href : null;
}

export async function GET(req: Request) {
  if ((await needUser())?.role !== 'admin') return bad('Khusus admin', 403);
  const input = (new URL(req.url).searchParams.get('u') ?? '').trim();
  const user = await findUsername(input).catch(() => null);
  if (!user) return bad('Link TikTok tidak dikenali');

  const failed: string[] = [];
  for (const [name, source] of [['ttsave', fromTtsave], ['tiktok', fromPage], ['tikwm', fromTikwm]] as const) {
    try {
      const src = await source(user);
      if (!src || !/^https:\/\/([\w-]+\.)*(tiktokcdn[\w-]*\.com|tikwm\.com)\//i.test(src)) { failed.push(`${name}: foto tidak ditemukan`); continue; }
      const img = await get(src);
      const type = img.headers.get('content-type')?.split(';')[0] ?? '';
      if (!img.ok || !/^image\/(jpeg|png|webp)$/.test(type)) { failed.push(`${name}: gambar ditolak (${img.status})`); continue; }
      return new Response(await img.arrayBuffer(), { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
    } catch (e) { failed.push(`${name}: ${(e as Error).message}`); }
  }
  return bad(`Foto profil @${user} tidak bisa diambil (${failed.join('; ')}).`);
}
