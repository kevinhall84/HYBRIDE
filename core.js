/* HYBRIDE • Pure logic, no network. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HybridCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const DAY=86400000, VERSION=12, RANKS=[{name:'D',title:'Novice',xp:0,weeks:0},{name:'D+',title:'Éveillé',xp:1000,weeks:1},{name:'C',title:'Aspirant',xp:2000,weeks:3},{name:'C+',title:'Déterminé',xp:4000,weeks:6},{name:'B',title:'Athlète régulier',xp:6000,weeks:10},{name:'B+',title:'Athlète aguerri',xp:9000,weeks:15},{name:'A',title:'Athlète confirmé',xp:12000,weeks:20},{name:'A+',title:'Athlète d’élite',xp:16000,weeks:28},{name:'S',title:'Sommet',xp:20000,weeks:36},{name:'SS',title:'Maître HYBRIDE',xp:30000,weeks:52}];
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
{id:'row',name:'Rowing haltères',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Dos neutre, coudes vers les hanches.'},
{id:'bridge',name:'Pont fessier lesté',sets:3,reps:'10–15',defaultReps:12,load:'charge totale',tip:'Charge sur le bassin protégée, pousser par les talons.'},
{id:'lateral',name:'Élévations latérales',sets:2,reps:'12–15',defaultReps:12,load:'par haltère',tip:'Charge légère, amplitude confortable.'},
{id:'calf',name:'Mollets debout',sets:2,reps:'12–20',defaultReps:15,load:'charge totale',tip:'Montée et descente lentes. Appui si besoin.'}]}
};
PLANS.C={title:'Séance complémentaire',description:'Entraîne-toi selon ton programme et ta récupération.',exercises:[]};
const LEGACY_ROW={id:'rowone',name:'Rowing unilatéral',sets:3,reps:'8–12 / côté',defaultReps:10,load:'haltère',tip:'Appui stable, éviter la rotation du tronc.'};
const EXTRA_EXERCISES=[
 {id:'bodySquat',name:'Squat au poids du corps',sets:3,reps:'10–15',defaultReps:12,load:'sans charge',tip:'Descente contrôlée.',equipment:'body'},
 {id:'bodyPush',name:'Pompes classiques ou inclinées',sets:3,reps:'6–12',defaultReps:8,load:'sans charge',tip:'Adapte la hauteur de l’appui.',equipment:'body'},
 {id:'bodyLunge',name:'Fentes arrière',sets:3,reps:'8–12 / jambe',defaultReps:8,load:'sans charge',tip:'Équilibre et contrôle.',equipment:'body'},
 {id:'bodyBridge',name:'Pont fessier',sets:3,reps:'10–15',defaultReps:12,load:'sans charge',tip:'Pousse par les talons.',equipment:'body'},
 {id:'proneW',name:'Élévations W au sol',sets:2,reps:'8–12',defaultReps:10,load:'sans charge',tip:'Resserre les omoplates sans forcer. Ne remplace pas un tirage chargé.',equipment:'body'},
 {id:'birdDog',name:'Bird dog',sets:2,reps:'8–12 / côté',defaultReps:8,load:'sans charge',tip:'Contrôle du bassin.',equipment:'body'},
 {id:'bandRow',name:'Rowing élastique',sets:3,reps:'8–15',defaultReps:10,load:'sans charge',tip:'Vérifie la fixation de l’élastique.',equipment:'band'},
 {id:'pullup',name:'Tractions',sets:3,reps:'4–8',defaultReps:5,load:'lest',tip:'Amplitude contrôlée ; assistance si nécessaire.',equipment:'pullup'},
 {id:'bench',name:'Développé couché',sets:3,reps:'8–12',defaultReps:8,load:'charge totale',tip:'Utilise des sécurités adaptées.',equipment:'gym'},
 {id:'legpress',name:'Presse à cuisses',sets:3,reps:'8–12',defaultReps:10,load:'charge affichée',tip:'Amplitude confortable.',equipment:'gym'},
 {id:'cableRow',name:'Tirage horizontal',sets:3,reps:'8–12',defaultReps:10,load:'charge affichée',tip:'Dos stable.',equipment:'gym'},
 {id:'latPull',name:'Tirage vertical',sets:3,reps:'8–12',defaultReps:10,load:'charge affichée',tip:'Tire devant la poitrine.',equipment:'gym'},
 {id:'legCurl',name:'Leg curl',sets:3,reps:'10–15',defaultReps:12,load:'charge affichée',tip:'Contrôle le retour.',equipment:'gym'},
 {id:'machinePress',name:'Développé épaules machine',sets:2,reps:'8–12',defaultReps:10,load:'charge affichée',tip:'Règle le siège.',equipment:'gym'},
 {id:'hammerCurl',name:'Curl marteau haltères',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Prise neutre, coudes près du corps.',equipment:'dumbbell'},
 {id:'dbCurl',name:'Curl biceps haltères',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Évite de balancer le buste.',equipment:'dumbbell'},
 {id:'overheadTriceps',name:'Extension triceps haltère',sets:2,reps:'10–15',defaultReps:12,load:'charge totale',tip:'Bras stables, amplitude confortable.',equipment:'dumbbell'},
 {id:'dbIncline',name:'Développé incliné haltères',sets:3,reps:'8–12',defaultReps:10,load:'par haltère',tip:'Banc réglé et stable.',equipment:'gym'},
 {id:'rearDelt',name:'Oiseau haltères',sets:2,reps:'12–15',defaultReps:12,load:'par haltère',tip:'Charge légère, mouvement contrôlé.',equipment:'dumbbell'},
 {id:'splitSquat',name:'Squat bulgare',sets:3,reps:'8–12 / jambe',defaultReps:10,load:'sans charge',tip:'Appui arrière stable, adapte l’amplitude.',equipment:'body'},
 {id:'dbSplitSquat',name:'Squat bulgare haltères',sets:3,reps:'8–12 / jambe',defaultReps:10,load:'par haltère',tip:'Appui arrière stable, charge maîtrisée.',equipment:'dumbbell'},
 {id:'stepUp',name:'Step-up',sets:3,reps:'8–12 / jambe',defaultReps:10,load:'par haltère (optionnel)',tip:'Utilise un support stable et adapté.',equipment:'body'},
 {id:'hipThrust',name:'Hip thrust',sets:3,reps:'8–12',defaultReps:10,load:'charge totale',tip:'Appui stable, contrôle du bassin.',equipment:'gym'},
 {id:'barSquat',name:'Squat barre',sets:3,reps:'6–10',defaultReps:8,load:'charge totale',tip:'Utilise des sécurités adaptées.',equipment:'gym'},
 {id:'barDeadlift',name:'Soulevé de terre barre',sets:3,reps:'5–8',defaultReps:6,load:'charge totale',tip:'Technique maîtrisée, charge progressive.',equipment:'gym'},
 {id:'legExtension',name:'Leg extension',sets:3,reps:'10–15',defaultReps:12,load:'charge affichée',tip:'Contrôle le retour.',equipment:'gym'},
 {id:'cableTriceps',name:'Extension triceps poulie',sets:3,reps:'10–15',defaultReps:12,load:'charge affichée',tip:'Coudes fixes, mouvement contrôlé.',equipment:'gym'},
 {id:'cableCurl',name:'Curl biceps poulie',sets:3,reps:'10–15',defaultReps:12,load:'charge affichée',tip:'Buste stable.',equipment:'gym'},
 {id:'facePull',name:'Face pull poulie',sets:2,reps:'12–15',defaultReps:12,load:'charge affichée',tip:'Tire vers le visage sans forcer.',equipment:'gym'},
 {id:'chestPress',name:'Développé pectoraux machine',sets:3,reps:'8–12',defaultReps:10,load:'charge affichée',tip:'Règle le siège, mouvement contrôlé.',equipment:'gym'},
 {id:'crunch',name:'Crunch au sol',sets:2,reps:'10–15',defaultReps:12,load:'sans charge',tip:'Enroule doucement le haut du dos.',equipment:'body'},
 {id:'bandPullApart',name:'Écarté élastique',sets:2,reps:'12–15',defaultReps:12,load:'sans charge',tip:'Garde la tension contrôlée.',equipment:'band'}
];
const CATALOG=Object.fromEntries([...PLANS.A.exercises,...PLANS.B.exercises,LEGACY_ROW,...EXTRA_EXERCISES].map(e=>[e.id,e]));
const EXERCISE_GROUPS=[
 ['Jambes & fessiers',['goblet','bodySquat','lunge','bodyLunge','splitSquat','dbSplitSquat','stepUp','rdl','barDeadlift','bridge','bodyBridge','hipThrust','barSquat','legpress','legCurl','legExtension','calf']],
 ['Dos',['row','rowone','bandRow','pullup','cableRow','latPull','proneW']],
 ['Pectoraux',['push','bodyPush','floorpress','bench','dbIncline','chestPress']],
 ['Épaules',['press','lateral','machinePress','rearDelt','facePull','bandPullApart']],
 ['Bras',['hammerCurl','dbCurl','cableCurl','overheadTriceps','cableTriceps']],
 ['Gainage & abdos',['deadbug','birdDog','crunch']]
];
function planName(plan,profile){return profile?.planNames?.[plan]||PLANS[plan]?.title||'Séance '+plan;}
function activePlans(profile){return ['A','B',...(profile?.plans?.C?.length?['C']:[])];}
const SPORTS={strength:'Musculation (résumé)',padel:'Padel',tennis:'Tennis',ski:'Ski',cycling:'Vélo',swimming:'Natation',hiking:'Randonnée',walking:'Marche',yoga:'Yoga / mobilité',other:'Autre sport'};
const EQUIPMENT={body:'Poids du corps',dumbbell:'Haltères',vest:'Gilet lesté',band:'Élastiques',pullup:'Barre de traction',gym:'Salle / machines'};
const PROGRAMS={
 home:{A:PLANS.A.exercises.map(e=>e.id),B:PLANS.B.exercises.map(e=>e.id)},
 body:{A:['bodySquat','bodyPush','proneW','bodyBridge','deadbug'],B:['bodyLunge','bodyPush','proneW','birdDog','calf']},
 gym:{A:['legpress','bench','cableRow','legCurl','machinePress','deadbug'],B:['legpress','latPull','bench','legCurl','calf','birdDog']}
};
function equipmentFor(e){return e.equipment||(['deadbug','calf'].includes(e.id)?'body':e.id==='push'?'vest':'dumbbell');}
function suggestedProgram(mode,equipment){
 const list=PROGRAMS[mode]||PROGRAMS.body;
 const allowed=new Set(['body',...equipment]);
 const substitutes={goblet:'bodySquat',push:'bodyPush',row:allowed.has('band')?'bandRow':allowed.has('pullup')?'pullup':'proneW',rdl:'bodyBridge',press:'bodyPush',lunge:'bodyLunge',floorpress:'bodyPush',bridge:'bodyBridge',lateral:'proneW'};
 return Object.fromEntries(['A','B'].map(k=>[k,[...new Set(list[k].map(id=>id==='proneW'&&allowed.has('band')?'bandRow':id==='proneW'&&allowed.has('pullup')?'pullup':allowed.has(equipmentFor(CATALOG[id]))?id:substitutes[id]).filter(Boolean))]]));
}
function defaultProfile(legacy=true){return {name:legacy?'Kévin':'Athlète',configured:legacy,goal:'',equipment:legacy?['body','dumbbell','vest']:['body'],sports:[],plans:{...JSON.parse(JSON.stringify(legacy?PROGRAMS.home:PROGRAMS.body)),C:[]},planNames:{A:PLANS.A.title,B:PLANS.B.title,C:PLANS.C.title},weightTarget:legacy?65:null,legacyWeightBonus:legacy,sharing:false,equipped:'',coopUnlocked:false,feedSharing:false,circleSharing:false};}
function planExercises(plan,record={},profile){
 if(!Object.hasOwn(PLANS,plan))return [];
 const keys=Object.keys(record);
 if(keys.length){
  // Keep the historical exercise identities even if a program is changed later.
  const ordered=[...PLANS[plan].exercises.map(e=>e.id),'rowone',...keys];
  return [...new Set(ordered)].filter(k=>Object.hasOwn(record,k)&&Object.hasOwn(CATALOG,k)).map(k=>CATALOG[k]);
 }
 return (profile?.plans?.[plan]||PROGRAMS.home[plan]||[]).map(id=>CATALOG[id]).filter(Boolean);
}
function goalsAt(state,week){
 return [...(state.goals||[])].filter(x=>x.week<=week).sort((a,b)=>a.week.localeCompare(b.week)).at(-1)||{strength:2,run:2,other:0};
}
function completion(w){const t=w.targets||{strength:2,run:2,other:0};const pairs=[[w.muscu,t.strength],[w.run,t.run],[w.other||0,t.other]].filter(a=>a[1]>0);return !pairs.length||w.paused?null:Math.round(100*pairs.reduce((n,[v,target])=>n+Math.min(v/target,1),0)/pairs.length);}
const parisDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
const isoDate=(d=new Date())=>{const p=Object.fromEntries(parisDate.formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const dayNumber=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z')/DAY;return Number.isFinite(n)&&new Date(n*DAY).toISOString().slice(0,10)===s?n:NaN;};
const fromDay=n=>new Date(n*DAY).toISOString().slice(0,10);
const addDays=(s,n)=>fromDay(dayNumber(s)+n);
const weekOf=s=>{const n=dayNumber(s);return fromDay(n-((n+3)%7+7)%7);};
const weekDiff=(a,b)=>(dayNumber(a)-dayNumber(b))/7;
const validDate=(s,today=isoDate())=>Number.isFinite(dayNumber(s))&&s>='2000-01-01'&&s<=today;
const id=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const questList=week=>{const n=weekDiff(week,'2025-01-06');const order=[0,5,3,7,2,6,1,4];const start=((n*3)%8+8)%8;return [0,1,2].map(i=>QUESTS[order[(start+i)%8]]);};
function fresh(today=isoDate(),legacy=true){return {version:VERSION,createdWeek:weekOf(today),workouts:[],runs:[],weights:[],quests:{},pauses:[],rank:'D',weightBaseline:null,weightAwards:[],recovery:[],activities:[],notifications:[],garminSeen:[],personalGoals:[],circleAwards:[],circleTitles:[],profile:defaultProfile(legacy),goals:[]};}
function legacyWeightBonus(weights){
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
// Two disjoint seven-day windows, each with at least three measurements.
function rollingWeights(weights,today=isoDate()){
 const w=[...weights].filter(x=>x.date<=today).sort((a,b)=>a.date.localeCompare(b.date));
 const points=[];let start=0,sum=0;
 for(let end=0;end<w.length;end++){
  sum+=w[end].kg;while(dayNumber(w[end].date)-dayNumber(w[start].date)>6){sum-=w[start].kg;start++;}
  const count=end-start+1;if(count>=3)points.push({date:w[end].date,kg:sum/count,count});
 }
 return points;
}
function weightProgress(state,today=isoDate()){
 const weights=state.weights.filter(x=>x.date<=today).sort((a,b)=>a.date.localeCompare(b.date)),points=rollingWeights(weights,today);
 const baseline=state.weightBaseline|| (weights[0]?{date:weights[0].date,kg:weights[0].kg}:null);
 const awards=new Map((state.weightAwards||[]).filter(a=>a.date<=today).map(a=>[a.step,a]));
 if(baseline&&state.profile?.legacyWeightBonus!==false)for(let step=1;baseline.kg+step*.5<=65+1e-8;step++){
  if(awards.has(step))continue;
  const target=baseline.kg+step*.5;let first=null;
  for(const p of points){if(p.date<baseline.date||p.kg+1e-8<target)continue;if(!first)first=p;else if(dayNumber(p.date)-dayNumber(first.date)>=7){awards.set(step,{step,date:p.date});break;}}
 }
 const earned=[...awards.values()].sort((a,b)=>a.step-b.step);
 const current=weights.filter(x=>dayNumber(today)-dayNumber(x.date)<=6);
 const average=current.length>=3?current.reduce((sum,x)=>sum+x.kg,0)/current.length:null;
 return {baseline:baseline?.kg??null,baselineRecord:baseline,average,count:current.length,points,xp:earned.length*30,earned,awards:earned.map(a=>({...a,target:baseline?+(baseline.kg+.5*a.step).toFixed(2):null,xp:30}))};
}
function preserveAchievements(current,incoming){
 const baseline=current.weightBaseline||incoming.weightBaseline;
 const map=new Map();for(const a of [...(current.weightAwards||[]),...(incoming.weightAwards||[])])if(!map.has(a.step)||map.get(a.step).date>a.date)map.set(a.step,a);
 const rank=calculate(incoming).rank.name;
 return {...incoming,rank,weightBaseline:baseline,weightAwards:[...map.values()].sort((a,b)=>a.step-b.step)};
}
function pauseRange(start,end,today=isoDate(),min='2000-01-01'){
 if(!Number.isFinite(dayNumber(start))||!Number.isFinite(dayNumber(end))||start>end||start<min||end>addDays(today,730)||dayNumber(end)-dayNumber(start)>730)throw Error('Choisis une période valide (maximum deux ans).');
 const weeks=[];for(let w=weekOf(start);w<=weekOf(end);w=addDays(w,7))weeks.push(w);return weeks;
}
function pauseGroups(pauses){
 const groups=[];for(const w of [...new Set(pauses)].sort()){let g=groups.at(-1);if(g&&addDays(g.last,7)===w)g.last=w;else groups.push({first:w,last:w});}return groups;
}
function strengthSuggestion(exercise,history){
 const [min,max]=exercise.reps.match(/\d+/g).map(Number);
 const sessions=history.slice(0,2).map(s=>s.exercises[exercise.id]||[]);
 if(!sessions[0]?.length)return null;
 const latest=sessions[0],load=latest[0].load;
 const full=sets=>sets.length>=exercise.sets&&sets.every(s=>s.load===load&&s.reps>=max);
 if(sessions.length===2&&history[0].date!==history[1].date&&sessions.every(full)){
  if(exercise.load==='sans charge')return {kind:'control',text:'Fourchette maîtrisée deux fois : garde la charge nulle et améliore le contrôle du mouvement.'};
  const proposed=load>0?+(load+Math.min(1,Math.floor(load*.1*2)/2)).toFixed(2):null;
  const target=proposed&&proposed>load?'essaie '+proposed.toLocaleString('fr-FR')+' kg si cet incrément est disponible':'essaie le plus petit incrément disponible, sans forcer';
  return {kind:'increase',text:'Deux séances au haut de la fourchette. Si technique stable et environ 2 répétitions en réserve : '+target+', vise '+min+' répétitions. Sinon conserve la charge.'};
 }
 if(latest.length>=exercise.sets&&latest.every(s=>s.load===load)&&latest.some(s=>s.reps<max))return {kind:'reps',text:'Conserve '+load.toLocaleString('fr-FR')+' kg. Si tu as de la marge, ajoute une répétition sur une série, jusqu’à '+max+'.'};
 return {kind:'hold',text:'Conserve les repères actuels. Confirme deux séances complètes au haut de la fourchette avant d’augmenter.'};
}
function calculate(state,today=isoDate()){
 const current=weekOf(today), map={};
 const get=w=>map[w]||(map[w]={week:w,muscu:0,run:0,other:0,targets:goalsAt(state,w),quest:0,paused:false,valid:false,raw:0,penalty:0,weight:0,collective:0,xp:0});
 const pastDates=[state.createdWeek,...state.workouts.map(x=>weekOf(x.date)),...state.runs.map(x=>weekOf(x.date)),...(state.activities||[]).map(x=>weekOf(x.date)),...state.weights.map(x=>weekOf(x.date)),...Object.keys(state.quests),...state.pauses,...(state.weightAwards||[]).map(x=>weekOf(x.date))].filter(w=>w<=current);
 const first=pastDates.sort()[0]||current;
 for(let w=first;w<=current;w=addDays(w,7))get(w);
 state.workouts.filter(x=>x.date<=today).forEach(x=>get(weekOf(x.date)).muscu++);
 state.runs.filter(x=>x.date<=today).forEach(x=>get(weekOf(x.date)).run++);
 (state.activities||[]).filter(x=>x.date<=today).forEach(x=>{const w=get(weekOf(x.date));if(x.sport==='strength')w.muscu++;else w.other++;});
 for(const a of state.circleAwards||[])if(a.date<=today)get(weekOf(a.date)).collective+=a.xp;
 const wb=weightProgress(state,today);
 wb.awards.forEach(x=>get(weekOf(x.date)).weight+=x.xp);
 for(const [w,arr] of Object.entries(state.quests))if(w<=current)get(w).quest=questList(w).filter(q=>arr.includes(q.id)).length;
 state.pauses.filter(w=>w<=current).forEach(w=>get(w).paused=true);
 let xp=0,validated=0,earned='D';for(const w of Object.keys(map).sort()){
  const m=map[w],t=m.targets;m.valid=(t.strength+t.run+t.other>0)&&m.muscu>=t.strength&&m.run>=t.run&&m.other>=t.other; if(m.valid)validated++;
  m.raw=100*Math.min(3,m.muscu)+100*Math.min(3,m.run)+100*Math.min(3,m.other)+100*Number(m.valid)+30*m.quest+m.weight+m.collective;
  m.penalty=w<current&&w>=state.createdWeek&&!m.paused&&m.muscu===0&&m.run===0&&m.other===0?100:0;
  const before=xp;xp=Math.max(0,xp+m.raw-m.penalty);m.xp=xp-before;
  const attainable=RANKS.filter(r=>xp>=r.xp&&validated>=r.weeks).at(-1).name;
  if(RANKS.findIndex(r=>r.name===attainable)>RANKS.findIndex(r=>r.name===earned))earned=attainable;
 }
 const attained=RANKS.findIndex(r=>r.name===earned);
 const rank=RANKS[Math.max(0,attained)],next=RANKS[RANKS.indexOf(rank)+1]||null;
 return {current: get(current),weeks:map,xp,validated,weightBonus:wb,rank,next};
}
function fmtDuration(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+' h '+String(m).padStart(2,'0')+' min':m+' min '+String(s).padStart(2,'0')+' s';}
function fmtPace(sec,km){if(!km||!sec)return '—';const v=Math.round(sec/km);return Math.floor(v/60)+':'+String(v%60).padStart(2,'0')+' /km';}
function startMinutes(t){return typeof t==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):null;}
function compatibleTime(a,b){const x=startMinutes(a.startTime),y=startMinutes(b.startTime);return x===null||y===null||Math.abs(x-y)<=15;}
function matchingRun(a,b){return a.date===b.date&&Math.abs(a.distance-b.distance)<=Math.max(.15,.03*Math.max(a.distance,b.distance))&&Math.abs(a.duration-b.duration)<=Math.max(90,.08*Math.max(a.duration,b.duration))&&compatibleTime(a,b);}
function garminDetails(x){
 const out={};if(typeof x.garminId==='string'&&/^\d{1,24}$/.test(x.garminId))out.garminId=x.garminId;
 if(startMinutes(x.startTime)!==null)out.startTime=x.startTime;
 if(out.garminId&&x.metrics&&typeof x.metrics==='object'){
 const m={};for(const [k,min,max] of [['avgHr',20,250],['maxHr',20,250],['elevation',0,30000],['cadence',1,300],['distance',0,2000],['duration',1,604800]])if(typeof x.metrics[k]==='number'&&Number.isFinite(x.metrics[k])&&x.metrics[k]>=min&&x.metrics[k]<=max)m[k]=x.metrics[k];
 if(Object.keys(m).length)out.metrics=m;
 }return out;
}
function cleanBackup(s,today=isoDate()){
 const fail=(m)=>{throw new Error('Sauvegarde invalide : '+m);};
 const horizon=addDays(today,1);
 if(!s||typeof s!=='object'||![1,2,3,4,5,6,7,8,9,10,11,VERSION].includes(s.version))fail('version non prise en charge.');
 if(!validDate(s.createdWeek,horizon)||weekOf(s.createdWeek)!==s.createdWeek)fail('date de début.');
 if(!RANKS.some(r=>r.name===s.rank))fail('rang inconnu.');
 if(!['workouts','runs','weights','pauses'].every(k=>Array.isArray(s[k]))||!s.quests||typeof s.quests!=='object'||Array.isArray(s.quests))fail('structure incorrecte.');
 const unique=new Set();
 const str=(v,max)=>typeof v==='string'&&v.length<=max;
 const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const item=x=>{if(!x||!str(x.id,200)||!x.id||unique.has(x.id)||!validDate(x.date,horizon))fail('identifiant ou date incorrecte.');unique.add(x.id);};
 const workouts=s.workouts.map(x=>{item(x);if(!Object.hasOwn(PLANS,x.plan)||!x.exercises||typeof x.exercises!=='object'||Array.isArray(x.exercises))fail('séance muscu.');
 const exercises={};if(Object.keys(x.exercises).some(k=>!Object.hasOwn(CATALOG,k)))fail('exercice inconnu.');for(const e of planExercises(x.plan,x.exercises)){const sets=x.exercises[e.id];if(sets===undefined)continue;if(!Array.isArray(sets)||sets.length>12)fail('séries.');
 exercises[e.id]=sets.map(a=>{if(!a||!num(a.reps,1,500)||!Number.isInteger(a.reps)||!num(a.load,0,500))fail('répétitions ou charge.');return {reps:a.reps,load:a.load};});}
 if(!Object.values(exercises).some(a=>a.length))fail('séance vide.');
 return {id:x.id,date:x.date,plan:x.plan,exercises,note:str(x.note,1000)?x.note:'',...garminDetails(x)};});
 const runs=s.runs.map(x=>{item(x);if(!num(x.distance,.001,1000)||!num(x.duration,1,604800)||!Number.isInteger(x.duration)||!num(x.rpe,0,10)||!Number.isInteger(x.rpe)||!['manual','fit','garmin'].includes(x.source))fail('course.');
 return {id:x.id,date:x.date,distance:x.distance,duration:x.duration,rpe:x.rpe,source:x.source,note:str(x.note,1000)?x.note:'',fitKey:str(x.fitKey,200)?x.fitKey:'',...(typeof x.startTime==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(x.startTime)?{startTime:x.startTime}:{}),...(x.newRoute===true?{newRoute:true}:{}),...garminDetails(x)};});
 const dates=new Set();const weights=s.weights.map(x=>{item(x);if(!num(x.kg,20,300)||dates.has(x.date))fail('poids ou doublon de date.');dates.add(x.date);return {id:x.id,date:x.date,kg:x.kg};});
 const quests={};for(const [w,a] of Object.entries(s.quests)){if(!validDate(w,horizon)||weekOf(w)!==w||!Array.isArray(a)||a.some(x=>!questList(w).some(q=>q.id===x)))fail('quêtes.');quests[w]=[...new Set(a)];}
 const pauses=[...new Set(s.pauses)];if(pauses.some(w=>!validDate(w,addDays(today,730))||weekOf(w)!==w))fail('pause.');
 let weightBaseline=null,weightAwards=[];
 if(s.version===1){
  const legacy=legacyWeightBonus(weights);const first=[...weights].sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(first)weightBaseline={date:first.date,kg:first.kg};
  weightAwards=legacy.awards.map((a,i)=>({step:i+1,date:a.date}));
 }else{
  if(s.weightBaseline!=null){const b=s.weightBaseline;if(!validDate(b.date,horizon)||!num(b.kg,20,300))fail('poids de départ.');weightBaseline={date:b.date,kg:b.kg};}
  if(!Array.isArray(s.weightAwards))fail('bonus poids.');
  const seen=new Set();for(const a of s.weightAwards){if(!a||!Number.isInteger(a.step)||a.step<1||a.step>90||seen.has(a.step)||!validDate(a.date,horizon))fail('palier poids.');seen.add(a.step);weightAwards.push({step:a.step,date:a.date});}
 }
 const recovery=[],recoveryDates=new Set();
 if(s.version>=4&&!Array.isArray(s.recovery))fail('journal de récupération.');
 for(const r of s.recovery||[]){
  if(!r||!validDate(r.date,horizon)||recoveryDates.has(r.date)||![r.fatigue,r.soreness,r.motivation].every(n=>Number.isInteger(n)&&n>=1&&n<=5)||!(r.sleep===null||num(r.sleep,0,24))||typeof r.pain!=='boolean'||!str(r.note,500))fail('bilan récupération.');
  recoveryDates.add(r.date);recovery.push({date:r.date,fatigue:r.fatigue,soreness:r.soreness,motivation:r.motivation,sleep:r.sleep,pain:r.pain,note:r.note});
 }
 recovery.sort((a,b)=>a.date.localeCompare(b.date));
 const activities=[];
 if(s.version>=5&&!Array.isArray(s.activities))fail('activités multisport.');
 for(const a of s.activities||[]){item(a);if(!Object.hasOwn(SPORTS,a.sport)||!Number.isInteger(a.minutes)||!num(a.minutes,1,10080))fail('activité multisport.');activities.push({id:a.id,date:a.date,sport:a.sport,minutes:a.minutes,...garminDetails(a)});}
 let profile=defaultProfile(true),goals=[];
 if(s.version>=5){
  const p=s.profile;if(!p||!str(p.name,40)||!p.name.trim()||!str(p.goal,200)||typeof p.configured!=='boolean'||typeof p.sharing!=='boolean'||typeof p.legacyWeightBonus!=='boolean'||!str(p.equipped,60)||!(p.weightTarget===null||num(p.weightTarget,20,300)))fail('profil.');
  const selection=(a,obj)=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&Object.hasOwn(obj,x));
  if(!selection(p.equipment,EQUIPMENT)||!selection(p.sports,SPORTS)||!p.plans||!['A','B'].every(k=>selection(p.plans[k],CATALOG)&&p.plans[k].length>=1&&p.plans[k].length<=12))fail('programme.');
  const c=p.plans.C??[];if(!selection(c,CATALOG)||c.length>12)fail('programme C.');
  const planNames={};for(const k of ['A','B','C']){const name=p.planNames?.[k]??PLANS[k].title;if(!str(name,45)||!name.trim())fail('nom de séance.');planNames[k]=name.trim();}
  profile={name:p.name.trim(),configured:p.configured,goal:p.goal,equipment:[...new Set(p.equipment)],sports:[...new Set(p.sports)],plans:{A:[...new Set(p.plans.A)],B:[...new Set(p.plans.B)],C:[...new Set(c)]},planNames,weightTarget:p.weightTarget,legacyWeightBonus:p.legacyWeightBonus,sharing:s.version>=6&&p.sharing,equipped:p.equipped,coopUnlocked:p.coopUnlocked===true,feedSharing:s.version>=9&&p.feedSharing===true,circleSharing:s.version>=10&&p.sharing===true&&p.circleSharing===true};
  if(!Array.isArray(s.goals))fail('objectifs hebdomadaires.');
  const seen=new Set();for(const g of s.goals){if(!g||!validDate(g.week,addDays(today,7))||weekOf(g.week)!==g.week||g.week<s.createdWeek||seen.has(g.week)||!['strength','run','other'].every(k=>Number.isInteger(g[k])&&num(g[k],0,7)))fail('objectifs hebdomadaires.');seen.add(g.week);goals.push({week:g.week,strength:g.strength,run:g.run,other:g.other});}
  goals.sort((a,b)=>a.week.localeCompare(b.week));
 }
 const notifications=[];const notifIds=new Set();
 for(const n of Array.isArray(s.notifications)?s.notifications:[]){
  if(!n||!str(n.id,250)||!n.id||notifIds.has(n.id)||!str(n.title,100)||!str(n.detail,350)||!str(n.at,40)||!Number.isFinite(Date.parse(n.at))||!['activity','xp','title','record','week','rank','info'].includes(n.kind))continue;
  notifIds.add(n.id);notifications.push({id:n.id,title:n.title,detail:n.detail,at:n.at,kind:n.kind,read:n.read===true});
 }
 notifications.sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
 const garminSeen=[...new Set([...(Array.isArray(s.garminSeen)?s.garminSeen:[]),...runs.map(r=>r.garminId),...activities.map(a=>a.garminId),...workouts.map(a=>a.garminId)].filter(x=>typeof x==='string'&&/^\d{1,24}$/.test(x)))];
 // Cross-source reconciliation: prefer the detailed/manual record over a Garmin summary.
 const removed=new Set();
 function combine(items,eligible,match){
  const imports=items.filter(eligible),manual=items.filter(x=>!eligible(x)&&!x.garminId);
  for(const a of imports){
   const candidates=manual.filter(b=>!b.garminId&&match(a,b));
   if(candidates.length!==1||imports.filter(x=>match(x,candidates[0])).length!==1)continue;
   const b=candidates[0];b.garminId=a.garminId;if(a.metrics)b.metrics=a.metrics;if(!b.startTime&&a.startTime)b.startTime=a.startTime;
   removed.add(a.id);items.splice(items.indexOf(a),1);
  }
 }
 combine(runs,x=>x.source==='garmin'&&!!x.garminId,matchingRun);
 for(const a of [...activities]){
  if(a.sport!=='strength'||!a.garminId)continue;
  const matches=(w,x)=>w.date===x.date&&startMinutes(w.startTime)!==null&&startMinutes(x.startTime)!==null&&compatibleTime(w,x);
  const w=workouts.filter(w=>matches(w,a)),same=activities.filter(x=>x.sport==='strength'&&x.garminId&&w.length===1&&matches(w[0],x));
  // No invented strength details. If either side is ambiguous, preserve both.
  if(w.length===1&&!w[0].garminId&&same.length===1){Object.assign(w[0],garminDetails(a));removed.add(a.id);activities.splice(activities.indexOf(a),1);}
 }
 combine(activities,x=>!!x.garminId,(a,b)=>a.sport===b.sport&&a.date===b.date&&compatibleTime(a,b)&&Math.abs(a.minutes-b.minutes)<=Math.max(2,.08*Math.max(a.minutes,b.minutes)));
 // Absorbed import notifications must not continue advertising a duplicate XP gain.
 for(let i=notifications.length-1;i>=0;i--){const n=notifications[i];if([...removed].some(id=>n.id==='activity:'+id||n.id==='xp:'+id||n.id==='longest:'+id||n.id.endsWith(':'+id)&&n.id.startsWith('runrecord:')))notifications.splice(i,1);else if(n.kind==='xp'&&n.id.startsWith('xp:')&&n.id.slice(3).split(',').some(id=>removed.has(id)))n.read=true;}
 const personalGoals=[],goalIds=new Set();
 for(const g of Array.isArray(s.personalGoals)?s.personalGoals:[]){
  if(!g||!str(g.id,200)||!g.id||goalIds.has(g.id)||!str(g.label,100)||!g.label.trim()||!validDate(g.due,addDays(today,3653))||!validDate(g.created,horizon)||g.due<g.created||!['distance','run5k','load','reps'].includes(g.type)||!num(g.target,.001, g.type==='run5k'?604800:g.type==='distance'?1000:500)||(['load','reps'].includes(g.type)&&!Object.hasOwn(CATALOG,g.exercise))||(g.type==='reps'&&!Number.isInteger(g.target)))fail('objectif personnel daté.');
  goalIds.add(g.id);personalGoals.push({id:g.id,label:g.label.trim(),due:g.due,created:g.created,type:g.type,target:g.target,exercise:['load','reps'].includes(g.type)?g.exercise:''});
 }
 const circleAwards=[...new Map((Array.isArray(s.circleAwards)?s.circleAwards:[]).filter(a=>a&&/^\d{4}-(0[1-9]|1[0-2])$/.test(a.month)&&validDate(a.date,horizon)&&a.date.slice(0,7)>a.month&&[100,200,300].includes(a.xp)).map(a=>[a.month,{month:a.month,date:a.date,xp:a.xp}])).values()].sort((a,b)=>a.month.localeCompare(b.month));
 const circleTitles=[...new Map((Array.isArray(s.circleTitles)?s.circleTitles:[]).filter(a=>a&&['pact','circle-union','circle-iron','circle-unstoppable','circle-invincible','circle-road','circle-brotherhood'].includes(a.id)&&validDate(a.date,horizon)).map(a=>[a.id,{id:a.id,date:a.date}])).values()].sort((a,b)=>a.id.localeCompare(b.id));
 const journal={circleAwards,circleTitles,version:VERSION,createdWeek:s.createdWeek,workouts,runs,weights,quests,pauses,rank:s.rank,weightBaseline,weightAwards,recovery,activities,profile,goals,notifications,garminSeen,personalGoals};
 const progress=weightProgress(journal,today);journal.weightBaseline=progress.baselineRecord;journal.weightAwards=[...progress.earned,...weightAwards.filter(a=>a.date>today)];
 const score=calculate(journal,today);journal.rank=score.rank.name;
 const hasTomorrow=[...workouts,...runs,...activities,...weights,...circleAwards].some(x=>x.date>today)||Object.keys(quests).some(w=>w>today);
 const ids=new Set([...workouts,...runs,...activities].map(x=>x.id)),rankIndex=RANKS.findIndex(r=>r.name===journal.rank);
 journal.notifications=journal.notifications.filter(n=>{
  if(n.id.startsWith('rank:'))return hasTomorrow|| RANKS.findIndex(r=>r.name===n.id.slice(5))<=rankIndex;
  if(n.id.startsWith('activity:'))return ids.has(n.id.slice(9));
  if(n.id.startsWith('week:'))return hasTomorrow|| !!score.weeks[n.id.slice(5)]?.valid;
  if(n.id.startsWith('xp:')&&!n.id.startsWith('xp:correction:')){const parts=n.id.slice(3).split(',');if(parts.some(k=>{if(/^\d{4}-\d{2}-\d{2}:/.test(k)){const [week,q]=k.split(':');return !(quests[week]||[]).includes(q);}return !ids.has(k);}))n.read=true;}
  return true;
 });
 return journal;
}
return {DAY,VERSION,RANKS,QUESTS,PLANS,CATALOG,EXERCISE_GROUPS,planName,activePlans,SPORTS,EQUIPMENT,PROGRAMS,equipmentFor,suggestedProgram,defaultProfile,goalsAt,completion,planExercises,isoDate,dayNumber,fromDay,addDays,weekOf,weekDiff,validDate,id,questList,fresh,weightBonus:legacyWeightBonus,weightProgress,rollingWeights,preserveAchievements,pauseRange,pauseGroups,strengthSuggestion,calculate,fmtDuration,fmtPace,cleanBackup,matchingRun,garminDetails};
});
