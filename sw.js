'use strict';
const CACHE='hybride-v3.8.2';
const FILES=['./','./index.html','./styles.css?v=3.8.2','./core.js?v=3.8.2','./progression.js?v=3.8.2','./fit.js','./app.js?v=3.8.2','./performance.js?v=3.8.2','./wrapped.js?v=3.8.2','./circle.js?v=3.8.2','./social.js?v=3.8.2','./notifications.js?v=3.8.2','./sync.js?v=3.8.2','./sync-merge.js?v=3.8.2','./vendor/supabase.js?v=3.8.2','./manifest.webmanifest','./icons/emblem.svg','./icons/hybride-192.png','./icons/hybride-512.png','./icons/hybride-maskable.png','./icons/hybride-apple.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hybride-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return;}
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
