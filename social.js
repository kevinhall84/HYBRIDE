/* HYBRIDE V3 — cosmetic achievements and privacy-minimised social summaries. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.HybridSocial=factory(root.HybridCore);})(typeof globalThis!=='undefined'?globalThis:this,C=>{
'use strict';
// Only strictly improved personal performances count, once per exercise per day.
function recordEvents(s){
 const events=[],best=new Map(),days=new Map();
 for(const w of s.workouts)for(const [id,sets] of Object.entries(w.exercises)){
  if(!sets.length)continue;const key=w.date+':'+id; if(!days.has(key))days.set(key,{date:w.date,id,sets:[]});days.get(key).sets.push(...sets);
 }
 for(const x of [...days.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
  const prior=best.get(x.id),load=Math.max(...x.sets.map(a=>a.load)),reps=Math.max(...x.sets.map(a=>a.reps));
  if(prior&&(load>prior.load||reps>prior.reps)){
   events.push({date:x.date,id:x.id,load:Math.max(0,load-prior.load),reps:Math.max(0,reps-prior.reps)});
  }
  best.set(x.id,{load:Math.max(load,prior?.load??0),reps:Math.max(reps,prior?.reps??0)});
 }
 return events;
}
function streak(score){
 let current=0,best=0; const weeks=Object.values(score.weeks).sort((a,b)=>a.week.localeCompare(b.week));
 for(const w of weeks){
  if(w.paused)continue;
  if(w.muscu+w.run+w.other>0){current++;best=Math.max(best,current);}
  else if(w.week!==score.current.week)current=0;
 }
 return {current,best};
}
const rareDefs=[
 {id:'rare-route',name:'L’Éclaireur',detail:'Découvre un nouveau parcours lors d’une sortie prévue.',test:(s,w)=>s.runs.some(r=>C.weekOf(r.date)===w&&r.newRoute)},
 {id:'rare-mobility',name:'Maître du mouvement',detail:'Consacre une activité à la mobilité ou au yoga.',test:(s,w)=>s.activities.some(a=>C.weekOf(a.date)===w&&a.sport==='yoga')||(s.quests[w]||[]).includes('mobility')},
 {id:'rare-variety',name:'L’Esprit ouvert',detail:'Pratique deux disciplines différentes dans la semaine, sans ajouter de séance à ton programme.',test:(s,w)=>new Set([...s.workouts.filter(a=>C.weekOf(a.date)===w).map(()=> 'strength'),...s.runs.filter(a=>C.weekOf(a.date)===w).map(()=> 'run'),...s.activities.filter(a=>C.weekOf(a.date)===w).map(a=>a.sport)]).size>=2}
];
function rareQuest(week){const n=C.weekDiff(week,'2027-01-04');return n>=0&&n%4===0?rareDefs[Math.floor(n/4)%rareDefs.length]:null;}
function rareEarned(s,score,id){return Object.values(score.weeks).some(w=>!w.paused&&rareQuest(w.week)?.id===id&&rareDefs.find(q=>q.id===id).test(s,w.week));}
function mixedScore(w){return !w||w.paused||w.progress==null?null:Math.round(.7*w.progress+30*Math.min(4,w.strength+w.run+w.other)/4);}
const TITLES=[
 ['force','La Force tranquille','50 séances de musculation',50,s=>s.workouts.length+s.activities.filter(a=>a.sport==='strength').length],
 ['endurance','L’Infatigable','50 jours de pratique cardio',50,s=>new Set([...s.runs,...s.activities.filter(a=>!['yoga','strength'].includes(a.sport))].map(a=>a.date)).size],
 ['explorer','L’Explorateur','5 disciplines différentes',5,s=>new Set([...s.activities.map(a=>a.sport),...(s.workouts.length?['strength']:[]),...(s.runs.length?['run']:[])]).size],
 ['mountain','Le Montagnard','10 activités de ski ou randonnée',10,s=>s.activities.filter(a=>['ski','hiking'].includes(a.sport)).length],
 ['racket','L’As de la raquette','20 séances de padel ou tennis',20,s=>s.activities.filter(a=>['padel','tennis'].includes(a.sport)).length],
 ['consistent','Le Persévérant','12 semaines validées',12,(s,score)=>score.validated],
 ['balanced','L’Athlète équilibré','10 jours de musculation et 10 jours de cardio',10,s=>Math.min(new Set([...s.workouts,...s.activities.filter(a=>a.sport==='strength')].map(a=>a.date)).size,new Set([...s.runs,...s.activities.filter(a=>!['yoga','strength'].includes(a.sport))].map(a=>a.date)).size)],
 ['pact','Frérots d’effort','4 semaines actives validées ensemble',4,s=>s.profile.coopUnlocked||s.circleTitles?.some(t=>t.id==='pact')?4:0],
 ...[
 ['circle-union','L’Union fait la force','Première quête collective réussie',1],
 ['circle-iron','Le Cercle de fer','100 activités cumulées dans le cercle',100],
 ['circle-unstoppable','Les Instopables','12 semaines validées ensemble',12],
 ['circle-invincible','Les Invincibles','24 semaines validées ensemble',24],
 ['circle-road','Compagnons de route','10 quêtes mensuelles collectives réussies',10],
 ['circle-brotherhood','La Confrérie HYBRIDE','52 semaines validées ensemble',52]
 ].map(([id,name,detail,target])=>[id,name,detail,target,s=>s.circleTitles?.some(t=>t.id===id)?target:0]),
 ['first','Premier pas','Première activité enregistrée',1,s=>s.workouts.length+s.runs.length+s.activities.length],
 ['awake','Éveillé','Première semaine validée',1,(s,score)=>score.validated],
 ['iron','Mains de fer','10 séances de musculation',10,s=>s.workouts.length+s.activities.filter(a=>a.sport==='strength').length],
 ['cap25','Le Cap des 25','25 km de course cumulés',25,s=>s.runs.reduce((n,r)=>n+r.distance,0)],
 ['centurion','Centurion','100 km de course cumulés',100,s=>s.runs.reduce((n,r)=>n+r.distance,0)],
 ['breaker','Briseur de limites','5 améliorations de records de charge ou de répétitions (jours/exercices distincts)',5,s=>recordEvents(s).length],
 ['return','Le Revenant','Valider une semaine active après une pause',1,(s,score)=>Object.values(score.weeks).some(w=>w.valid&&!w.paused&&s.pauses.includes(C.addDays(w.week,-7)))?1:0],
 ['monarch','Monarque de la régularité','36 semaines validées',36,(s,score)=>score.validated],
 ...[10,25,50].map((n,i)=>['runner'+i,'Coureur '+['I','II','III'][i],n+' sorties enregistrées',n,s=>s.runs.length]),
 ...[4,12,24].map((n,i)=>['streak'+i,'Flamme '+['I','II','III'][i],n+' semaines actives consécutives (pauses neutralisées)',n,(s,score)=>streak(score).best]),
 ['early','L’Aube tranquille','Une sortie commencée avant 7 h',1,s=>s.runs.some(r=>r.startTime&&r.startTime<'07:00')?1:0,true],
 ['newyear','Premier soleil','Une activité le 1er janvier',1,s=>[...s.workouts,...s.runs,...s.activities].some(a=>a.date.endsWith('-01-01'))?1:0,true],
 ['triple','Le Polyvalent','Trois disciplines différentes le même mois',1,s=>{const m=new Map();for(const [items,type] of [[s.workouts,'strength'],[s.runs,'run'],[s.activities,null]])for(const a of items){const k=a.date.slice(0,7);if(!m.has(k))m.set(k,new Set());m.get(k).add(type||a.sport);}return [...m.values()].some(x=>x.size>=3)?1:0;},true],
 ...rareDefs.map(q=>[q.id,q.name,q.detail,1,(s,score)=>rareEarned(s,score,q.id)?1:0])
];
// Cosmetic rarity follows effort/rarity of the condition, not community ownership.
const RARITY={'circle-union':'rare','circle-iron':'rare','circle-unstoppable':'epic','circle-invincible':'legendary','circle-road':'legendary','circle-brotherhood':'legendary',first:'common',awake:'common',iron:'common',cap25:'common',runner0:'common',early:'rare',newyear:'rare',triple:'rare',explorer:'rare',mountain:'rare',racket:'rare',breaker:'rare',return:'rare',runner1:'rare',streak0:'rare','rare-route':'rare','rare-mobility':'rare','rare-variety':'rare',force:'epic',endurance:'epic',consistent:'epic',balanced:'epic',centurion:'epic',pact:'epic',runner2:'epic',streak1:'epic',monarch:'legendary',streak2:'legendary'};
const RARITIES={common:{label:'Commun',order:0},rare:{label:'Rare',order:1},epic:{label:'Épique',order:2},legendary:{label:'Légendaire',order:3}};
function rarityFor(id){return RARITY[id]||'common';}
function titleByName(name){const t=TITLES.find(t=>t[1]===name);return t?{id:t[0],name:t[1],rarity:rarityFor(t[0])}:null;}
function titleById(id){const t=TITLES.find(t=>t[0]===id);return t&&!t[5]?{id:t[0],name:t[1],rarity:rarityFor(id)}:null;}
function equipped(state,today=C.isoDate()){return titles(state,today).find(t=>t.id===state.profile.equipped&&t.unlocked)||null;}
function titles(state,today=C.isoDate()){
 const score=C.calculate(state,today),s={...state,circleTitles:(state.circleTitles||[]).filter(t=>t.date<=today),workouts:state.workouts.filter(x=>x.date<=today),runs:state.runs.filter(x=>x.date<=today),activities:(state.activities||[]).filter(x=>x.date<=today)};
 return TITLES.map(([id,name,detail,target,fn,hidden])=>{const count=fn(s,score);return {id,name,detail,target,count,unlocked:count>=target,hidden:!!hidden,rarity:rarityFor(id)};});
}
function summary(state,today=C.isoDate()){
 if(!state.profile.sharing)return null;
 const score=C.calculate(state,today),ts=titles(state,today);
 const weeks=Object.values(score.weeks).sort((a,b)=>a.week.localeCompare(b.week)).slice(-9).map(w=>({week:w.week,progress:C.completion(w),valid:w.valid,paused:w.paused,
 strength:Math.min(w.muscu,7),run:Math.min(w.run,7),other:Math.min(w.other,7),targets:{strength:w.targets.strength,run:w.targets.run,other:w.targets.other}}));
 const feed=[];
 if(state.profile.feedSharing){
  const events=[...state.workouts.map(a=>({date:a.date,sport:'strength'})),...state.runs.map(a=>({date:a.date,sport:'run'})),...state.activities.map(a=>({date:a.date,sport:a.sport}))];
  const grouped=new Map();for(const a of events.filter(a=>a.date<=today&&a.date>=C.addDays(today,-13))){const k=a.date+':'+a.sport;const old=grouped.get(k);grouped.set(k,{date:a.date,sport:a.sport,count:Math.min(7,(old?.count||0)+1)});}
  feed.push(...[...grouped.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.sport.localeCompare(b.sport)).slice(0,40));
 }
 return {feed,visibility:'circle',display_name:state.profile.name,rank:score.rank.name,title:ts.find(t=>t.id===state.profile.equipped&&t.unlocked)?.name||'',weeks};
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
return {titles,summary,pact,recordEvents,streak,rareQuest,mixedScore,RARITIES,rarityFor,titleByName,titleById,equipped};
});
