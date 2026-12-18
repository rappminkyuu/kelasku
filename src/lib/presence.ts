import { sql } from './db';

/** Klien mengirim detak tiap 20 dtk; lewat 45 dtk tanpa detak = offline. */
export const ONLINE_MS = 45_000;
/** Status mengetik kedaluwarsa sendiri kalau klien berhenti memperbaruinya. */
export const TYPING_MS = 6_000;

export async function touchPresence(userId: string, online: boolean) {
  const now = Date.now();
  await sql`update users set last_seen = ${now}, online_until = ${online ? now + ONLINE_MS : 0} where id = ${userId}`;
}

export async function setTyping(userId: string, chatId: string, on: boolean) {
  await sql`update chat_members set typing_until = ${on ? Date.now() + TYPING_MS : 0} where chat_id = ${chatId} and user_id = ${userId}`;
}
