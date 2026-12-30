'use strict';
const CACHE='hybride-v3.8.1';
const FILES=['./','./index.html','./styles.css?v=3.8.1','./core.js?v=3.8.1','./progression.js?v=3.8.1','./fit.js','./app.js?v=3.8.1','./performance.js?v=3.8.1','./wrapped.js?v=3.8.1','./circle.js?v=3.8.1','./social.js?v=3.8.1','./notifications.js?v=3.8.1','./sync.js?v=3.8.1','./sync-merge.js?v=3.8.1','./vendor/supabase.js?v=3.8.1','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hybride-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).catch(()=>caches.match('./index.html')));return;}
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
