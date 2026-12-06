/* 7 Store service worker: retired on purpose.
   The old worker kept serving yesterday's HTML and JS to phones with weak
   connections. This version deletes every cache once, reloads the page once,
   and then stays installed with no fetch handler at all, so every request
   goes straight to the network from then on. */
const FLAG = 's7-sw-retired-v1';

self.addEventListener('install', () => { self.skipWaiting() });

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const already = await caches.has(FLAG);
      if (!already) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        const c = await caches.open(FLAG);
        await c.put('/7store/sw-retired', new Response('1'));
        const list = await self.clients.matchAll({ type: 'window' });
        list.forEach((client) => { try { client.navigate(client.url) } catch (err) {} });
      }
    } catch (err) {}
    await self.clients.claim();
  })());
});
