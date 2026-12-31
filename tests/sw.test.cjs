const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const listeners={},cached=new Set(),init={};
 const caches={open:async()=>({addAll:async files=>{for(const f of files){assert(fs.existsSync(path.join(__dirname,'..',f==='./'?'index.html':f.split('?')[0])),f);cached.add(f);}}}),keys:async()=>['hybride-v1.0.0','hybride-v0','another-app'],delete:async k=>{init[k]=true;},match:async f=>cached.has(f)?'cached:'+f:undefined};
 const self={location:{origin:'https://example.github.io'},registration:{scope:'https://example.github.io/hybride/'},addEventListener:(k,fn)=>listeners[k]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'),'utf8'),{self,caches,URL,fetch:async()=>{throw Error('offline');},Promise,AbortController,setTimeout,clearTimeout});
 let p;listeners.install({waitUntil:v=>p=v});await p;
 assert(cached.has('./wrapped.js?v=4.1.0'));assert(cached.has('./vendor/supabase.js?v=4.1.0'));assert(cached.has('./sync.js?v=4.1.0'));assert(cached.has('./index.html')&&cached.has('./app.js?v=4.1.0')&&cached.has('./manifest.webmanifest'));
 assert(cached.has('./icons/emblem-blue.svg')&&cached.has('./icons/hybride-blue-apple.png')&&cached.has('./icons/hybride-blue-512.png'));
 listeners.activate({waitUntil:v=>p=v});await p;assert(init['hybride-v0']);assert(!init['another-app']);
 listeners.fetch({request:{method:'GET',mode:'navigate',url:'https://example.github.io/hybride/'},respondWith:v=>p=v});assert.equal(await p,'cached:./index.html');
 console.log('Service worker : cache, fichiers, secours hors ligne (simulation) OK');
})().catch(err=>{console.error(err);process.exit(1)});
