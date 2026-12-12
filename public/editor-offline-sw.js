/* Service worker: menyimpan perpustakaan transkripsi (transformers.js + onnxruntime wasm + MediaPipe)
   dan halaman editor, supaya setelah dipakai sekali editor + beat cut + auto caption bisa jalan tanpa internet.
   Model Whisper disimpan sendiri oleh transformers.js di Cache Storage browser (tidak ikut terhapus saat update).
   Letakkan file ini di ROOT situs: /editor-offline-sw.js */
const CACHE = 'editor-offline-v2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(k => k.startsWith('editor-offline-') && k !== CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const lib = u.hostname === 'cdn.jsdelivr.net'
    || (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/'));
  const page = u.origin === location.origin
    && (u.pathname.includes('editor') || u.pathname.startsWith('/vendor/'));
  if (!lib && !page) return;

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (lib) { // cache-first untuk library & model deteksi wajah
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()).catch(() => {});
      return res;
    }
    try { // network-first untuk halaman editor & /vendor/editor-core.mjs, fallback ke cache saat offline
      const res = await fetch(r);
      if (res && res.ok) c.put(r, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(r);
      if (hit) return hit;
      throw err;
    }
  })());
});
