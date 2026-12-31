/* Local browser integration: real SDK, mocked Supabase HTTP responses. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),C=require('../core.js');
const root=path.join(__dirname,'..'),uid='12345678-1234-4234-8234-123456789abc';
const base64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const user={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
const token=base64({alg:'HS256',typ:'JWT'})+'.'+base64({sub:uid,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000)})+'.mock';
const session={access_token:token,token_type:'bearer',expires_in:3600,refresh_token:'mock-refresh',user};
let remote=null,history=[],metaReads=0,fullReads=0,rulesMatch=true;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const f=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}const ext=path.extname(f);res.setHeader('content-type',ext==='.js'?'application/javascript':ext==='.css'?'text/css':ext==='.html'?'text/html':ext==='.png'?'image/png':ext==='.svg'?'image/svg+xml':'application/json');res.end(fs.readFileSync(f));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
  async function device(legacy){
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
   await ctx.route('https://kmxjoksepfifchopocfn.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method();
    const respond=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
    if(u.pathname==='/functions/v1/garmin-sync')return respond({code:rulesMatch?'compatible':'rules_mismatch',rules:rulesMatch?require('../rules-version.js'):'old'});
    if(u.pathname==='/auth/v1/token')return respond(session);
    if(u.pathname==='/auth/v1/logout')return respond({},200);
    if(u.pathname==='/rest/v1/hybride_members')return respond([ {user_id:uid} ]);
    if(u.pathname==='/rest/v1/hybride_shared_progress')return respond([]);
    if(u.pathname==='/rest/v1/hybride_friendships')return respond([]);
    if(u.pathname==='/rest/v1/hybride_journal_history'){if(u.searchParams.has('revision'))return respond(history.find(x=>x.revision===Number(u.searchParams.get('revision').slice(3))));return respond([...history].reverse().map(({revision,updated_at})=>({revision,updated_at})));}
    if(u.pathname==='/rest/v1/hybride_journal'){
     if(method==='GET'){const meta=u.searchParams.get('select')==='revision,updated_at';if(meta)metaReads++;else fullReads++;return respond(remote?[meta?{revision:remote.revision,updated_at:remote.updated_at}:remote]:[]);}
     if(method==='POST'){if(remote)return respond({code:'23505',message:'duplicate'},409);remote={journal:req.postDataJSON().journal,revision:1,updated_at:new Date().toISOString()};history.push(JSON.parse(JSON.stringify(remote)));return respond(remote,201);}
     if(method==='PATCH'){const rev=Number(u.searchParams.get('revision').slice(3));if(!remote||rev!==remote.revision)return respond([]);remote={journal:req.postDataJSON().journal,revision:remote.revision+1,updated_at:new Date().toISOString()};history.push(JSON.parse(JSON.stringify(remote)));return respond([remote]);}
    }
    return respond({});
   });
   const page=await ctx.newPage();page.on('pageerror',e=>console.error('PAGE ERROR',e));
   if(legacy)await page.addInitScript(s=>{if(!localStorage.getItem('hybride-journal-v1')){localStorage.setItem('hybride-journal-v1',JSON.stringify(s));localStorage.setItem('hybride-active-v2','12345678-1234-4234-8234-123456789abc');}},legacy);
   await page.goto(url);await page.locator('#login-form input[name=email]').fill('test@example.invalid');await page.locator('#login-form input[name=password]').fill('mock-password');await page.getByRole('button',{name:'Me connecter'}).click();
   await page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok',{},{timeout:20000});
   return {page,ctx};
  }
  const today=C.isoDate(),legacy={...C.fresh(today),version:1};legacy.weights.push({id:'v1-weight',date:today,kg:60});legacy.workouts.push({id:'legacy-b',date:today,plan:'B',exercises:{rowone:[{reps:10,load:6}]},note:'ancien'});
  const a=await device(legacy);assert.equal(remote.journal.weights.length,1);const reads=fullReads;await a.page.locator('#sync-status').click();await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert(metaReads>0);assert.equal(fullReads,reads);assert.equal(await a.page.locator('.nav button').count(),4);
  assert.match(await a.page.locator('#main').innerText(),/60 kg/);
  const b=await device();assert.match(await b.page.locator('#main').innerText(),/60 kg/);
  await a.page.locator('[data-action=quest]').first().click();await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert.equal(Object.values(remote.journal.quests)[0].length,1);
  await b.page.locator('#sync-status').click();await b.page.waitForFunction(()=>document.querySelectorAll('.quest.completed').length===1);
  await a.ctx.setOffline(true);await a.page.locator('[data-action=pause]').click();await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='pending');
  await b.page.locator('[data-action=quest]').nth(1).click();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await a.ctx.setOffline(false);await a.page.locator('#sync-status').click();await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert.equal(remote.journal.pauses.length,1);assert.equal(Object.values(remote.journal.quests)[0].length,2);
  await a.page.reload();await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert.equal(await a.page.locator('.quest.completed').count(),2);
  await b.page.locator('#sync-status').click();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  // Two independent edits to the same weight entry: no silent overwrite.
  await a.page.locator('.quick-actions [data-tab=weight]').click();
  await b.page.locator('.quick-actions [data-tab=weight]').click();
  await a.ctx.setOffline(true);
  await a.page.locator('#weight-form input[name=kg]').fill('61');
  await a.page.locator('#weight-form button[type=submit]').click();
  await a.page.locator('#confirm-btn').click();
  await b.page.locator('#weight-form input[name=kg]').fill('62');
  await b.page.locator('#weight-form button[type=submit]').click();
  await b.page.locator('#confirm-btn').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.weights[0].kg,62);
  await a.ctx.setOffline(false);
  await a.page.locator('#sync-status').click();
  await a.page.waitForFunction(()=>document.querySelector('#sync-status').textContent.includes('Conflit'));
  if(!await a.page.locator('#sync-dialog').isVisible())await a.page.locator('#sync-status').click();
  await a.page.locator('#sync-conflicts input[value=local]').check();
  await a.page.locator('#sync-conflicts button[type=submit]').click();
  await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.weights[0].kg,61);
  // Archive is exported as one JSON and explicitly discarded without touching the journal.
  const beforeArchive=JSON.stringify(remote.journal);
  await a.page.locator('[data-action=settings]').click();
  const downloadWait=a.page.waitForEvent('download');await a.page.locator('[data-action=sync-archive]').click();
  const download=await downloadWait;const archive=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert(archive.local&&archive.remote);
  await a.page.locator('[data-action=sync-archive-delete]').click();await a.page.locator('#confirm-btn').click();
  assert.equal(await a.page.evaluate(()=>HybridSync.diagnostics().archive),false);assert.equal(JSON.stringify(remote.journal),beforeArchive);
  // Wipe all browser data by opening a new context and recover from cloud.
  const c=await device();assert.match(await c.page.locator('#main').innerText(),/61 kg/);
  await c.page.evaluate(()=>navigator.serviceWorker.ready);
  await c.page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await c.ctx.setOffline(true);
  await c.page.reload();
  await c.page.locator('#app').waitFor({state:'visible'});
  assert.match(await c.page.locator('#main').innerText(),/61 kg/);
  await c.ctx.setOffline(false);
  await b.page.locator('#sync-status').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await b.page.locator('.nav [data-tab=home]').click();await b.page.locator('[data-action=pause-periods]').click();
  await b.page.locator('#pause-form input[name=start]').fill(C.addDays(today,7));
  await b.page.locator('#pause-form input[name=end]').fill(C.addDays(today,14));
  await b.page.locator('#pause-form button[type=submit]').click();
  await b.page.locator('#dialog [data-action=dialog-close]').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert(remote.journal.pauses.includes(C.weekOf(C.addDays(today,14))));
  await b.page.locator('[data-action=settings]').click();
  await b.page.locator('[data-action=history]').click();
  await b.page.locator('#dialog [data-action=history-preview]').last().click();
  await b.page.locator('#restore-history').waitFor({state:'visible'});
  await b.page.locator('#restore-history').click();await b.page.locator('#confirm-btn').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.quests[C.weekOf(today)]?.length||0,0);
  await b.page.locator('.nav [data-tab=home]').click();await b.page.locator('[data-action=weekly-report]').click();
  assert.match(await b.page.locator('#dialog').innerText(),/Bilan hebdomadaire/);assert.match(await b.page.locator('#dialog').innerText(),/Musculation/);
  await b.page.locator('#dialog [data-action=dialog-close]').click();
  await b.page.locator('.nav [data-tab=entry]').click();await b.page.locator('[data-tab=strength]').last().click();await b.page.locator('[data-action=workout-detail][data-id=legacy-b]').click();
  assert.match(await b.page.locator('#dialog').innerText(),/Rowing unilatéral/);
  await b.page.locator('#dialog [data-action=dialog-close]').click();
  await b.page.locator('[data-action=start][data-plan=B]').click();
  assert.equal(await b.page.locator('#strength-form input[name=row-r0]').count(),1);
  assert.equal(await b.page.locator('#strength-form input[name=rowone-r0]').count(),0);
  await b.page.locator('#strength-form input[name=row-r0]').fill('10');
  await b.page.locator('#strength-form input[name=row-l0]').fill('8');
  await b.page.locator('#strength-form button[type=submit]').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert(remote.journal.workouts.some(w=>w.exercises.row?.[0]?.load===8));
  assert(remote.journal.workouts.some(w=>w.exercises.rowone?.[0]?.load===6));
  // Recovery survives offline editing and sync on the other device.
  await b.page.locator('.nav [data-tab=home]').click();
  await b.page.locator('button[data-tab=recovery]').click();
  await b.ctx.setOffline(true);
  await b.page.locator('#recovery-form input[name=fatigue][value="4"]').check();
  await b.page.locator('#recovery-form input[name=soreness][value="3"]').check();
  await b.page.locator('#recovery-form input[name=motivation][value="4"]').check();
  await b.page.locator('#recovery-form details summary').click();await b.page.locator('#recovery-form input[name=sleep]').fill('5.5');
  await b.page.locator('#recovery-form button[type=submit]').click();
  assert.match(await b.page.locator('#main').innerText(),/Allège si nécessaire/);
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='pending');
  await b.ctx.setOffline(false);await b.page.locator('#sync-status').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.recovery[0].sleep,5.5);
  await c.page.locator('#sync-status').click();await c.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await c.page.locator('.nav [data-tab=home]').click();
  assert.match(await c.page.locator('#main').innerText(),/Allège si nécessaire/);
  await b.page.locator('.nav [data-tab=progression]').click();
  assert.match(await b.page.locator('#main').innerText(),/Arbre de compétences/);
  assert.match(await b.page.locator('#main').innerText(),/Records personnels/);
  assert.match(await b.page.locator('#main').innerText(),/Rowing haltères/);
  assert.match(await b.page.locator('#main').innerText(),/Devenir un athlète hybride équilibré/);
  await b.page.screenshot({path:'/tmp/hybride-v22-progression.png',fullPage:true});
  assert.equal(await b.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  // Full restore replaces metadata, not just sporting entries. A rule mismatch prevents writes.
  const backup=structuredClone(remote.journal);backup.profile.name='Backup';backup.profile.sharing=true;
  backup.garminSeen=['123456'];backup.notifications.push({id:'info:restore-test',kind:'info',title:'Historique',detail:'Lu',at:new Date().toISOString(),read:true});
  backup.goals=[{week:C.weekOf(today),strength:1,run:2,other:0}];
  await b.page.locator('[data-action=settings]').click();
  await b.page.locator('#json-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await b.page.locator('#restore-full').click();await b.page.locator('#confirm-btn').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.profile.name,'Backup');assert.equal(remote.journal.profile.sharing,false);
  assert.deepEqual(remote.journal.garminSeen,['123456']);assert.equal(remote.journal.goals[0].strength,1);
  assert(remote.journal.notifications.find(n=>n.id==='info:restore-test').read);
  rulesMatch=false;const rev=remote.revision;
  await b.page.evaluate(()=>{const e=JSON.parse(localStorage.getItem('hybride-journal-v2:'+HybridSync.account()));e.local.profile.name='Offline edit';HybridSync.setLocal(e.local);});
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').textContent.includes('Règles incompatibles'));
  assert.equal(remote.revision,rev);rulesMatch=true;await b.page.locator('#sync-status').click();
  await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(remote.journal.profile.name,'Offline edit');
  await b.page.locator('[data-action=settings]').click();await b.page.locator('[data-action=logout]').click();await b.page.locator('#login-gate').waitFor({state:'visible'});
  assert.equal(await b.page.locator('#app').isVisible(),false);
  console.log('Navigateur : connexion, import V1, deux appareils, hors ligne/reconnexion, rechargement, conflit, récupération après effacement, cache hors ligne et déconnexion OK');
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
