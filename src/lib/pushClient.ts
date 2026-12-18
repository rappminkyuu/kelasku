/* Notifikasi push di APK (Capacitor). Web ini dimuat dari server, jadi plugin dipanggil lewat window.Capacitor
   (sama seperti NativeGalleryBridge). Di browser biasa semua fungsi di sini tidak melakukan apa-apa. */

/* eslint-disable @typescript-eslint/no-explicit-any */
interface PushPlugin {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  createChannel?(o: object): Promise<void>;
  addListener(event: string, cb: (data: any) => void): Promise<unknown> | unknown;
}

const TOKEN_KEY = 'kelasku_push_token';
const CHANNEL_ID = 'kelasku'; // harus sama dengan CHANNEL di src/lib/push.ts

function plugin(): PushPlugin | null {
  const c = (window as any).Capacitor;
  if (!c?.isNativePlatform?.()) return null;
  const p = c.Plugins?.PushNotifications;
  const ready = c.isPluginAvailable?.('PushNotifications') ?? !!p;
  return ready && p ? (p as PushPlugin) : null;
}

const post = (method: 'POST' | 'DELETE', token: string) =>
  fetch('/api/push/register', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });

let listening = false;

/** Minta izin notifikasi, daftar ke FCM, lalu kirim token perangkat ke server. Aman dipanggil berulang. */
export async function registerPush() {
  const p = plugin();
  if (!p) return;
  try {
    if (!listening) {
      listening = true;
      await p.addListener('registration', async (t: { value?: string }) => {
        if (!t?.value) return;
        try {
          const res = await post('POST', t.value);
          if (res.ok) localStorage.setItem(TOKEN_KEY, t.value);
        } catch { /* offline: dicoba lagi saat aplikasi dibuka berikutnya */ }
      });
      await p.addListener('registrationError', (e: unknown) => console.warn('Daftar push gagal', e));
      // Ketuk notifikasi -> buka halamannya (hanya path internal).
      await p.addListener('pushNotificationActionPerformed', (a: any) => {
        const url = a?.notification?.data?.url;
        if (typeof url === 'string' && /^\/(?![/\\])/.test(url)) window.location.href = url;
      });
    }
    await p.createChannel?.({ id: CHANNEL_ID, name: 'KelasKu', description: 'Pesan, balasan, suka, dan pengikut baru', importance: 4, visibility: 1, vibration: true });
    let perm = await p.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await p.requestPermissions();
    if (perm.receive === 'granted') await p.register();
  } catch (e) {
    console.warn('Notifikasi push tidak aktif', e);
  }
}

/** Dipanggil sebelum keluar akun: lepas token HP ini dari akun yang sedang login. */
export async function forgetPushToken() {
  try {
    const t = localStorage.getItem(TOKEN_KEY);
    if (!t) return;
    await post('DELETE', t);
    localStorage.removeItem(TOKEN_KEY);
  } catch { /* abaikan: keluar akun tetap lanjut */ }
}
