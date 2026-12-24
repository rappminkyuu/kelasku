import { RoomServiceClient } from 'livekit-server-sdk';

export function livekitEnv() {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
  return url && key && secret ? { url, key, secret } : null;
}

/** Putus semua penyiar dan penonton. Gagal (mis. room belum ada) diabaikan. */
export async function closeRoom(name: string) {
  const env = livekitEnv();
  if (env) await new RoomServiceClient(env.url.replace(/^ws/, 'http'), env.key, env.secret).deleteRoom(name).catch(() => {});
}
