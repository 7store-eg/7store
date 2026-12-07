/* 7 Store service worker.
   Two jobs:
   1. It stays installed with no fetch handler, so every request goes straight
      to the network (the old cache kept serving yesterday's HTML and JS to
      phones on weak connections). It deletes every cache once, reloads open
      pages once, then leaves the caches alone.
   2. It shows the phone alerts the server pushes (new order, payment proof,
      order status) and opens the right page when one is tapped. */
const FLAG = 's7-sw-retired-v2';
const BASE = self.location.pathname.indexOf('/7store/') === 0 ? '/7store' : '';
const ICON = BASE + '/icons/icon-192.png';

self.addEventListener('install', () => { self.skipWaiting() });

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const already = await caches.has(FLAG);
      if (!already) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        const c = await caches.open(FLAG);
        await c.put(BASE + '/sw-retired', new Response('1'));
        const list = await self.clients.matchAll({ type: 'window' });
        list.forEach((client) => { try { client.navigate(client.url) } catch (err) {} });
      }
    } catch (err) {}
    await self.clients.claim();
  })());
});

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (err) {
    d = { body: event.data ? event.data.text() : '' };
  }
  const title = d.title || '7 Store';
  const options = {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    dir: 'rtl',
    lang: 'ar',
    icon: ICON,
    badge: ICON,
    data: { url: d.url || (BASE + '/orders') }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || (BASE + '/');
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      if (client.url === url && 'focus' in client) { return client.focus() }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
