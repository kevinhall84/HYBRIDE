/* HYBRIDE Wrapped – private summaries derived from the existing journal. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core'),require('./social'),require('./performance'));else root.HybridWrapped=factory(root.HybridCore,root.HybridSocial,root.HybridPerformance);})(globalThis,(C,S,V)=>{
'use strict';
const ym=k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k);
const yy=k=>/^\d{4}$/.test(k);
function moveMonth(key,step){const d=new Date(key+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+step);return d.toISOString().slice(0,7);}
function bounds(key){if(ym(key)){const start=key+'-01';return {start,end:C.addDays(moveMonth(key,1)+'-01',-1),annual:false};}if(yy(key))return {start:key+'-01-01',end:key+'-12-31',annual:true};return null;}
function firstActivity(s){return V.events(s).map(e=>e.date).sort()[0]||null;}
function periods(s,today=C.isoDate()){
 const first=firstActivity(s),months=[],years=[];if(!first)return {months,years};
 for(let k=moveMonth(today.slice(0,7),-1);k>=first.slice(0,7);k=moveMonth(k,-1))months.push(k);
 for(let y=Number(today.slice(0,4))-1;y>=Number(first.slice(0,4));y--)years.push(String(y));
 return {months,years};
}
function label(key){return yy(key)?key:new Date(key+'-01T12:00:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'});}
function notificationEntries(s,today=C.isoDate(),at=new Date().toISOString()){
 const first=firstActivity(s);if(!first)return [];const existing=new Set((s.notifications||[]).map(n=>n.id));
 const keys=[moveMonth(today.slice(0,7),-1),String(Number(today.slice(0,4))-1)];
 return keys.filter(k=>bounds(k).end>=first&&!existing.has('wrapped:'+k)).map(k=>({id:'wrapped:'+k,kind:'info',title:yy(k)?'Ton Wrapped annuel est prêt !':'Ton Wrapped mensuel est prêt !',detail:'Découvre ta progression · '+label(k),at,read:false}));
}
function scoreAt(s,date){return C.calculate({...s,rank:'D'},date);}
function titlesAt(s,date){
 // The cooperative badge is not dated in the profile. Only count when an actual dated unlock exists.
 const pact=(s.notifications||[]).some(n=>n.id==='title:pact'&&C.isoDate(new Date(n.at))<=date);
 return S.titles({...s,rank:'D',profile:{...s.profile,coopUnlocked:pact}},date).filter(t=>t.unlocked);
}
function runImprovements(s,start,end){
 const records=[];const best=new Map(),days=new Map();
 for(const r of s.runs.filter(r=>r.date<=end)){if(!days.has(r.date))days.set(r.date,[]);days.get(r.date).push(r);}
 for(const [date,runs] of [...days].sort((a,b)=>a[0].localeCompare(b[0]))){
  const values=[['Distance',Math.max(...runs.map(r=>r.distance))]];
  for(const [n,km] of [['5 km',5],['10 km',10],['Semi',21.0975],['Marathon',42.195]]){const matches=runs.filter(r=>Math.abs(r.distance-km)<=km*.01+1e-8);if(matches.length)values.push([n,-Math.min(...matches.map(r=>r.duration))]);}
  for(const [key,value] of values){if(best.has(key)&&value>best.get(key)&&date>=start)records.push({date,label:key});best.set(key,Math.max(value,best.get(key)??-Infinity));}
 }
 return records;
}
function report(s,key,today=C.isoDate()){
 const b=bounds(key);if(!b||b.end>=today)return null;const {start,end,annual}=b,prior=C.addDays(start,-1);
 const items=V.events(s).filter(a=>a.date>=start&&a.date<=end),sports=new Map(),months=new Map();
 let minutes=0,known=0,km=0,strength=0,run=0;
 for(const a of items){
  sports.set(a.sport,(sports.get(a.sport)||0)+1);months.set(a.date.slice(0,7),(months.get(a.date.slice(0,7))||0)+1);
  if(a.sport==='strength')strength++;if(a.kind==='run'){run++;km+=a.distance;}
  const m=a.kind==='run'?a.duration/60:a.minutes||a.metrics?.duration/60||0;if(m>0){known++;minutes+=m;}
 }
 const disciplines=[...sports].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const before=scoreAt(s,prior),after=scoreAt(s,end);
 const weeks=Object.values(after.weeks).filter(w=>C.addDays(w.week,6)>=start&&C.addDays(w.week,6)<=end&&w.week>=s.createdWeek&&!w.paused);
 let streak=0,bestStreak=0;for(const w of weeks.sort((a,b)=>a.week.localeCompare(b.week))){if(w.muscu+w.run+w.other){streak++;bestStreak=Math.max(streak,bestStreak);}else streak=0;}
 const prevTitles=new Set(titlesAt(s,prior).map(t=>t.id)),newTitles=titlesAt(s,end).filter(t=>!prevTitles.has(t.id)).sort((a,b)=>S.RARITIES[b.rarity].order-S.RARITIES[a.rarity].order||a.id.localeCompare(b.id));
 const strengthRecords=S.recordEvents(s).filter(r=>r.date>=start&&r.date<=end),runningRecords=runImprovements(s,start,end);
 const longest=items.filter(a=>a.kind==='run').sort((a,b)=>b.distance-a.distance)[0]||null;
 const bestMonth=[...months].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]||null;
 const count=items.length,other=count-strength-run;
 const identity=!count?'À ton rythme':strength>=2&&run>=2&&Math.min(strength,run)/Math.max(strength,run)>=.35?'L’Hybride':disciplines.length>=4?'L’Aventurier':strength>count/2?'La Force tranquille':run>count/2?'L’Endurant':bestStreak>=4?'Le Persévérant':'L’Explorateur';
 return {key,start,end,annual,count,days:new Set(items.map(a=>a.date)).size,minutes,known,km,strength,run,other,disciplines,weeks:weeks.length,validated:weeks.filter(w=>w.valid).length,bestStreak,xp:after.xp-before.xp,rankBefore:before.rank.name,rankAfter:after.rank.name,newTitles,records:strengthRecords.length+runningRecords.length,strengthRecords:strengthRecords.length,runningRecords:runningRecords.length,longest:longest?.distance??null,bestMonth,identity,partial:!!firstActivity(s)&&firstActivity(s)>start};
}
return {bounds,periods,label,report,notificationEntries,moveMonth};
});
