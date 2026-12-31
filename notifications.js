/* HYBRIDE V3.3 — deterministic inbox events, shared by the client and worker. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'),require('./social.js'),require('./progression.js'));else root.HybridNotifications=factory(root.HybridCore,root.HybridSocial,root.HybridProgress);})(globalThis,(C,S,P)=>{
'use strict';
// Only individual unlocks no longer supported by the journal are removed.
function reconcile(journal,today=C.isoDate()){
 const held=new Map(S.titles(journal,today).map(t=>[t.id,t.unlocked]));
 const future=[...journal.workouts,...journal.runs,...journal.activities,...(journal.circleTitles||[])].some(a=>a.date>today)||Object.keys(journal.quests).some(w=>w>today);
 if(!future)journal.notifications=(journal.notifications||[]).filter(n=>!n.id.startsWith('title:')||held.get(n.id.slice(6))!==false);
 return journal;
}
function collect(before,next,today=C.isoDate(),at=new Date().toISOString()){
 const map=new Map((next.notifications||[]).map(n=>[n.id,n]));
 const put=(id,kind,title,detail)=>{if(!map.has(id))map.set(id,{id,kind,title,detail,at,read:false});};
 const oldIds=new Set([...before.workouts,...before.runs,...before.activities].map(a=>a.id));
 const newItems=[...next.workouts.map(a=>({...a,label:'Musculation'})),...next.runs.map(a=>({...a,label:'Course · '+a.distance+' km'})),...next.activities.map(a=>({...a,label:(C.SPORTS[a.sport]||'Sport')+' · '+a.minutes+' min'}))].filter(a=>!oldIds.has(a.id));
 for(const a of newItems)put('activity:'+a.id,'activity',a.garminId?'Activité Garmin enregistrée':'Activité enregistrée',a.label+' · '+a.date);
 const a=C.calculate(before,today),b=C.calculate(next,today);
 const oldAwards=new Set((before.circleAwards||[]).map(x=>x.month));let collective=0;
 for(const reward of next.circleAwards||[])if(!oldAwards.has(reward.month)){collective+=reward.xp;put('circle-award:'+reward.month,'xp','Quête collective réussie · +'+reward.xp+' XP',reward.month);}
 const delta=b.xp-a.xp-collective;
 const newQuest=Object.entries(next.quests).flatMap(([w,qs])=>qs.filter(q=>!(before.quests[w]||[]).includes(q)).map(q=>w+':'+q));
 if(delta>0){
  const reason=[...newItems.map(x=>x.id),...newQuest].sort().join(',')||('correction:'+today+':'+a.xp+':'+b.xp);
  put('xp:'+reason.slice(0,230),'xp','+'+delta+' XP obtenus','Total : '+b.xp+' XP');
 }
 if(C.RANKS.indexOf(b.rank)>C.RANKS.indexOf(a.rank))put('rank:'+b.rank.name,'rank','Nouveau rang : '+b.rank.name,'Progression récompensée');
 const previousPhases=P.mainQuest(before,today).phases,phases=P.mainQuest(next,today).phases;
 phases.forEach((phase,i)=>{if(phase.done&&!previousPhases[i]?.done)put('phase:'+(i+1),'info','Phase de quête accomplie',phase.name);});
 const oldTitles=new Set(S.titles(before,today).filter(t=>t.unlocked).map(t=>t.id));
 for(const t of S.titles(next,today).filter(x=>x.unlocked&&!oldTitles.has(x.id)))put('title:'+t.id,'title','Titre débloqué',t.name);
 for(const w of Object.values(b.weeks))if(w.valid&&!a.weeks[w.week]?.valid)put('week:'+w.week,'week','Objectif hebdomadaire atteint','Semaine du '+w.week);
 const oldRecords=new Set(S.recordEvents(before).map(r=>r.date+':'+r.id));
 for(const r of S.recordEvents(next))if(!oldRecords.has(r.date+':'+r.id))put('record:'+r.date+':'+r.id,'record','Record personnel',C.CATALOG[r.id].name+' · '+[r.load?'+'+r.load+' kg':'',r.reps?'+'+r.reps+' reps':''].filter(Boolean).join(' · '));
 const ar=P.runRecords(before,today),br=P.runRecords(next,today);
 if(ar.longest&&br.longest?.distance>ar.longest.distance)put('longest:'+br.longest.id,'record','Nouvelle distance record',br.longest.distance+' km');
 for(const d of br.distances){const old=ar.distances.find(x=>x.km===d.km)?.best;if(old&&d.best&&d.best.duration<old.duration)put('runrecord:'+d.km+':'+d.best.id,'record','Record '+d.label,C.fmtDuration(d.best.duration));}
 next.notifications=[...map.values()];return reconcile(next,today);
}
return {collect,reconcile};
});
