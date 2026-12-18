import { randomUUID } from 'crypto';
import { sql } from './db';
import { checkStickerKey, removeUpload } from './files';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const MAX_STICKERS = 300;
export interface StickerRow { id: string; file: string }

export async function listStickers(meId: string): Promise<StickerRow[]> {
  const rows = await sql<Row[]>`select id, file from stickers where owner_id = ${meId} order by created_at desc`;
  return rows.map((r) => ({ id: r.id, file: r.file }));
}

/** Simpan stiker ke koleksi. Sudah ada = tidak dobel. */
export async function addSticker(meId: string, file: string) {
  const [{ n }] = await sql<Row[]>`select count(*)::int as n from stickers where owner_id = ${meId}`;
  if (n >= MAX_STICKERS) return { error: `Koleksi penuh (maks ${MAX_STICKERS} stiker)` } as const;
  const id = randomUUID();
  await sql`insert into stickers (id, owner_id, file, created_at) values (${id}, ${meId}, ${file}, ${Date.now()}) on conflict do nothing`;
  return { ok: true } as const;
}

/** Stiker yang boleh dikirim / disalin: file-nya memang sebuah stiker (milik siapa pun atau sudah ada di pesan). */
export async function stickerExists(file: string) {
  const [r] = await sql`
    select 1 from stickers where file = ${file}
    union all select 1 from messages where sticker = ${file}
    union all select 1 from channel_messages where sticker = ${file}
    union all select 1 from comments where sticker = ${file}
    union all select 1 from film_comments where sticker = ${file}
    limit 1`;
  return !!r;
}

export async function removeSticker(meId: string, id: string) {
  const [s] = await sql<Row[]>`delete from stickers where id = ${id} and owner_id = ${meId} returning file`;
  if (!s) return false;
  // File dihapus dari R2 hanya kalau tidak dipakai lagi (koleksi orang lain / pesan lama).
  const [used] = await sql`
    select 1 from stickers where file = ${s.file}
    union all select 1 from messages where sticker = ${s.file}
    union all select 1 from channel_messages where sticker = ${s.file}
    union all select 1 from comments where sticker = ${s.file}
    union all select 1 from film_comments where sticker = ${s.file}
    limit 1`;
  if (!used) await removeUpload(s.file);
  return true;
}

/** null = bukan kiriman stiker. Melempar error kalau stikernya tidak sah. */
export async function cleanSticker(raw: unknown): Promise<string | null> {
  if (!raw) return null;
  const file = await checkStickerKey(raw);
  if (!(await stickerExists(file))) throw new Error('Stiker tidak ditemukan');
  return file;
}
