'use strict';
const CACHE='hybride-v4.1.2';
const FILES=['./','./index.html','./styles.css?v=4.1.2','./rules-version.js?v=4.1.2','./core.js?v=4.1.2','./progression.js?v=4.1.2','./fit.js?v=4.1.2','./dashboard.js?v=4.1.2','./rpg.js?v=4.1.2','./app.js?v=4.1.2','./performance.js?v=4.1.2','./wrapped.js?v=4.1.2','./circle.js?v=4.1.2','./social.js?v=4.1.2','./notifications.js?v=4.1.2','./sync.js?v=4.1.2','./sync-merge.js?v=4.1.2','./vendor/supabase.js?v=4.1.2','./manifest.webmanifest','./icons/emblem-blue.svg','./icons/hybride-blue-192.png','./icons/hybride-blue-512.png','./icons/hybride-blue-maskable.png','./icons/hybride-blue-apple.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hybride-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){event.respondWith((async()=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),3000);try{const response=await fetch(req,{signal:controller.signal});if(!response.ok)throw Error('navigation');return response;}catch(e){const cached=await caches.match('./index.html');if(cached)return cached;throw e;}finally{clearTimeout(timer);}})());return;}
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
