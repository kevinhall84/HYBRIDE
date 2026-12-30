'use strict';
const CACHE='hybride-v3.8.5';
const FILES=['./','./index.html','./styles.css?v=3.8.5','./core.js?v=3.8.5','./progression.js?v=3.8.5','./fit.js','./app.js?v=3.8.5','./performance.js?v=3.8.5','./wrapped.js?v=3.8.5','./circle.js?v=3.8.5','./social.js?v=3.8.5','./notifications.js?v=3.8.5','./sync.js?v=3.8.5','./sync-merge.js?v=3.8.5','./vendor/supabase.js?v=3.8.5','./manifest.webmanifest','./icons/emblem-blue.svg','./icons/hybride-blue-192.png','./icons/hybride-blue-512.png','./icons/hybride-blue-maskable.png','./icons/hybride-blue-apple.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hybride-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return;}
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
