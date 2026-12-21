// Ficheiros grandes: uma vez descarregados, abrem do telemóvel. O resto vem da rede e só usa a cópia sem internet.
const C='shadowcoach-1',G=/(tf\.min\.js|modelo\.json|voz\.mp3)$/;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('shadowcoach-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{const c=await caches.open(C),g=G.test(u.pathname);if(g){const m=await c.match(e.request);if(m)return m}
  try{const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(e.request,r.clone()));return r}catch(x){const m=await c.match(e.request);if(m)return m;throw x}})())});
