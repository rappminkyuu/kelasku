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

  for (const source of [fromPage, fromTikwm]) {
    try {
      const src = await source(user);
      if (!src || !/^https:\/\/([\w-]+\.)*(tiktokcdn[\w-]*\.com|tikwm\.com)\//i.test(src)) continue;
      const img = await get(src);
      const type = img.headers.get('content-type')?.split(';')[0] ?? '';
      if (!img.ok || !/^image\/(jpeg|png|webp)$/.test(type)) continue;
      return new Response(await img.arrayBuffer(), { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
    } catch { /* coba sumber berikutnya */ }
  }
  return bad('Foto profil tidak bisa diambil. Coba lagi, atau pilih cover dari galeri.');
}
