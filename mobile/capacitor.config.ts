import type { CapacitorConfig } from '@capacitor/cli';

// APP_URL = alamat KelasKu di Vercel, mis. https://kelasku.vercel.app
const url = process.env.APP_URL;
if (!url) throw new Error('Isi APP_URL dengan alamat web KelasKu (https://...)');

const config: CapacitorConfig = {
  appId: 'app.kelasku',
  appName: 'KelasKu',
  webDir: 'www',
  server: { url, cleartext: false },
  android: { backgroundColor: '#000000' },
  // Anti screenshot/rekam layar tidak aktif dari awal; web menyalakannya hanya saat foto instant dibuka.
  plugins: { PrivacyScreen: { enable: false } },
};
export default config;
