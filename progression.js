/* HYBRIDE • Training insights, derived from the validated journal. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.HybridProgress=factory(root.HybridCore);})(typeof globalThis!=='undefined'?globalThis:this,(C)=>{
'use strict';
const uniqueDates=items=>new Set(items.map(x=>x.date)).size;
function recoveryAdvice(entry,state,today=C.isoDate()){
 if(!entry||entry.date!==today)return {tone:'neutral',label:'À renseigner',text:'Fais le point sur tes sensations avant de choisir ta séance.'};
 if(entry.pain)return {tone:'rest',label:'Prudence · repos',text:'Évite le mouvement douloureux et les efforts intenses. Si la douleur persiste, s’aggrave ou est inhabituelle, demande un avis professionnel.'};
 if(entry.fatigue===5||entry.soreness===5)return {tone:'rest',label:'Récupération prioritaire',text:'Privilégie le repos ou une activité douce si elle est confortable. Ne cherche pas à rattraper une séance.'};
 if(state.pauses.includes(C.weekOf(today)))return {tone:'rest',label:'Pause planifiée',text:'Respecte ta période de pause. Reprends progressivement lorsque tu le souhaites et que tes sensations le permettent.'};
 const yesterday=C.addDays(today,-1),didStrength=state.workouts.some(x=>x.date===yesterday)||(state.activities||[]).some(a=>a.sport==='strength'&&a.date===yesterday),didHardRun=state.runs.some(x=>x.date===yesterday&&x.rpe>=7);
 const difficult=entry.fatigue>=4||entry.soreness>=4||(entry.sleep!==null&&entry.sleep<6);
 if(difficult||entry.motivation<=2||(didStrength&&entry.soreness>=3)||didHardRun)return {tone:'caution',label:'Allège si nécessaire',text:'Si tu t’entraînes, privilégie une sortie facile ou une séance de musculation plus courte (par exemple une série de moins par exercice), avec de la marge. Pas d’augmentation de charge aujourd’hui. Repos si tu en ressens le besoin.'};
 return {tone:'ready',label:'Sensations favorables',text:'Tu peux envisager la séance prévue, selon ton échauffement. Garde environ 2 répétitions en réserve en muscu et respecte tes jours de récupération.'};
}
function recoveryWeek(state,week,today=C.isoDate()){
 const days=(state.recovery||[]).filter(r=>r.date>=week&&r.date<=C.addDays(week,6)&&r.date<=today);
 const sleeps=days.filter(r=>r.sleep!==null);return {count:days.length,averageSleep:sleeps.length?sleeps.reduce((a,r)=>a+r.sleep,0)/sleeps.length:null,sleepCount:sleeps.length,averageFatigue:days.length?days.reduce((a,r)=>a+r.fatigue,0)/days.length:null};
}
function strengthRecords(state,today=C.isoDate()){
 const exercises=new Map(Object.entries(C.CATALOG));
 const map=new Map();
 for(const w of state.workouts.filter(x=>x.date<=today))for(const [eid,sets] of Object.entries(w.exercises)){
  if(!exercises.has(eid))continue;
  const r=map.get(eid)||{id:eid,name:exercises.get(eid).name,loadLabel:exercises.get(eid).load,heavy:null,reps:null,dates:new Set()};
  if(sets.length)r.dates.add(w.date);
  for(const set of sets){
   const x={...set,date:w.date,workoutId:w.id};
   if(!r.heavy||x.load>r.heavy.load||(x.load===r.heavy.load&&x.reps>r.heavy.reps))r.heavy=x;
   if(!r.reps||x.reps>r.reps.reps||(x.reps===r.reps.reps&&x.load>r.reps.load))r.reps=x;
  }
  map.set(eid,r);
 }
 return [...map.values()].filter(r=>r.heavy).map(({dates,...r})=>({...r,sessions:dates.size})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}
function runRecords(state,today=C.isoDate()){
 const runs=state.runs.filter(r=>r.date<=today);
 const longest=[...runs].sort((a,b)=>b.distance-a.distance||a.duration-b.duration)[0]||null;
 // A session distance is not a split. Only compare completed runs within 1% of the target.
 const distances=[{label:'5 km',km:5},{label:'10 km',km:10},{label:'Semi-marathon',km:21.0975},{label:'Marathon',km:42.195}].map(d=>{
  const best=runs.filter(r=>Math.abs(r.distance-d.km)<=d.km*.01+1e-8).sort((a,b)=>a.duration-b.duration||b.distance-a.distance)[0]||null;
  return {...d,best};
 });
 return {longest,distances};
}
function milestones(state,today=C.isoDate()){
 const workouts=state.workouts.filter(x=>x.date<=today),runs=state.runs.filter(x=>x.date<=today),other=(state.activities||[]).filter(x=>x.date<=today),score=C.calculate(state,today);
 const habit=ids=>Object.entries(state.quests).filter(([w,q])=>w<=C.weekOf(today)&&C.questList(w).some(x=>ids.includes(x.id)&&q.includes(x.id))).length;
 return {strength:uniqueDates([...workouts,...other.filter(x=>x.sport==='strength')]),endurance:uniqueDates([...runs,...other.filter(x=>!['yoga','strength'].includes(x.sport))]),mobility:new Set([...Object.entries(state.quests).filter(([w,q])=>w<=C.weekOf(today)&&C.questList(w).some(x=>['mobility','balance','core','calves'].includes(x.id)&&q.includes(x.id))).map(([w])=>w),...other.filter(x=>x.sport==='yoga').map(x=>C.weekOf(x.date))]).size,mental:habit(['mind','breath','review']),regularity:score.validated,recovery:uniqueDates((state.recovery||[]).filter(x=>x.date<=today))};
}
const SKILLS=[
 {id:'strength',name:'Force',unit:'jours de musculation',levels:[2,8,20,40],detail:'Séances distinctes, technique et progression.'},
 {id:'endurance',name:'Endurance',unit:'jours de pratique cardio',levels:[2,8,20,40],detail:'Course et autres activités sportives consignées.'},
 {id:'mobility',name:'Mobilité et stabilité',unit:'semaines avec une quête dédiée',levels:[1,4,10,20],detail:'Mobilité, équilibre, gainage ou mollets.'},
 {id:'mental',name:'Mental',unit:'semaines avec une quête dédiée',levels:[1,4,10,20],detail:'Respiration, méditation, affirmations ou bilan.'},
 {id:'regularity',name:'Régularité',unit:'semaines validées',levels:[3,10,20,36],detail:'Objectifs personnels selon les règles XP.'}
];
const LEVELS=['À découvrir','Initiation','En progression','Confirmé','Durable'];
function skillTree(state,today=C.isoDate()){
 const counts=milestones(state,today);
 return SKILLS.map(s=>{
  const count=counts[s.id],level=s.levels.filter(n=>count>=n).length,next=s.levels[level]??s.levels.at(-1),start=level?s.levels[level-1]:0;
  return {...s,count,level,label:LEVELS[level],next,percent:level===s.levels.length?100:Math.round((count-start)/(next-start)*100)};
 });
}
const PHASES=[
 {name:'Fondations',requirements:{regularity:3,strength:6,endurance:6,recovery:3,mobility:1,mental:1}},
 {name:'Équilibre',requirements:{regularity:10,strength:20,endurance:20,recovery:8,mobility:4,mental:4}},
 {name:'Athlète hybride',requirements:{regularity:20,strength:40,endurance:40,recovery:15,mobility:8,mental:8}},
 {name:'Durabilité',requirements:{regularity:36,strength:72,endurance:72,recovery:24,mobility:16,mental:16}}
];
const LABELS={strength:'Jours de musculation',endurance:'Jours de pratique cardio',regularity:'Semaines validées',mobility:'Semaines de mobilité ou stabilité',mental:'Semaines de pratique mentale',recovery:'Bilans de récupération (jours)'};
function mainQuest(state,today=C.isoDate()){
 const counts=milestones(state,today);
 const phases=PHASES.map(p=>{
  const goals=Object.entries(p.requirements).map(([id,target])=>({id,label:LABELS[id],count:counts[id],target,done:counts[id]>=target}));
  return {name:p.name,goals,done:goals.every(g=>g.done),percent:Math.round(goals.reduce((sum,g)=>sum+Math.min(g.count/g.target,1),0)/goals.length*100)};
 });
 const index=phases.findIndex(p=>!p.done);
 return {phases,index,active:phases[index<0?phases.length-1:index],complete:index<0};
}
return {recoveryAdvice,recoveryWeek,strengthRecords,runRecords,milestones,skillTree,mainQuest};
});
