import { sql } from './db';
import { listUsers } from './queries';
import type { PublicUser } from './types';

/** Data jaringan pertemanan: semua akun + semua relasi follow. */
export interface GraphData {
  users: PublicUser[];
  /** [pengikut, yang diikuti] */
  follows: [string, string][];
  /** Waktu tiap follow, urutannya sama dengan `follows`. */
  times: number[];
}

export async function getSocialGraph(): Promise<GraphData> {
  const [users, rows] = await Promise.all([
    listUsers(),
    sql<{ followerId: string; followeeId: string; createdAt: number }[]>`select follower_id, followee_id, created_at from follows`,
  ]);
  return { users, follows: rows.map((r) => [r.followerId, r.followeeId]), times: rows.map((r) => Number(r.createdAt)) };
}
