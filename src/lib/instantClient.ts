/** Jembatan ke APK (Capacitor) untuk foto instant. Web dimuat dari server, jadi plugin dipanggil lewat window.Capacitor. */
import { INSTANT_WAJIB_APK } from './instantShared';

type Plugin = Record<string, (o?: object) => Promise<unknown>>;
type Cap = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  nativePromise?: (plugin: string, method: string, opts: object) => Promise<unknown>;
  Plugins?: Record<string, Plugin | undefined>;
};
const cap = () => (typeof window === 'undefined' ? undefined : (window as unknown as { Capacitor?: Cap }).Capacitor);
export const isApk = () => !!cap()?.isNativePlatform?.();
const has = (name: string) => isApk() && !!(cap()?.isPluginAvailable?.(name) ?? cap()?.Plugins?.[name]);
function call(plugin: string, method: string, opts: object = {}) {
  const c = cap()!;
  const p = c.Plugins?.[plugin];
  return p?.[method] ? p[method](opts) : c.nativePromise!(plugin, method, opts);
}

/** Boleh membuka foto instant orang lain di perangkat ini? */
export const canViewInstant = () => !INSTANT_WAJIB_APK || has('PrivacyScreen');

/** Blokir screenshot & rekam layar (hanya di APK). Gagal = melempar, supaya foto tidak jadi dibuka. */
export async function secureScreen(on: boolean) {
  if (has('PrivacyScreen')) await call('PrivacyScreen', on ? 'enable' : 'disable');
}

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Simpan foto milik sendiri ke HP. Mengembalikan pesan untuk ditampilkan. */
export async function savePhoto(blob: Blob, name: string): Promise<string> {
  if (isApk()) {
    // WebView APK tidak bisa mengunduh lewat tautan, jadi file ditulis lewat plugin Filesystem.
    if (!has('Filesystem')) throw new Error('Perbarui APK dulu untuk mengunduh');
    await call('Filesystem', 'writeFile', { path: `KelasKu/${name}`, data: await toBase64(blob), directory: 'DOCUMENTS', recursive: true });
    return 'Tersimpan di Dokumen/KelasKu';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'Foto diunduh';
}
