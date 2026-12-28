// 문해와 사유 v1 — retire the previous personal app and its cached assets.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(/^(aiderlog|aiderdear|language-study)/i.test(key))await caches.delete(key);
  await self.clients.claim();
  if(self.location.hostname.endsWith('.vercel.app')){
    for(const client of await self.clients.matchAll({type:'window'})){
      await client.navigate('https://aiderdear-1bbca.web.app/');
    }
  }
})()));
// No response or account data is cached by the worker.
