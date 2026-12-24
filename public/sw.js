/* Cache gambar di HP: foto yang sudah pernah dilihat dibuka langsung dari penyimpanan, tanpa download ulang.
   Hanya gambar dari /m/ (R2). Nama filenya acak dan isinya tidak pernah berubah, jadi aman disimpan.
   Video, audio, halaman, dan API tidak disentuh. */
const CACHE = 'kelasku-gambar-v1';
const MAKS = 500; // jumlah gambar yang disimpan; yang paling lama dibuang duluan

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kelasku-gambar-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function simpan(cache, req, res) {
  try {
    await cache.put(req, res);
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAKS))) await cache.delete(k);
  } catch { /* penyimpanan penuh: gambar tetap tampil, hanya tidak disimpan */ }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.destination !== 'image') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/m/')) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    const ada = await cache?.match(req);
    if (ada) return ada;
    const res = await fetch(req);
    if (cache && res.status === 200) e.waitUntil(simpan(cache, req, res.clone()));
    return res;
  })());
});
