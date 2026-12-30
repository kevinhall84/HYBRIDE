/* HYBRIDE V3 — cosmetic achievements and privacy-minimised social summaries. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.HybridSocial=factory(root.HybridCore);})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
const TITLES=[
 ['force','La Force tranquille','50 séances de musculation',50,s=>s.workouts.length],
 ['endurance','L’Infatigable','50 jours de pratique cardio',50,s=>new Set([...s.runs,...s.activities.filter(a=>a.sport!=='yoga')].map(a=>a.date)).size],
 ['explorer','L’Explorateur','5 disciplines différentes',5,s=>new Set([...s.activities.map(a=>a.sport),...(s.workouts.length?['strength']:[]),...(s.runs.length?['run']:[])]).size],
 ['mountain','Le Montagnard','10 activités de ski ou randonnée',10,s=>s.activities.filter(a=>['ski','hiking'].includes(a.sport)).length],
 ['racket','L’As de la raquette','20 séances de padel ou tennis',20,s=>s.activities.filter(a=>['padel','tennis'].includes(a.sport)).length],
 ['consistent','Le Persévérant','12 semaines validées',12,(s,score)=>score.validated],
 ['balanced','L’Athlète équilibré','10 jours de musculation et 10 jours de cardio',10,s=>Math.min(new Set(s.workouts.map(a=>a.date)).size,new Set([...s.runs,...s.activities.filter(a=>a.sport!=='yoga')].map(a=>a.date)).size)],
 ['pact','Frères d’effort','4 semaines actives validées ensemble',4,s=>s.profile.coopUnlocked?4:0],
 ['first','Premier pas','Première activité enregistrée',1,s=>s.workouts.length+s.runs.length+s.activities.length]
];
function titles(state,today=C.isoDate()){
 const score=C.calculate(state,today),s={...state,workouts:state.workouts.filter(x=>x.date<=today),runs:state.runs.filter(x=>x.date<=today),activities:(state.activities||[]).filter(x=>x.date<=today)};
 return TITLES.map(([id,name,detail,target,fn])=>{const count=fn(s,score);return {id,name,detail,target,count,unlocked:count>=target};});
}
function summary(state,today=C.isoDate()){
 if(!state.profile.sharing)return null;
 const score=C.calculate(state,today),ts=titles(state,today);
 const weeks=Object.values(score.weeks).sort((a,b)=>a.week.localeCompare(b.week)).slice(-9).map(w=>({week:w.week,progress:C.completion(w),valid:w.valid,paused:w.paused,
 strength:Math.min(w.muscu,7),run:Math.min(w.run,7),other:Math.min(w.other,7),targets:{strength:w.targets.strength,run:w.targets.run,other:w.targets.other}}));
 return {visibility:'circle',display_name:state.profile.name,rank:score.rank.name,title:ts.find(t=>t.id===state.profile.equipped&&t.unlocked)?.name||'',weeks};
}
function pact(a,b,today=C.isoDate()){
 const current=C.weekOf(today),map=new Map(b.filter(w=>w.week<current).map(w=>[w.week,w]));
 let count=0,best=0;
 for(const w of [...a].filter(w=>w.week<current).sort((x,y)=>x.week.localeCompare(y.week))){
  const peer=map.get(w.week);if(!peer)continue;
  if(w.paused||peer.paused)continue;
  if(w.valid&&peer.valid){count++;best=Math.max(best,count);}else count=0;
 }
 return {count:Math.min(best,4),complete:best>=4};
}
return {titles,summary,pact};
});
