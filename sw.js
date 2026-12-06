const CACHE = 'sevenstore-v57-admin-roles'
const CACHE = 'sevenstore-v56-admin-roles'
self.addEventListener('install', () => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  let url
  try { url = new URL(req.url) } catch { return }
  if (url.origin !== location.origin) return
  // Never retain invoice tokens, private account/order/admin pages or authenticated data offline.
  if (/\/(invoice|order|orders|account|admin|track|login|reset)(\/|$)/.test(url.pathname)) { if(req.mode==='navigate')e.respondWith(fetch(req)); return }
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      // Fresh HTML first (never a stale app shell), cached copy only when the network truly fails.
      try {
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000)
        const r = await fetch(new Request(req.url, { cache: 'no-store', credentials: 'same-origin', signal: ctl.signal }))
        clearTimeout(timer)
        if (r && r.ok) { const c = await caches.open(CACHE); c.put(req, r.clone()) }
        return r
      } catch (err) {
        return (await caches.match(req)) || (await caches.match('./')) || Response.error()
      }
    })())
    return
  }
  if(url.pathname.endsWith('/sw.js')||url.pathname.endsWith('.webmanifest')) return
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) caches.open(CACHE).then((c) => c.put(req, r.clone())); return r })))
})

self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 const scope=new URL(self.registration.scope);let target=new URL('./orders',scope);
 try{const proposed=new URL(data.url||'./orders',scope);if(proposed.origin===scope.origin&&proposed.pathname.startsWith(scope.pathname))target=proposed}catch{}
 event.waitUntil(self.registration.showNotification('7 Store',{body:data.kind==='admin'?'فيه تحديث جديد في لوحة الإدارة. افتح لمراجعته.':'فيه تحديث على طلبك. افتح المتجر لمعرفة التفاصيل.',icon:new URL('./icons/icon-192.png',scope).href,tag:String(data.event_id||'7store-update').slice(0,80),data:{url:target.href}}))
})
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const target=event.notification.data?.url||self.registration.scope;const url=new URL(target);const scope=new URL(self.registration.scope);if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of list)if(c.url===target){await c.focus();return}await self.clients.openWindow(target)})())})
