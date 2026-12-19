const r2 = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
let r2Pattern = null;
try { if (r2) { const u = new URL(r2); r2Pattern = { protocol: u.protocol.replace(':', ''), hostname: u.hostname }; } } catch { /* abaikan */ }

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { serverComponentsExternalPackages: ['firebase-admin'] },
  // Dipakai halaman preview link (/s/:id) untuk mengecilkan foto asli sebelum dikirim ke WhatsApp dsb.
  images: { remotePatterns: r2Pattern ? [r2Pattern] : [] },
};
export default nextConfig;
