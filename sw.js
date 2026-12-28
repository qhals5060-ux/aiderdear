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

self.addEventListener('push', (event) => {
  const types = {
    alert: '새 수업 알림이 도착했습니다.',
    request: '학부모 요청이 도착했습니다.',
    contact: '실무자에게서 새 연락이 왔습니다.',
    staffContact: '강사에게서 새 연락이 왔습니다.',
    parking: '학부모 주차 요청이 도착했습니다.',
    parkingDone: '주차 요청이 처리되었습니다.',
    result: '신청 처리 결과를 확인하세요.',
    post: '공지사항에 새 글이 올라왔습니다.',
    book: '새 학원 교재가 등록되었습니다.',
  };
  let message = {};
  try {
    message = event.data.json();
  } catch {}
  const body = Object.hasOwn(types, message?.kind) ? types[message.kind] : '새 알림이 있습니다.';
  event.waitUntil(
    self.registration.showNotification('문해와 사유', {
      body,
      icon: '/app-192.png',
      tag: message?.id || 'munsayu',
      data: { url: '/#inbox' },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const tab = open.find((t) => {
        const u = new URL(t.url);
        return u.origin === self.location.origin && u.pathname === '/' && !u.searchParams.has('preview');
      });
      if (tab) {
        await tab.focus();
        tab.postMessage({ type: 'open-inbox' });
        return;
      }
      await self.clients.openWindow('/#inbox');
    })(),
  );
});
