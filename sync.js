/* HYBRIDE V2 • Supabase Auth + optimistic versioned journal, offline cache. */
'use strict';
(()=>{
const C=window.HybridCore,M=window.HybridMerge,S=window.HybridSocial,N=window.HybridNotifications,Q=window.HybridCircle;
const URL='https://kmxjoksepfifchopocfn.supabase.co',KEY='sb_publishable_teBHssy27qeJxDCS4A2Mow_BAegEKO-';
const db=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'hybride-auth-v2'}});
const V1='hybride-journal-v1',ACTIVE='hybride-active-v2',prefix='hybride-journal-v2:',table='hybride_journal';
const $=id=>document.getElementById(id);
let remoteFormat=null,remoteRevision=null,lastChecked=null,rulesChecked=0,rulesStatus="unknown",restoring=false;
let uid=null,env=null,raw=null,callbacks={},busy=false,conflict=null,scheduled=0,interval=0,changed=false,generation=0,published=null,circleCache=null,circleChecked=0,circlePending=null;
const clone=x=>JSON.parse(JSON.stringify(x));
const valid=x=>N.reconcile(C.cleanBackup(x,C.isoDate()),C.isoDate());
const key=()=>prefix+uid;
const status=(msg,kind='')=>{let b=$('sync-status');b.textContent=msg;b.dataset.kind=kind;b.title='Synchroniser ou résoudre un conflit';};
function write(next){
 if(localStorage.getItem(key())!==raw)throw Error('Journal modifié dans un autre onglet. Recharge cette page.');
 const serialized=JSON.stringify(next);localStorage.setItem(key(),serialized);raw=serialized;env=next;
}
function read(id){
 uid=id;raw=localStorage.getItem(key());
 if(raw){const e=JSON.parse(raw);e.local=valid(e.local);if(e.base)e.base=valid(e.base);env=e;}
 else{
  // Never infer ownership of an unscoped V1 journal from a new login.
  const old=localStorage.getItem(ACTIVE)===id?localStorage.getItem(V1):null;let journal=C.fresh(C.isoDate(),false);
  if(old){journal=valid(JSON.parse(old));}
  env={local:journal,base:null,revision:null,lastSync:null,archive:null,legacy:!!old};
  write(env);
 }
 return clone(env.local);
}
function setLocal(journal){
 if(!uid||!env)throw Error('Connecte-toi pour enregistrer.');
 if(restoring)throw Error('Restauration en cours.');
 if(conflict)throw Error('Résous le conflit de synchronisation avant une nouvelle modification.');
 write({...env,local:valid(journal),legacy:true});changed=true;status('En attente de synchronisation','pending');schedule(300);
}
function schedule(delay=0){clearTimeout(scheduled);scheduled=setTimeout(sync,delay);}
function cleanRemote(row){if(!row)return null;remoteFormat=row.journal.version;remoteRevision=row.revision;if(remoteFormat>C.VERSION)throw Error('Application obsolète · mets HYBRIDE à jour.');const journal=valid(row.journal);return {...row,format:row.journal.version,journal,needsRepair:(row.journal.notifications||[]).length!==journal.notifications.length};}
function checked(result){if(result.error)throw result.error;return result.data;}
function dirty(){return !env?.base||!M.sameJournal(env.local,env.base);}
function timeLabel(t){return t?new Date(t).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'jamais';}
async function finish(next,row,unchanged=false){
 const previous=env.local;
 const collectiveChanged=JSON.stringify(previous.circleAwards||[])!==JSON.stringify(next.circleAwards||[])||JSON.stringify(previous.circleTitles||[])!==JSON.stringify(next.circleTitles||[]);
 if(collectiveChanged){const annotated=clone(next);N?.collect(previous,annotated);annotated.rank=C.calculate(annotated).rank.name;if(!M.sameJournal(annotated,next)){next=annotated;changed=true;}}
 const updated=!M.sameJournal(previous,next);
 if(!unchanged)write({...env,local:next,base:clone(row.journal),revision:row.revision,lastSync:row.updated_at,legacy:false});
 conflict=null;if(updated)callbacks.state(clone(next));
 const g=generation,savedRaw=raw;await publishSummary(next,g,uid);
 if(next.profile.circleSharing&&g===generation&&raw===savedRaw){
  try{const c=await circle(false);if(g===generation&&raw===savedRaw){
   if(JSON.stringify(c.awards||[])!==JSON.stringify(next.circleAwards||[])||JSON.stringify(c.titles||[])!==JSON.stringify(next.circleTitles||[]))changed=true;
   const news=Q?.notificationEntries(next,c)||[];
   if(news.length){const updated={...next,notifications:[...next.notifications,...news]};setLocal(updated);callbacks.state(clone(updated));}
   callbacks.circle?.(c);
  }}catch(e){if(g===generation)console.warn('HYBRIDE cercle:',e.code||e.message);}
 }else if(!next.profile.circleSharing){circleCache=null;circleChecked=0;callbacks.circle?.(null);}
 if(g===generation&&raw===savedRaw)status('Synchronisé · '+timeLabel(lastChecked||env.lastSync),'ok');
}
async function checkRules(force=false){
 if(!force&&rulesStatus==='compatible'&&Date.now()-rulesChecked<300000)return true;
 const g=generation;
 const result=await db.functions.invoke('garmin-sync',{method:'POST',body:{action:'compatibility',rules:window.HybridRules}});
 if(g!==generation)return false;
 rulesChecked=Date.now();rulesStatus=result.error?'unavailable':result.data?.code==='compatible'&&result.data.rules===window.HybridRules?'compatible':'mismatch';
 return rulesStatus==='compatible';
}
async function sync(){
 if(!uid||!env||busy||conflict)return;
 if(localStorage.getItem(key())!==raw){status('Autre onglet actif · recharge cette page','error');return;}
 if(!navigator.onLine){status(dirty()?'Hors ligne · à synchroniser':'Hors ligne · dernière synchro '+timeLabel(env.lastSync),'pending');return;}
 busy=true;changed=false;const g=generation,start=raw,account=uid;status('Synchronisation…','pending');
 try{
  const session=checked(await db.auth.getSession()).session;
  if(!session||session.user.id!==account){status('Session expirée · reconnecte-toi','error');return;}
  if(g!==generation)return;
  if(!await checkRules(dirty())){if(g===generation)status(rulesStatus==='mismatch'?'Règles incompatibles · mise à jour requise':'Compatibilité Garmin indisponible · réessayer','error');return;}
  if(g!==generation||raw!==start||localStorage.getItem(key())!==raw){changed=true;return;}
  let row;
  const meta=env.base&&remoteFormat===C.VERSION&&!dirty()?checked(await db.from(table).select('revision,updated_at').eq('user_id',account).maybeSingle()):null;
  if(g!==generation||raw!==start||localStorage.getItem(key())!==raw){changed=true;return;}
  if(meta&&meta.revision===env.revision){remoteRevision=meta.revision;lastChecked=new Date().toISOString();await finish(env.local,{...meta,journal:env.base,format:C.VERSION},true);return;}
  const fetched=checked(await db.from(table).select('journal,revision,updated_at').eq('user_id',account).maybeSingle());if(g!==generation)return;row=cleanRemote(fetched);lastChecked=new Date().toISOString();
  if(g!==generation||raw!==start||localStorage.getItem(key())!==raw){changed=true;return;}
  let next=env.local;
  if(row){
   if(!env.base&&!env.legacy)next=row.journal;
   else{
    const result=M.merge(env.base,env.local,row.journal);
    if(result.conflicts.length){conflict={row,conflicts:result.conflicts,local:clone(env.local),base:env.base};status('Conflit · choisir les données','error');return;}
    next=result.journal;
   }
   next=valid(next);
   if(JSON.stringify(env.local.circleAwards||[])!==JSON.stringify(next.circleAwards||[])||JSON.stringify(env.local.circleTitles||[])!==JSON.stringify(next.circleTitles||[]))N?.collect(env.local,next);
   next.rank=C.calculate(next).rank.name;
   if(row.format===C.VERSION&&!row.needsRepair&&M.sameJournal(next,row.journal)){await finish(next,row);return;}
   const saved=cleanRemote(checked(await db.from(table).update({journal:next}).eq('user_id',account).eq('revision',row.revision).select('journal,revision,updated_at').maybeSingle()));
   if(g!==generation)return;
   if(!saved||raw!==start||localStorage.getItem(key())!==raw){changed=true;return;}
   await finish(saved.journal,saved);
  }else{
   if(env.base)throw Error('Journal distant absent : sauvegarde locale conservée.');
   const result=await db.from(table).insert({user_id:account,journal:next}).select('journal,revision,updated_at').single();
   if(result.error?.code==='23505'){changed=true;return;}
   const saved=cleanRemote(checked(result));
   if(g!==generation)return;
   if(raw!==start||localStorage.getItem(key())!==raw){changed=true;return;}
   await finish(saved.journal,saved);
  }
 }catch(e){if(g===generation){status(remoteFormat>C.VERSION?'Mise à jour nécessaire · recharge HYBRIDE':'Non synchronisé · réessayer','error');console.warn('HYBRIDE sync:',e.code||e.message);}}
 finally{busy=false;if(changed&&uid)schedule(600);}
}
async function publishSummary(journal,g,account){
 if(!S||!navigator.onLine||!account||g!==generation)return;
 const payload=S.summary(journal),fingerprint=JSON.stringify(payload);
 if(published===fingerprint)return;
 try{
  if(payload){checked(await db.from('hybride_shared_progress').upsert({user_id:account,...payload,updated_at:new Date().toISOString()},{onConflict:'user_id'}));}
  else {checked(await db.from('hybride_shared_progress').delete().eq('user_id',account));}
  if(g===generation){published=fingerprint;callbacks.social?.();}
 }catch(e){if(g===generation){published=null;callbacks.socialError?.();console.warn('HYBRIDE partage:',e.code||e.message);}}
}
async function socialAccount(){
 if(!uid||!navigator.onLine)throw Error('Connexion requise pour les amis.');
 const g=generation,account=uid,session=checked(await db.auth.getSession()).session;
 if(g!==generation||session?.user.id!==account)throw Error('Session terminée.');
 return {g,account};
}
async function circle(force=false){
 const {g,account}=await socialAccount();
 if(!force&&circleCache&&Date.now()-circleChecked<120000)return circleCache;
 if(circlePending)return circlePending;
 const promise=(async()=>{const result=checked(await db.rpc('hybride_circle_snapshot'));if(g!==generation||account!==uid)throw Error('Session terminée.');
  const c=result&&typeof result==='object'&&!Array.isArray(result)?result:{enabled:false,awards:[],titles:[]};
  circleCache=c;circleChecked=Date.now();if(Number.isFinite(c.journal_revision)&&c.journal_revision>(env?.revision??0)){if(busy)changed=true;else schedule(300);}return c;
 })();circlePending=promise;
 try{return await promise;}finally{if(circlePending===promise)circlePending=null;}
}
async function react(recipient,event,reaction){
 const {g}=await socialAccount();checked(await db.rpc('hybride_circle_react',{recipient_id:recipient,event_id:event,reaction}));if(g!==generation)throw Error('Session terminée.');
 circleChecked=0;return circle(true);
}
async function friends(){
 const {g,account}=await socialAccount();
 const shares=checked(await db.from('hybride_shared_progress').select('user_id,display_name,rank,title,weeks,updated_at,visibility,feed').eq('visibility','circle'));
 if(g!==generation)throw Error('Session terminée.');
 const cheers=checked(await db.from('hybride_cheers').select('sender,recipient,week').eq('week',C.weekOf(C.isoDate())));
 if(g!==generation)throw Error('Session terminée.');
 let collective=null;
 if(env?.local?.profile?.circleSharing)try{collective=await circle(true);}catch(e){console.warn('HYBRIDE cercle:',e.code||e.message);}
 if(g!==generation)throw Error('Session terminée.');
 return {account,shares:shares||[],cheers:cheers||[],collective};
}
async function cheer(recipient){
 const {g,account}=await socialAccount();if(recipient===account)throw Error('Encourage un autre membre.');
 const week=C.weekOf(C.isoDate());const result=await db.from('hybride_cheers').insert({sender:account,recipient,week});
 if(result.error&&result.error.code!=='23505')throw result.error;if(g!==generation)throw Error('Session terminée.');
}
async function history(){
 if(!uid||!navigator.onLine)throw Error('Connexion requise pour consulter les sauvegardes.');
 const g=generation,account=uid;const rows=checked(await db.from('hybride_journal_history').select('revision,updated_at').eq('user_id',account).order('revision',{ascending:false}).limit(65));
 if(g!==generation)throw Error('Session terminée.');return rows||[];
}
async function loadHistory(revision){
 if(!uid||!navigator.onLine)throw Error('Connexion requise.');
 if(busy||dirty()||conflict)throw Error('Synchronise tes modifications avant de restaurer une sauvegarde.');
 const g=generation,account=uid;const row=checked(await db.from('hybride_journal_history').select('journal').eq('user_id',account).eq('revision',revision).single());
 if(g!==generation)throw Error('Session terminée.');return valid(row.journal);
}
function lastExport(){try{return localStorage.getItem('hybride-export-v21:'+uid);}catch{return null;}}
function markExport(){try{localStorage.setItem('hybride-export-v21:'+uid,C.isoDate());}catch{}}
function jsonExport(value,name){
 const u=window.URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>window.URL.revokeObjectURL(u),2000);
}
function showConflict(){
 if(!conflict)return;
 const d=$('sync-dialog'),form=$('sync-conflicts');form.replaceChildren();
 const snapshot=conflict;
 for(const [i,c] of snapshot.conflicts.entries()){
  const field=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=c.key;field.append(legend);
  for(const kind of ['local','remote']){
   const label=document.createElement('label'),radio=document.createElement('input'),title=document.createElement('strong'),pre=document.createElement('pre');
   radio.type='radio';radio.name='choice'+i;radio.value=kind;radio.required=true;title.textContent=kind==='local'?' Cet appareil':' Sauvegarde distante';pre.textContent=c[kind]===undefined?'Entrée supprimée':JSON.stringify(c[kind],null,2);label.append(radio,title,pre);field.append(label);
  }form.append(field);
 }
 const b=document.createElement('button');b.type='submit';b.className='primary block';b.textContent='Valider mes choix';form.append(b);
 form.onsubmit=e=>{e.preventDefault();if(conflict!==snapshot)return;try{
  const choices=Object.create(null),fd=new FormData(form);snapshot.conflicts.forEach((c,i)=>choices[c.key]=fd.get('choice'+i));
  const next=valid(M.merge(snapshot.base,snapshot.local,snapshot.row.journal,choices).journal);
  // Retain both complete originals until the next conflict; user may export.
  write({...env,local:next,base:snapshot.row.journal,revision:snapshot.row.revision,archive:{local:snapshot.local,remote:snapshot.row.journal,date:new Date().toISOString()}});
  conflict=null;d.close();callbacks.state(clone(next));schedule();
 }catch(e){status(e.message,'error');}};
 if(!d.open)d.showModal();
}
async function unlock(id){
 if(navigator.onLine){const member=checked(await db.from('hybride_members').select('user_id').eq('user_id',id).maybeSingle());if(!member)throw Error('Compte non autorisé');}
 generation++;rulesChecked=0;rulesStatus="unknown";published=null;remoteFormat=null;remoteRevision=null;lastChecked=null;let journal=read(id);localStorage.setItem(ACTIVE,id);
 $('login-gate').hidden=true;$('app').hidden=false;
 callbacks.start(journal,uid,env.legacy);status('Chargé localement · synchronisation…','pending');
 schedule();clearInterval(interval);interval=setInterval(sync,20000);
}
function lock(message=''){
 generation++;rulesChecked=0;rulesStatus="unknown";remoteFormat=null;remoteRevision=null;lastChecked=null;circleCache=null;circleChecked=0;circlePending=null;uid=null;env=null;raw=null;conflict=null;published=null;clearTimeout(scheduled);clearInterval(interval);
 $('app').hidden=true;$('login-gate').hidden=false;$('login-message').textContent=message;
 if($('sync-dialog').open)$('sync-dialog').close();
 callbacks.lock?.();
}
function init(c){
 callbacks=c;
 $('sync-status').addEventListener('click',()=>conflict?showConflict():sync());
 $('sync-close').addEventListener('click',()=>$('sync-dialog').close());
 $('sync-export').addEventListener('click',()=>{if(conflict){jsonExport(conflict.local,'hybride-conflit-local.json');jsonExport(conflict.row.journal,'hybride-conflit-distant.json');}else if(env?.archive){jsonExport(env.archive.local,'hybride-conflit-local.json');jsonExport(env.archive.remote,'hybride-conflit-distant.json');}});
 $('login-form').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;$('login-message').textContent='Connexion…';
  try{const data=checked(await db.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value}));f.reset();await unlock(data.user.id);}
  catch(e){$('login-message').textContent=e.message==='Compte non autorisé'?'Compte non autorisé. Demande une invitation HYBRIDE.':'Connexion impossible. Vérifie tes identifiants, ta connexion ou le stockage local.';}
  finally{b.disabled=false;}
 });
 window.addEventListener('online',()=>schedule());window.addEventListener('offline',()=>{if(uid)status('Hors ligne · données locales','pending');});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
 window.addEventListener('storage',e=>{if(uid&&e.key===key()){status('Autre onglet actif · recharge cette page','error');}});
 db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'&&uid){localStorage.removeItem(ACTIVE);lock('Session terminée. Reconnecte-toi.');}});
 (async()=>{try{
  if(!navigator.onLine){const id=localStorage.getItem(ACTIVE);if(id&&localStorage.getItem(prefix+id)){await unlock(id);return;}}
  const result=await db.auth.getSession();if(result.data?.session){await unlock(result.data.session.user.id);return;}
  if(result.error&&(/fetch|network|retryable/i.test(result.error.message)||result.error.name==='AuthRetryableFetchError')){const id=localStorage.getItem(ACTIVE);if(id&&localStorage.getItem(prefix+id)){await unlock(id);return;}}
  lock('Connecte-toi avec ton compte HYBRIDE.');
 }catch(e){lock(e.message==='Compte non autorisé'?'Compte non autorisé. Demande une invitation HYBRIDE.':'Impossible de charger le journal. Garde tes données locales et réessaie.');}})();
}
async function logout(){
 if(!uid)return;
 if(busy||dirty()||conflict){status('Synchronise tes modifications avant de te déconnecter','error');return;}
 try{checked(await db.auth.signOut({scope:'local'}));localStorage.removeItem(ACTIVE);lock();}
 catch(e){status('Déconnexion impossible · réessayer','error');}
}
function diagnostics(){return {client:C.VERSION,server:remoteFormat,revision:remoteRevision??env?.revision??null,lastCheck:lastChecked,lastSync:env?.lastSync??null,conflicts:conflict?.conflicts?.length||0,dirty:dirty(),rules:rulesStatus,archive:!!env?.archive};}
async function clearLocal(){if(!uid||!navigator.onLine||busy||dirty()||conflict)throw Error('Synchronise avant d’effacer les données locales.');const account=uid,g=generation;const localDraft=localStorage.getItem('hybride-draft-v2:'+account);if(localDraft&&localDraft!=='null')throw Error('Termine ou abandonne ton brouillon avant d’effacer le cache.');if(env.archive)throw Error('Un conflit est archivé : exporte-le avant toute suppression manuelle.');const row=checked(await db.from(table).select('revision').eq('user_id',account).maybeSingle());if(g!==generation||busy||dirty()||!row||row.revision!==env.revision)throw Error('La sauvegarde distante a changé. Synchronise puis réessaie.');checked(await db.auth.signOut({scope:'local'}));localStorage.removeItem(prefix+account);localStorage.removeItem('hybride-draft-v2:'+account);if(localStorage.getItem(ACTIVE)===account)localStorage.removeItem(ACTIVE);lock('Données locales effacées. Reconnecte-toi pour les retrouver.');}
function exportArchive(){if(env?.archive){jsonExport(env.archive,'hybride-conflit-archive.json');return true;}return false;}
function deleteArchive(){if(!uid||!env?.archive)return false;if(conflict||busy||restoring||dirty())throw Error('Synchronise et résous les conflits avant de supprimer l’archive.');write({...env,archive:null});return true;}
async function restoreComplete(backup){
 if(!uid||!navigator.onLine||busy||dirty()||conflict||!env.base)throw Error('Synchronise ton journal avant la restauration complète.');
 const g=generation,account=uid,start=raw,revision=env.revision;busy=true;restoring=true;changed=false;status('Restauration…','pending');
 try{
  if(!await checkRules(true))throw Error('Compatibilité des règles non confirmée. Réessaie après la mise à jour.');
  if(g!==generation||raw!==start||localStorage.getItem(key())!==start)throw Error('Journal local modifié. Recharge cette page.');
  const next=valid(M.completeRestore(env.local,backup));
  const saved=cleanRemote(checked(await db.from(table).update({journal:next}).eq('user_id',account).eq('revision',revision).select('journal,revision,updated_at').maybeSingle()));
  if(!saved)throw Error('La sauvegarde distante a changé. Synchronise puis recommence.');
  if(g!==generation||raw!==start||localStorage.getItem(key())!==start)throw Error('Restauration distante enregistrée. Recharge pour la récupérer.');
  // Do not merge the previous monotonic notification/ID sets back into this replacement.
  write({...env,local:saved.journal,base:clone(saved.journal),revision:saved.revision,lastSync:saved.updated_at,legacy:false});
  lastChecked=new Date().toISOString();restoring=false;callbacks.state(clone(saved.journal));status('Synchronisé · '+timeLabel(lastChecked),'ok');
  published=null;changed=true;return true;
 }catch(e){if(g===generation)status('Restauration à vérifier · synchroniser','error');throw e;}
 finally{busy=false;restoring=false;if(g===generation)schedule(600);}
}
function reauth(){localStorage.removeItem(ACTIVE);lock('Reconnecte-toi. Les modifications locales sont conservées.');}
async function testGarmin(){
 if(!uid||!navigator.onLine)return 'unavailable';
 const result=await db.functions.invoke('garmin-connect-check',{method:'POST',body:{}});
 return result.error?'unavailable':result.data?.code||'unavailable';
}
async function garmin(action){
 if(!uid||!navigator.onLine)throw Error('Connexion requise');
 const result=await db.functions.invoke('garmin-sync',{method:'POST',body:{action,rules:window.HybridRules}});
 if(result.error)throw result.error;if(action==='sync'||action==='enable')schedule(300);
 return result.data;
}
window.HybridSync={diagnostics,deleteArchive,restoreComplete,clearLocal,garmin,testGarmin,init,setLocal,logout,sync,exportArchive,reauth,history,loadHistory,lastExport,markExport,friends,cheer,circle,react,account:()=>uid,draftKey:()=>uid?'hybride-draft-v2:'+uid:null};
})();
