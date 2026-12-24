import { sql } from './db';
import { ensureExtras } from './extras';
import { GONE, rowMedia, rowUser, userCols } from './queries';
import type { Media, PublicUser } from './types';

/**
 * Auto Memories: kompilasi foto & video beranda terbaik per bulan (WIB), dihitung otomatis tiap dibuka.
 * Skor = suka + reaksi + 2 x komentar + 0,2 x penonton.
 */
const PER_MONTH = 15;
const MIN_ITEMS = 3;

export interface MemoryItem { id: string; media: Media; text: string; author: PublicUser; createdAt: number }
export interface MemoryAlbum { month: string; label: string; items: MemoryItem[] }

export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Tanpa `month`: semua album, terbaru dulu. Isi album urut waktu unggah. */
export async function listAlbums(month: string | null = null): Promise<MemoryAlbum[]> {
  await ensureExtras();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await sql<Record<string, any>[]>`
    with scored as (
      select p.id, p.author_id, p.text, p.media_type, p.media_file, p.media_w, p.media_h, p.created_at,
        to_char(to_timestamp((p.created_at + 25200000) / 1000.0) at time zone 'UTC', 'YYYY-MM') as month,
        (select count(*) from post_likes l where l.post_id = p.id)
          + (select count(*) from post_reactions r where r.post_id = p.id)
          + 2 * (select count(*) from comments c where c.post_id = p.id)
          + 0.2 * (select count(*) from post_views v where v.post_id = p.id) as score
      from posts p
      where p.space = 'feed' and p.media_file is not null and p.media_type in ('image', 'video')
        and not p.hidden and not p.private and not p.aib
        and (p.expires_at is null or p.expires_at > ${Date.now()})
    ), ranked as (
      select *, row_number() over (partition by month order by score desc, created_at desc) as pos,
        count(*) over (partition by month) as total
      from scored
    )
    select p.*, ${userCols()} from ranked p left join users u on u.id = p.author_id
    where p.pos <= ${PER_MONTH} and p.total >= ${MIN_ITEMS}
      ${month ? sql`and p.month = ${month}` : sql``}
    order by p.month desc, p.created_at asc`;

  const albums = new Map<string, MemoryAlbum>();
  for (const r of rows) {
    const album: MemoryAlbum = albums.get(r.month) ?? {
      month: r.month,
      label: monthLabel(r.month),
      items: [],
    };
    album.items.push({ id: r.id, media: rowMedia(r)!, text: r.text, author: r.uId ? rowUser(r) : GONE, createdAt: Number(r.createdAt) });
    albums.set(r.month, album);
  }
  return [...albums.values()];
}
