/* HYBRIDE V2 — three-way merge. No network or storage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HybridMerge=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
function stable(v){if(v===undefined)return 'undefined';if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(stable).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';}
const equal=(a,b)=>stable(a)===stable(b);
const order=['D','D+','C','C+','B','B+','A','A+','S','SS'];
const rank=(a,b)=>order[Math.max(order.indexOf(a),order.indexOf(b),0)];
function entries(s){
 const m=new Map();if(!s)return m;
 for(const x of s.workouts)m.set('muscu:'+x.id,x);
 for(const x of s.runs)m.set('course:'+(x.fitKey?'fit:'+x.fitKey:'id:'+x.id),x);
 for(const x of s.weights)m.set('poids:'+x.date,x);
 for(const x of s.activities||[])m.set('activité:'+x.id,x);
 for(const x of s.personalGoals||[])m.set('cible:'+x.id,x);
 for(const x of s.goals||[])m.set('objectif:'+x.week,x);
 for(const [k,v] of Object.entries(s.profile||{}))m.set('profil:'+k,v);
 for(const x of s.recovery||[])m.set('récupération:'+x.date,x);
 for(const [w,arr] of Object.entries(s.quests))for(const q of arr)m.set('quête:'+w+':'+q,true);
 for(const w of s.pauses)m.set('pause:'+w,true);
 return m;
}
function equivalent(k,a,b){
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&(k.startsWith('poids:')||k.startsWith('course:fit:'))){
  const {id:ia,...aa}=a,{id:ib,...bb}=b;return equal(aa,bb);
 }return equal(a,b);
}
function merge(base,local,remote,choices={}){
 const B=entries(base),L=entries(local),R=entries(remote),conflicts=[];
 const out={version:12,createdWeek:[local.createdWeek,remote.createdWeek,base?.createdWeek].filter(Boolean).sort()[0],workouts:[],runs:[],weights:[],recovery:[],activities:[],goals:[],personalGoals:[],profile:{},quests:{},pauses:[],rank:'D'};
 for(const k of [...new Set([...B.keys(),...L.keys(),...R.keys()])].sort()){
  const b=B.get(k),l=L.get(k),r=R.get(k);let v;
  if(equivalent(k,l,r))v=r??l;
  else if(equivalent(k,l,b))v=r;
  else if(equivalent(k,r,b))v=l;
  else if(b&&l&&r&&['muscu:','course:','activité:'].some(p=>k.startsWith(p))&&[l,r].some(x=>x.garminId&&(!b.garminId||x.garminId===b.garminId))&&(!l.garminId||!r.garminId||l.garminId===r.garminId)&&[l,r].some(x=>{const strip=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!['garminId','metrics','startTime'].includes(k)));return equal(strip(x),strip(b))&&(!b.startTime||x.startTime===b.startTime);})){
   const strip=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!['garminId','metrics','startTime'].includes(k)));const manual=equal(strip(l),strip(b))&&(!b.startTime||l.startTime===b.startTime)?r:l;
   const enriched=l.garminId?l:r;v={...manual,garminId:enriched.garminId,...(enriched.metrics?{metrics:enriched.metrics}:{}),...(manual.startTime||enriched.startTime?{startTime:manual.startTime||enriched.startTime}:{})};
  }
  else if(Object.hasOwn(choices,k))v=choices[k]==='remote'?r:l;
  else{conflicts.push({key:k,local:l,remote:r});v=l;}
  if(v===undefined)continue;
  if(k.startsWith('muscu:'))out.workouts.push(clone(v));
  else if(k.startsWith('course:'))out.runs.push(clone(v));
  else if(k.startsWith('poids:'))out.weights.push(clone(v));
  else if(k.startsWith('activité:'))out.activities.push(clone(v));
  else if(k.startsWith('cible:'))out.personalGoals.push(clone(v));
  else if(k.startsWith('objectif:'))out.goals.push(clone(v));
  else if(k.startsWith('profil:'))out.profile[k.slice(7)]=clone(v);
  else if(k.startsWith('récupération:'))out.recovery.push(clone(v));
  else if(k.startsWith('quête:')){const [,w,q]=k.split(':');(out.quests[w]??=[]).push(q);}
  else if(k.startsWith('pause:'))out.pauses.push(k.slice(6));
 }
 // Achievements are monotonic: never discard a previously awarded step.
 const baselines=[base?.weightBaseline,local.weightBaseline,remote.weightBaseline].filter(Boolean);
 out.weightBaseline=base?.weightBaseline||baselines.sort((a,b)=>a.date.localeCompare(b.date)||a.kg-b.kg)[0]||null;
 const awards=new Map();for(const a of [...(base?.weightAwards||[]),...(local.weightAwards||[]),...(remote.weightAwards||[])])if(!awards.has(a.step)||awards.get(a.step).date>a.date)awards.set(a.step,a);
 out.weightAwards=[...awards.values()].sort((a,b)=>a.step-b.step);
 const ns=new Map();for(const n of [...(base?.notifications||[]),...(local.notifications||[]),...(remote.notifications||[])]){
  const old=ns.get(n.id);ns.set(n.id,{...(old||n),read:!!(old?.read||n.read)});
 }
 out.notifications=[...ns.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
 // The remote server ledger wins; a local cache never invents collective rewards.
 out.circleAwards=clone(remote.circleAwards||[]);out.circleTitles=clone(remote.circleTitles||[]);
 out.garminSeen=[...new Set([...(base?.garminSeen||[]),...(local.garminSeen||[]),...(remote.garminSeen||[])])].sort();
 return {journal:out,conflicts};
}
function sameJournal(a,b){if(!a||!b)return a===b;return a.createdWeek===b.createdWeek&&a.rank===b.rank&&equal(a.circleAwards||[],b.circleAwards||[])&&equal(a.circleTitles||[],b.circleTitles||[])&&equal(a.weightBaseline??null,b.weightBaseline??null)&&equal(a.weightAwards??[],b.weightAwards??[])&&equal((a.notifications||[]).slice().sort((x,y)=>x.id.localeCompare(y.id)),(b.notifications||[]).slice().sort((x,y)=>x.id.localeCompare(y.id)))&&equal((a.garminSeen||[]).slice().sort(),(b.garminSeen||[]).slice().sort())&&equal([...entries(a)].sort(),[...entries(b)].sort());}
function completeRestore(current,backup){
 const out=clone(backup);
 // Consent stays current; collective entitlements are authoritative on the server.
 for(const k of ['sharing','circleSharing','feedSharing','coopUnlocked'])out.profile[k]=current.profile[k];
 out.circleAwards=clone(current.circleAwards||[]);out.circleTitles=clone(current.circleTitles||[]);
 return out;
}
return {merge,sameJournal,completeRestore};
});
