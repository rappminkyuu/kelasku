import { ensureChatExtras } from './chatExtras';
import { sql } from './db';
import { ensureGhost } from './ghost';

/** Klien mengirim detak tiap 20 dtk; lewat 45 dtk tanpa detak = offline. */
export const ONLINE_MS = 45_000;
/** Status mengetik kedaluwarsa sendiri kalau klien berhenti memperbaruinya. */
export const TYPING_MS = 6_000;

export async function touchPresence(userId: string, online: boolean) {
  await ensureGhost();
  const now = Date.now();
  // Ghost Mode: kehadiran tidak dicatat sama sekali.
  await sql`update users set last_seen = ${now}, online_until = ${online ? now + ONLINE_MS : 0} where id = ${userId} and not ghost_mode`;
}

/** secret = sedang mengetik sebagai Identitas Rahasia: yang tampil ke orang lain adalah nama samaran, bukan nama asli. */
export async function setTyping(userId: string, chatId: string, on: boolean, secret = false) {
  await ensureChatExtras();
  const asAlias = on && secret;
  await sql`update chat_members
    set typing_until = ${on ? Date.now() + TYPING_MS : 0},
        typing_as = case when ${asAlias}::boolean then coalesce(alias, 'Seseorang') else null end
    where chat_id = ${chatId} and user_id = ${userId}`;
}

/** Status online + terakhir dilihat untuk banyak akun sekaligus (id tak dikenal diabaikan). */
export async function presenceOf(ids: string[]): Promise<Record<string, { online: boolean; lastSeen: number }>> {
  if (!ids.length) return {};
  const rows = await sql<Record<string, any>[]>`select id, last_seen, online_until from users where id in ${sql(ids)}`; // eslint-disable-line @typescript-eslint/no-explicit-any
  const now = Date.now();
  return Object.fromEntries(rows.map((r) => [r.id as string, { online: Number(r.onlineUntil) > now, lastSeen: Number(r.lastSeen) || 0 }]));
}
