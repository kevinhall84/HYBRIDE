/* HYBRIDE • Pure logic, no network. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HybridCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const DAY=86400000, VERSION=1, RANKS=[{name:'D',xp:0,weeks:0},{name:'C',xp:2000,weeks:3},{name:'B',xp:6000,weeks:10},{name:'A',xp:12000,weeks:20},{name:'S',xp:20000,weeks:36}];
const QUESTS=[
{id:'mobility',name:'Mobilité hanches & chevilles',detail:'5 min de mouvements doux et contrôlés (version courte).',time:'5 min'},
{id:'core',name:'Gainage face & côtés',detail:'3 tours : 20 s face, 20 s de chaque côté ; repos court.',time:'4–5 min'},
{id:'calves',name:'Mollets debout',detail:'2 séries de 12 répétitions, montée et descente lentes.',time:'3 min'},
{id:'balance',name:'Équilibre sur une jambe',detail:'2 × 30 s par côté, près d’un appui.',time:'3 min'},
{id:'weigh',name:'Mesure du matin',detail:'Te peser dans des conditions habituelles et saisir la mesure.',time:'2 min'},
{id:'breath',name:'Respiration lente',detail:'Inspirer et expirer calmement, sans forcer.',time:'5 min'},
{id:'mind',name:'Méditation & affirmations',detail:'Respirer, puis formuler quelques affirmations positives réalistes.',time:'5 min'},
{id:'review',name:'Retour sur la semaine',detail:'Noter un point réussi et un point à améliorer.',time:'3 min'}
];
const PLANS={
A:{title:'Force & stabilité',description:'Enchaîne les mouvements sans te presser. Priorité à la technique.',exercises:[
{id:'goblet',name:'Squat goblet',sets:3,reps:'8–12',defaultReps:10,load:'haltère',tip:'Haltère devant la poitrine, contrôle la descente.'},
{id:'push',name:'Pompes sur poignées',sets:3,reps:'8–15',defaultReps:10,load:'gilet',tip:'Corps gainé. Sans lest si nécessaire.'},
{id:'row',name:'Rowing haltères',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Dos neutre, coudes vers les hanches.'},
{id:'rdl',name:'Soulevé de terre roumain',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Hanches vers l’arrière, dos neutre.'},
{id:'press',name:'Développé épaules',sets:2,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Debout ou assis, sans cambrer.'},
{id:'deadbug',name:'Dead bug',sets:2,reps:'8–12 / côté',defaultReps:8,load:'sans charge',tip:'Lombaires stables, mouvement lent.'}]},
B:{title:'Unilatéral & gainage',description:'Un complément à A pour travailler tout le corps et la stabilité.',exercises:[
{id:'lunge',name:'Fentes arrière lestées',sets:3,reps:'8–12 / jambe',defaultReps:10,load:'par haltère',tip:'Pas contrôlé, genou stable. Répétitions par jambe.'},
{id:'floorpress',name:'Développé au sol',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Coudes à environ 45°, amplitude confortable.'},
{id:'rowone',name:'Rowing unilatéral',sets:3,reps:'8–12 / côté',defaultReps:10,load:'haltère',tip:'Appui stable, éviter la rotation du tronc.'},
{id:'bridge',name:'Pont fessier lesté',sets:3,reps:'10–15',defaultReps:12,load:'charge totale',tip:'Charge sur le bassin protégée, pousser par les talons.'},
{id:'lateral',name:'Élévations latérales',sets:2,reps:'12–15',defaultReps:12,load:'par haltère',tip:'Charge légère, amplitude confortable.'},
{id:'calf',name:'Mollets debout',sets:2,reps:'12–20',defaultReps:15,load:'charge totale',tip:'Montée et descente lentes. Appui si besoin.'}]}
};
const isoDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dayNumber=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z')/DAY;return Number.isFinite(n)&&new Date(n*DAY).toISOString().slice(0,10)===s?n:NaN;};
const fromDay=n=>new Date(n*DAY).toISOString().slice(0,10);
const addDays=(s,n)=>fromDay(dayNumber(s)+n);
const weekOf=s=>{const n=dayNumber(s);return fromDay(n-((n+3)%7+7)%7);};
const weekDiff=(a,b)=>(dayNumber(a)-dayNumber(b))/7;
const validDate=(s,today=isoDate())=>Number.isFinite(dayNumber(s))&&s>='2000-01-01'&&s<=today;
const id=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const questList=week=>{const n=weekDiff(week,'2025-01-06');const order=[0,5,3,7,2,6,1,4];const start=((n*3)%8+8)%8;return [0,1,2].map(i=>QUESTS[order[(start+i)%8]]);};
function fresh(today=isoDate()){return {version:VERSION,createdWeek:weekOf(today),workouts:[],runs:[],weights:[],quests:{},pauses:[],rank:'D'};}
function weightBonus(weights){
 const w=[...weights].sort((a,b)=>a.date.localeCompare(b.date));if(!w.length)return {xp:0,levels:[],baseline:null,awards:[]};
 const baseline=w[0].kg,levels=[],awards=[];
 for(let step=1;baseline+step*.5<=65+1e-8;step++){
  const target=+(baseline+step*.5).toFixed(2);
  let first=null,second=null;
  for(const entry of w){if(entry.kg>=target-1e-8){if(!first)first=entry;else if(dayNumber(entry.date)-dayNumber(first.date)>=7){second=entry;break;}}else first=null;}
  if(second){levels.push(target);awards.push({target,date:second.date,xp:30});}
 }
 return {xp:levels.length*30,levels,baseline,awards};
}
function calculate(state,today=isoDate()){
 const current=weekOf(today), map={};
 const get=w=>map[w]||(map[w]={week:w,muscu:0,run:0,quest:0,paused:false,valid:false,raw:0,penalty:0,weight:0,xp:0});
 const pastDates=[state.createdWeek,...state.workouts.map(x=>weekOf(x.date)),...state.runs.map(x=>weekOf(x.date)),...state.weights.map(x=>weekOf(x.date)),...Object.keys(state.quests),...state.pauses].filter(w=>w<=current);
 const first=pastDates.sort()[0]||current;
 for(let w=first;w<=current;w=addDays(w,7))get(w);
 state.workouts.filter(x=>x.date<=today).forEach(x=>get(weekOf(x.date)).muscu++);
 state.runs.filter(x=>x.date<=today).forEach(x=>get(weekOf(x.date)).run++);
 const wb=weightBonus(state.weights.filter(x=>x.date<=today));
 wb.awards.forEach(x=>get(weekOf(x.date)).weight+=x.xp);
 for(const [w,arr] of Object.entries(state.quests))if(w<=current)get(w).quest=questList(w).filter(q=>arr.includes(q.id)).length;
 state.pauses.filter(w=>w<=current).forEach(w=>get(w).paused=true);
 let xp=0,validated=0,earned='D';for(const w of Object.keys(map).sort()){
  const m=map[w];m.valid=m.muscu>=2&&m.run>=2; if(m.valid)validated++;
  m.raw=100*Math.min(3,m.muscu)+100*Math.min(3,m.run)+100*Number(m.valid)+30*m.quest+m.weight;
  m.penalty=w<current&&w>=state.createdWeek&&!m.paused&&m.muscu===0&&m.run===0?100:0;
  const before=xp;xp=Math.max(0,xp+m.raw-m.penalty);m.xp=xp-before;
  const attainable=RANKS.filter(r=>xp>=r.xp&&validated>=r.weeks).at(-1).name;
  if(RANKS.findIndex(r=>r.name===attainable)>RANKS.findIndex(r=>r.name===earned))earned=attainable;
 }
 const saved=RANKS.findIndex(r=>r.name===state.rank), attained=RANKS.findIndex(r=>r.name===earned);
 const rank=RANKS[Math.max(0,saved,attained)],next=RANKS[RANKS.indexOf(rank)+1]||null;
 return {current: get(current),weeks:map,xp,validated,weightBonus:wb,rank,next};
}
function fmtDuration(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+' h '+String(m).padStart(2,'0')+' min':m+' min '+String(s).padStart(2,'0')+' s';}
function fmtPace(sec,km){if(!km||!sec)return '—';const v=Math.round(sec/km);return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')+' /km';}
function cleanBackup(s,today=isoDate()){
 const fail=(m)=>{throw new Error('Sauvegarde invalide : '+m);};
 if(!s||typeof s!=='object'||s.version!==VERSION)fail('version non prise en charge.');
 if(!validDate(s.createdWeek,today)||weekOf(s.createdWeek)!==s.createdWeek)fail('date de début.');
 if(!RANKS.some(r=>r.name===s.rank))fail('rang inconnu.');
 if(!['workouts','runs','weights','pauses'].every(k=>Array.isArray(s[k]))||!s.quests||typeof s.quests!=='object'||Array.isArray(s.quests))fail('structure incorrecte.');
 const unique=new Set();
 const str=(v,max)=>typeof v==='string'&&v.length<=max;
 const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const item=x=>{if(!x||!str(x.id,200)||!x.id||unique.has(x.id)||!validDate(x.date,today))fail('identifiant ou date incorrecte.');unique.add(x.id);};
 const workouts=s.workouts.map(x=>{item(x);if(!PLANS[x.plan]||!x.exercises||typeof x.exercises!=='object')fail('séance muscu.');
 const exercises={};for(const e of PLANS[x.plan].exercises){const sets=x.exercises[e.id];if(sets===undefined)continue;if(!Array.isArray(sets)||sets.length>12)fail('séries.');
 exercises[e.id]=sets.map(a=>{if(!a||!num(a.reps,1,500)||!Number.isInteger(a.reps)||!num(a.load,0,500))fail('répétitions ou charge.');return {reps:a.reps,load:a.load};});}
 if(!Object.values(exercises).some(a=>a.length))fail('séance vide.');
 return {id:x.id,date:x.date,plan:x.plan,exercises,note:str(x.note,1000)?x.note:''};});
 const runs=s.runs.map(x=>{item(x);if(!num(x.distance,.001,1000)||!num(x.duration,1,604800)||!Number.isInteger(x.duration)||!num(x.rpe,0,10)||!Number.isInteger(x.rpe)||!['manual','fit'].includes(x.source))fail('course.');
 return {id:x.id,date:x.date,distance:x.distance,duration:x.duration,rpe:x.rpe,source:x.source,note:str(x.note,1000)?x.note:'',fitKey:str(x.fitKey,200)?x.fitKey:''};});
 const dates=new Set();const weights=s.weights.map(x=>{item(x);if(!num(x.kg,20,300)||dates.has(x.date))fail('poids ou doublon de date.');dates.add(x.date);return {id:x.id,date:x.date,kg:x.kg};});
 const quests={};for(const [w,a] of Object.entries(s.quests)){if(!validDate(w,today)||weekOf(w)!==w||!Array.isArray(a)||a.some(x=>!questList(w).some(q=>q.id===x)))fail('quêtes.');quests[w]=[...new Set(a)];}
 const pauses=[...new Set(s.pauses)];if(pauses.some(w=>!validDate(w,today)||weekOf(w)!==w))fail('pause.');
 return {version:VERSION,createdWeek:s.createdWeek,workouts,runs,weights,quests,pauses,rank:s.rank};
}
return {DAY,VERSION,RANKS,QUESTS,PLANS,isoDate,dayNumber,fromDay,addDays,weekOf,weekDiff,validDate,id,questList,fresh,weightBonus,calculate,fmtDuration,fmtPace,cleanBackup};
});
