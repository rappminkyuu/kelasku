const r2 = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
let r2Pattern = null;
try { if (r2) { const u = new URL(r2); r2Pattern = { protocol: u.protocol.replace(':', ''), hostname: u.hostname }; } } catch { /* abaikan */ }

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { serverComponentsExternalPackages: ['firebase-admin'] },
  // Dipakai halaman preview link (/s/:id) untuk mengecilkan foto asli sebelum dikirim ke WhatsApp dsb.
  images: { remotePatterns: r2Pattern ? [r2Pattern] : [] },
  // Foto/video dibuka lewat domain sendiri (/m/<file>) lalu diteruskan ke R2. Alamat r2.dev langsung diblokir sebagian provider internet di Indonesia.
  // Header cache: file upload tidak pernah berubah (nama acak), jadi browser boleh menyimpannya setahun.
  async headers() {
    return [{ source: '/m/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },
  async rewrites() {
    if (!r2) return [];
    return [{ source: '/m/:file', destination: `${r2.replace(/\/$/, '')}/:file` }];
  },
};
export default nextConfig;
