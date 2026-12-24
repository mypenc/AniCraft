// Serves ./vfs/<path> from IndexedDB, so a movie's relative loads (levels.txt) work.
import { get, keys } from './db.js';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const root = new URL('vfs/', self.registration.scope).pathname;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(root)) return;
  e.respondWith((async () => {
    const path = decodeURIComponent(url.pathname.slice(root.length));
    let file = await get(path);
    if (!file) {
      // Flash games are often written on case-insensitive file systems.
      const match = (await keys()).find(k => k.toLowerCase() === path.toLowerCase());
      if (match) file = await get(match);
    }
    if (!file) return new Response('not found', { status: 404 });
    const type = path.toLowerCase().endsWith('.swf') ? 'application/x-shockwave-flash' : 'application/octet-stream';
    return new Response(file, { headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
  })());
});
