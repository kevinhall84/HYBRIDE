const assert=require('node:assert/strict'),C=require('../core'),D=require('../dashboard'),R=require('../rpg'),N=require('../notifications'),M=require('../sync-merge'),P=require('../progression');
const today='2026-12-30',at=today+'T12:00:00Z',base=C.fresh(today);
const act={id:'activity:act1',kind:'activity',at,title:'Activité enregistrée',detail:'Course 5 km'};
const xp={id:'xp:act1,2026-12-28:mobility',kind:'xp',at,title:'+130 XP'};
for(const arr of [[act,xp],[xp,act]]){const g=D.notificationGroups(arr);assert.equal(g.length,2);assert.equal(g.find(x=>x.kind==='xp').title,xp.title);}
assert.equal(D.notificationGroups([act,{...xp,id:'xp:act1'}]).length,1);
assert.equal(new Set(Array.from({length:12},(_,i)=>R.chapter('2026-'+String(i+1).padStart(2,'0')).name)).size,12);
assert.equal(R.chapter('2026-13'),null);
const journal=C.fresh(today);journal.createdWeek='2026-11-30';
for(let i=0;i<6;i++) {let date=C.addDays(today,-i); if(i%2)journal.workouts.push({id:'m'+i,date,plan:'A',exercises:{row:[{load:10,reps:12}]},note:''});else journal.runs.push({id:'r'+i,date,distance:5,duration:1800,source:'manual',note:'',rpe:0,fitKey:''});}
assert.equal(R.characterClass(journal,today).id,'hybrid');
journal.runs.push({...journal.runs[0],id:'old',date:'2026-09-10'},{...journal.runs[0],id:'future',date:'2026-12-31'});
assert.equal(R.characterClass(journal,today).total,6);
assert.equal(R.characterClass(C.fresh(today),today).id,'explorer');
const sheet=R.ownSheet(journal,today);assert.equal(sheet.own,true);assert.equal(sheet.character.id,'hybrid');assert.equal(sheet.xp,C.calculate(journal,today).xp);
const week=C.weekOf(today);const campaign=R.campaign([{week,valid:false,paused:false},{week:C.addDays(week,-7),valid:false,paused:true},{week:C.addDays(week,-14),valid:true,paused:false}],today);
assert.equal(campaign.length,9);assert.deepEqual(campaign.slice(-3).map(w=>w.status),['complete','camp','current']);
const next=structuredClone(base);next.circleAwards=[{month:'2026-11',date:today,xp:100}];N.collect(base,next,today,at);
assert.equal(R.chronicles(next,today).length,1);assert.equal(R.rareEvents(base,next,today).filter(n=>n.id==='circle-award:2026-11').length,1);
assert.equal(R.rareEvents(next,next,today).length,0);
const done=structuredClone(next);done.notifications.forEach(n=>n.read=true);assert.equal(R.rareEvents(base,done,today).length,0);
assert.equal(M.merge(next,done,next).journal.notifications.find(n=>n.id==='circle-award:2026-11').read,true);
const phase=C.fresh(today);phase.createdWeek='2026-12-07';
for(let i=0;i<3;i++){const w=C.addDays(phase.createdWeek,i*7);for(let j=0;j<2;j++){phase.workouts.push({id:'w'+i+j,date:C.addDays(w,j),plan:'A',exercises:{row:[{load:10,reps:10}]},note:''});phase.runs.push({id:'p'+i+j,date:C.addDays(w,j+2),distance:5,duration:1800,source:'manual',note:'',fitKey:'',rpe:0});}phase.quests[w]=C.questList(w).map(q=>q.id);phase.recovery.push({date:w,fatigue:2,soreness:1,motivation:4,sleep:null,pain:false,note:''});}
assert.equal(P.mainQuest(phase,today).phases[0].done,true);
N.collect(base,phase,today,at);assert(phase.notifications.some(n=>n.id==='phase:1'));assert(R.rareEvents(base,phase,today).some(n=>n.id==='phase:1'));
assert.equal(C.cleanBackup(phase,today).notifications.filter(n=>n.id==='phase:1').length,1);
N.collect(base,phase,today,at);assert.equal(phase.notifications.filter(n=>n.id==='phase:1').length,1);
console.log('V4.1 : fiches, classes, chapitres, événements rares et notifications OK');
