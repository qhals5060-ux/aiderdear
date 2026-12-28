// A single static offline page. Never intercept Google sign-in or cache personal records.
const CACHE = 'munsayu-offline-v2';
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      if (self.location.hostname.endsWith('.vercel.app')) return self.skipWaiting();
      const cache = await caches.open(CACHE);
      await cache.add('/offline.html');
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key !== CACHE && /^(aiderlog|aiderdear|language-study|munsayu-offline-)/i.test(key))
          await caches.delete(key);
      await self.clients.claim();
      if (self.location.hostname.endsWith('.vercel.app')) {
        for (const client of await self.clients.matchAll({ type: 'window' }))
          await client.navigate('https://aiderdear-1bbca.web.app/');
        await self.registration.unregister();
      }
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    !['/', '/index.html'].includes(url.pathname)
  )
    return;
  event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')));
});
