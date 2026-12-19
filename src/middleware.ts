import { NextResponse, type NextRequest } from 'next/server';

/**
 * WhatsApp, Telegram, Discord, dsb. membuka link yang dibagikan tanpa login, jadi mereka dilempar ke /login
 * dan tidak melihat apa-apa. Untuk bot seperti itu, /post/:id, /film/:id, /galeri/:id dan /reels?v=:id dialihkan (rewrite) ke
 * /s/:id: halaman publik berisi tag preview (gambar/video), seperti link TikTok. Manusia tidak terpengaruh.
 */
const BOT = /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|linkedinbot|skypeuripreview|pinterestbot|embedly|vkshare|redditbot|googlebot|bingbot|applebot|imessage/i;

export function middleware(req: NextRequest) {
  if (!BOT.test(req.headers.get('user-agent') ?? '')) return NextResponse.next();
  const { pathname, searchParams } = req.nextUrl;
  let id: string | null = null;
  if (pathname.startsWith('/post/') || pathname.startsWith('/film/') || pathname.startsWith('/galeri/')) id = pathname.split('/')[2] || null;
  else if (pathname === '/reels') id = searchParams.get('v');
  if (!id || !/^[\w-]+$/.test(id)) return NextResponse.next();
  return NextResponse.rewrite(new URL(`/s/${id}`, req.url));
}

export const config = { matcher: ['/post/:path*', '/film/:path*', '/galeri/:path*', '/reels'] };