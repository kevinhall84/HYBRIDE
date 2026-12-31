/* True browser; mocked REST with per-account data and friend consent. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),C=require('../core');
const root=path.join(__dirname,'..'),A='12345678-1234-4234-8234-123456789abc',B='12345678-1234-4234-8234-123456789abd';
const today=C.isoDate(),old={...C.fresh(today),version:4};old.weights.push({id:'private',date:today,kg:60});
const previousMonthDay=C.addDays(today.slice(0,7)+'-01',-1);old.createdWeek=C.weekOf(previousMonthDay);old.runs.push({id:'old-run',date:previousMonthDay,distance:5,duration:1800,rpe:0,note:'',source:'manual',fitKey:''});
const reactions=[];
const db=new Map([[A,{journal:old,revision:1,updated_at:new Date().toISOString()}]]),shares=new Map(),links=[],cheers=[];
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function session(id){return {access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000)})+'.mock',token_type:'bearer',expires_in:3600,refresh_token:'mock-refresh-'+id,user:{id,aud:'authenticated',role:'authenticated',email:id===A?'a@example.invalid':'b@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()}};}
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}const ext=path.extname(f);res.setHeader('content-type',ext==='.js'?'application/javascript':ext==='.css'?'text/css':ext==='.html'?'text/html':ext==='.png'?'image/png':ext==='.svg'?'image/svg+xml':'application/json');res.end(fs.readFileSync(f));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 try{
  async function device(){
   const ctx=await browser.newContext({viewport:{width:375,height:812}});
   await ctx.route('https://kmxjoksepfifchopocfn.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method(),post=()=>req.postDataJSON();
    const respond=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
    if(u.pathname==='/functions/v1/garmin-sync')return respond({code:'compatible',rules:require('../rules-version.js')});
    if(u.pathname==='/auth/v1/token'){const p=post();return respond(session(p.email==='b@example.invalid'||p.refresh_token==='mock-refresh-'+B?B:A));}
    if(u.pathname==='/auth/v1/logout')return respond({});
    let id;try{id=JSON.parse(Buffer.from(req.headers().authorization.split('.')[1],'base64url')).sub;}catch{}
    if(![A,B].includes(id))return respond({message:'no auth'},401);
    if(u.pathname.endsWith('/hybride_members'))return respond([{user_id:id}]);
    if(u.pathname.endsWith('/hybride_journal')){
     if(method==='GET')return respond(db.has(id)?[db.get(id)]:[]);
     if(method==='POST'||method==='PATCH'){const p=post();const row={journal:p.journal,revision:(db.get(id)?.revision||0)+1,updated_at:new Date().toISOString()};db.set(id,row);return respond(method==='POST'?row:[row],method==='POST'?201:200);}
    }
    if(u.pathname.endsWith('/hybride_shared_progress')){
     if(method==='POST'){shares.set(id,post());return respond([]);}
     if(method==='DELETE'){shares.delete(id);return respond([]);}
     return respond([...shares.values()].filter(s=>s.visibility==='circle'));
    }
    if(u.pathname.endsWith('/rpc/hybride_circle_snapshot')){
     const members=[...db.entries()].filter(([id,r])=>r.journal.profile?.circleSharing);
     if(!members.some(([m])=>m===id))return respond({enabled:false,awards:[],titles:[]});
     const events=members.flatMap(([owner,r])=>(r.journal.activities||[]).length?[{owner,event:'activity:'+today+':padel',day:today,kind:'activity',code:'padel',n:r.journal.activities.length,reactions:reactions.filter(x=>x.recipient===owner).map(x=>({emoji:x.emoji,count:1,mine:x.sender===id}))}]:[]);
     return respond({enabled:true,members:members.length,since:previousMonthDay,awards:[],titles:[],quest:{month:today.slice(0,7),xp:100,done:0,target:2,available:4},total:{weeks:0,activities:events.length,quests:0},months:[{key:previousMonthDay.slice(0,7),activities:2,sports:{run:2},shared_weeks:1,sport_xp:200,quests:0,bonus_xp:0,titles:0,reactions:0}],events,received:reactions.filter(x=>x.recipient===id)});
    }
    if(u.pathname.endsWith('/rpc/hybride_circle_react')){
     const v=post(),i=reactions.findIndex(x=>x.sender===id&&x.recipient===v.recipient_id&&x.event===v.event_id);
     if(i>=0)reactions.splice(i,1);
     if(v.reaction)reactions.push({sender:id,recipient:v.recipient_id,event:v.event_id,emoji:v.reaction,created_at:new Date().toISOString()});
     return respond(null);
    }
    if(u.pathname.endsWith('/hybride_cheers')){
     if(method==='POST'){const v=post();if(cheers.some(c=>c.sender===v.sender&&c.recipient===v.recipient&&c.week===v.week))return respond({code:'23505'},409);cheers.push(v);return respond([],201);}
     return respond(cheers.filter(c=>c.sender===id||c.recipient===id));
    }
    if(u.pathname.endsWith('/hybride_friendships')){
     if(method==='POST'){links.push({id:'00000000-0000-4000-8000-000000000001',...post(),status:'pending',created_at:new Date().toISOString()});return respond([]);}
     if(method==='PATCH'){const l=links.find(l=>l.recipient===id&&l.status==='pending');l.status='accepted';return respond({id:l.id});}
     if(method==='DELETE'){const pos=links.findIndex(l=>[l.requester,l.recipient].includes(id));const [l]=links.splice(pos,1);return respond({id:l.id});}
     return respond(links.filter(l=>[l.requester,l.recipient].includes(id)));
    }
    return respond([]);
   });
   const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(url);return {ctx,page,errors};
  }
  async function login(d,email){await d.page.locator('#login-form input[name=email]').fill(email);await d.page.locator('#login-form input[name=password]').fill('pw');await d.page.getByRole('button',{name:'Me connecter'}).click();await d.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');}
  async function sharing(d){const p=d.page;await p.locator('[data-action=settings]').click();await p.locator('[data-tab=profile]').click();await p.locator('#profile-form input[name=sharing]').check();await p.locator('#profile-form input[name=circleSharing]').check();await p.locator('#profile-form input[name=feedSharing]').check();await p.locator('#profile-form button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');}
  const a=await device();await login(a,'a@example.invalid');assert.equal(db.get(A).journal.version,12);assert.equal(db.get(A).journal.weights[0].kg,60);await sharing(a);
  await a.page.locator('.nav [data-tab=home]').click();await a.page.locator('[data-action=wrapped-open]').first().click();await a.page.locator('.wrapped-slide').waitFor();await a.page.waitForFunction(()=>{const img=document.querySelector('.wrapped-orbit img');return img?.complete&&img.naturalWidth>0;});
  await a.page.locator('[data-action=wrapped-next]').click();assert.match(await a.page.locator('.wrapped-slide').innerText(),/DISCIPLINES/);
  await a.page.evaluate(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
  const downloading=a.page.waitForEvent('download');await a.page.locator('[data-action=wrapped-share]').click();const download=await downloading;assert.match(download.suggestedFilename(),/^hybride-wrapped-.*\.png$/);
  const bytes=fs.readFileSync(await download.path());assert.equal(bytes.subarray(1,4).toString(),'PNG');
  await a.page.locator('#dialog [data-action=dialog-close]').click();
  await a.page.locator('[data-tab=titles]').first().click();await a.page.locator('[data-action=equip-title][data-id=first]').click();await a.page.locator('.nav [data-tab=home]').click();assert.match(await a.page.locator('.welcome .title-badge').innerText(),/Premier pas/);
  await a.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert(db.get(A).journal.notifications.some(n=>n.id==='wrapped:'+previousMonthDay.slice(0,7)));

  const b=await device();
  // A legacy local file on another account must not be inherited.
  await b.page.evaluate(j=>localStorage.setItem('hybride-journal-v1',JSON.stringify(j)),old);
  await login(b,'b@example.invalid');assert.equal(db.get(B).journal.weights.length,0);assert.equal(db.get(B).journal.profile.configured,false);
  await b.page.locator('button[data-tab=profile]').click();await b.page.locator('[name=name]').fill('Camille');
  await b.page.locator('[name=sport][value=padel]').check();await b.page.locator('[name=equipment][value=band]').check();await b.page.locator('[name=strength]').fill('1');await b.page.locator('[name=run]').fill('0');await b.page.locator('[name=other]').fill('1');await b.page.locator('[name=sharing]').check();await b.page.locator('[name=feedSharing]').check();await b.page.locator('[name=circleSharing]').check();
  await b.page.locator('#profile-form button[type=submit]').click();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await b.page.locator('[data-tab=activities]').click();await b.page.locator('[data-action=duration][data-id="60"]').click();await b.page.locator('#activity-form button[type=submit]').click();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(db.get(B).journal.activities[0].sport,'padel');assert.equal(db.get(A).journal.activities.length,0);
  // Reusing an old activity must create a new record only after confirmation.
  await b.page.locator('[data-action=repeat-activity]').first().click();
  assert.equal(await b.page.locator('[name=minutes]').inputValue(),'60');assert.equal(db.get(B).journal.activities.length,1);
  await b.page.locator('[name=minutes]').fill('90');await b.page.locator('#activity-form button[type=submit]').click();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  assert.equal(db.get(B).journal.activities.length,2);assert(db.get(B).journal.activities.some(a=>a.minutes===90));
  await b.page.locator('.nav [data-tab=friends]').click();await b.page.getByText('Kévin',{exact:false}).first().waitFor();
  await a.page.locator('.nav [data-tab=friends]').click();await a.page.getByText('Camille',{exact:false}).first().waitFor();
  await a.page.locator('[data-action=character-self]').click();
  assert.match(await a.page.locator('#dialog').innerText(),/MA FICHE DE PERSONNAGE/);
  assert.match(await a.page.locator('#dialog').innerText(),/Classe privée/);
  assert.equal(await a.page.locator('#dialog .campaign-cell').count(),9);
  await a.page.locator('#dialog [data-action=dialog-close]').click();
  await a.page.locator('.friend-avatar[data-action=character-peer][data-id="'+B+'"]').click();
  assert.match(await a.page.locator('#dialog').innerText(),/Camille/);
  assert.doesNotMatch(await a.page.locator('#dialog').innerText(),/Classe privée|Poids|Semaines validées/);
  assert.equal(await a.page.locator('#dialog .campaign-cell').count(),9);
  await a.page.locator('#dialog [data-action=dialog-close]').click();
  const friendName=a.page.locator('.friend-name[data-action=character-peer][data-id="'+B+'"]');
  assert.match(await friendName.innerText(),/Camille.*›/s);await friendName.click();
  assert.match(await a.page.locator('#dialog').innerText(),/Camille/);
  await a.page.locator('#dialog [data-action=dialog-close]').click();
  assert.match(await a.page.locator('#main').innerText(),/Camille/);assert.match(await b.page.locator('#main').innerText(),/Classement/);
  assert.equal(links.length,0);
  assert.match(await a.page.locator('#main').innerText(),/Padel/);
  await a.page.locator('[data-action=react][data-emoji="🔥"]').first().click();
  await a.page.locator('[data-action=react][data-emoji="🔥"][aria-pressed=true]').first().waitFor();
  assert.equal(reactions.length,1);
  await a.page.locator('[data-action=react][data-emoji="🔥"][aria-pressed=true]').first().click();
  await a.page.locator('[data-action=react][data-emoji="🔥"][aria-pressed=false]').first().waitFor();assert.equal(reactions.length,0);
  await a.page.locator('[data-action=react][data-emoji="👏"]').first().click();
  await a.page.locator('[data-action=react][data-emoji="👏"][aria-pressed=true]').first().waitFor();
  await a.page.locator('[data-tab=wrappedArchive]').first().click();
  await a.page.locator('[data-action=circle-wrapped-open]').first().click();
  await a.page.locator('.wrapped-slide').waitFor();assert.match(await a.page.locator('.wrapped-slide').innerText(),/NOTRE HISTOIRE/);
  const collectiveDownload=a.page.waitForEvent('download');await a.page.locator('[data-action=wrapped-share]').click();assert.match((await collectiveDownload).suggestedFilename(),/^hybride-wrapped-cercle-/);
  await a.page.locator('#dialog [data-action=dialog-close]').click();
  await a.page.locator('.nav [data-tab=friends]').click();await a.page.getByText('Camille',{exact:false}).first().waitFor();

  await a.page.locator('[data-action=cheer]').click();await a.page.getByRole('button',{name:'Envoyé ✓'}).waitFor();assert.equal(cheers.length,1);
  await b.page.locator('[data-action=refresh-friends]').click();await b.page.getByText('1 reçu(s) cette semaine',{exact:false}).waitFor();
  await b.page.locator('.nav [data-tab=progression]').click();await b.page.locator('[data-tab=calendar]').click();await b.page.locator('[data-action=calendar-day][data-id="'+today+'"]').click();await b.page.locator('#dialog').getByText('Padel',{exact:true}).first().waitFor();await b.page.locator('#dialog [data-action=dialog-close]').click();
  await b.page.locator('[data-tab=monthlyReport]').click();await b.page.getByRole('heading',{name:'Bilan mensuel'}).waitFor();
  await b.page.locator('.nav [data-tab=progression]').click();await b.page.locator('[data-tab=personalGoals]').click();await b.page.locator('#personal-goal-form [name=label]').fill('Objectif test');await b.page.locator('#personal-goal-form [name=target]').fill('10');await b.page.locator('#personal-goal-form button').click();await b.page.getByRole('heading',{name:'Objectif test'}).waitFor();await b.page.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert.equal(db.get(B).journal.personalGoals.length,1);
  assert.equal(await a.page.locator('#friend-form').count(),0);
  assert.equal(await a.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  assert.equal(await b.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  // Custom names and optional third workout on a mobile viewport.
  const p=b.page;await p.locator('.nav [data-tab=entry]').click();await p.locator('[data-tab=strength]').last().click();
  assert.equal(await p.locator('[data-action=start][data-plan=C]').count(),0);
  await p.locator('[data-tab=program]').click();await p.locator('[name=nameA]').fill('Haut du corps');await p.locator('[name=nameB]').fill('Jambes');
  await p.locator('[name=enableC]').check();await p.locator('[name=nameC]').fill('Bras');
  await p.locator('.optional-plan-editor summary').filter({hasText:'Bras'}).click();await p.locator('[name=planC][value=hammerCurl]').check();
  await p.locator('#program-form button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await p.locator('button.back[data-tab=strength]').click();assert.match(await p.locator('[data-action=start][data-plan=A]').innerText(),/Haut du corps/);
  await p.locator('[data-action=start][data-plan=C]').click();await p.locator('[name=hammerCurl-r0]').fill('12');await p.locator('[name=hammerCurl-l0]').fill('8');await p.locator('#strength-form button[type=submit]').click();
  await p.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');assert.equal(db.get(B).journal.workouts.find(w=>w.plan==='C').exercises.hammerCurl[0].load,8);
  await p.locator('[data-tab=program]').click();await p.locator('[name=enableC]').uncheck();await p.locator('#program-form button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#sync-status').dataset.kind==='ok');
  await p.locator('button.back[data-tab=strength]').click();assert.equal(await p.locator('[data-action=start][data-plan=C]').count(),0);assert.match(await p.locator('#main').innerText(),/Séance C · Bras/);
  assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
  console.log('V3 navigateur : deux comptes distincts, migration, profil, saisie rapide, cercle automatique, répétition, partage et mobile OK');
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
