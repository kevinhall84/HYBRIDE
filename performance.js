/* HYBRIDE — private performance views; no extra activity writes. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core'));else root.HybridPerformance=factory(root.HybridCore);})(globalThis,C=>{
'use strict';
function events(s){return [...s.workouts.map(x=>({...x,sport:'strength',kind:'workout'})),...s.runs.map(x=>({...x,sport:'run',kind:'run'})),...s.activities.map(x=>({...x,kind:'activity'}))].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));}
function month(s,key,today=C.isoDate()){const list=events(s).filter(a=>a.date.startsWith(key)&&a.date<=today);return {events:list,days:new Set(list.map(a=>a.date)).size,km:list.filter(a=>a.kind==='run').reduce((n,a)=>n+a.distance,0),strength:list.filter(a=>a.sport==='strength').length,run:list.filter(a=>a.kind==='run').length,other:list.filter(a=>a.kind==='activity'&&a.sport!=='strength').length,minutes:list.reduce((n,a)=>n+(a.kind==='run'?a.duration/60:a.minutes||a.metrics?.duration/60||0),0),sports:[...new Set(list.map(a=>a.sport))]};}
function exercise(s,id,today=C.isoDate()){const days=new Map();for(const x of s.workouts.filter(x=>x.date<=today)){const a=x.exercises[id];if(!a?.length)continue;const p=days.get(x.date)||{date:x.date,load:0,reps:0};p.load=Math.max(p.load,...a.map(v=>v.load));p.reps=Math.max(p.reps,...a.map(v=>v.reps));days.set(x.date,p);}return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));}
function goal(s,g,today=C.isoDate()){
 const until=g.due<today?g.due:today,from=g.created,within=x=>x.date>=from&&x.date<=until;let value=0;
 if(g.type==='distance')value=Math.max(0,...s.runs.filter(within).map(r=>r.distance));
 if(g.type==='run5k')value=Math.min(Infinity,...s.runs.filter(r=>within(r)&&Math.abs(r.distance-5)<=.05).map(r=>r.duration));
 if(g.type==='load'||g.type==='reps')value=Math.max(0,...exercise(s,g.exercise,until).filter(within).map(x=>x[g.type]));
 const done=g.type==='run5k'?value<=g.target:value>=g.target;
 return {value:Number.isFinite(value)?value:null,done,expired:!done&&today>g.due,progress:g.type==='run5k'?(Number.isFinite(value)?Math.min(1,g.target/value):0):Math.min(1,value/g.target)};
}
function cooperative(shares,week){const active=shares.map(s=>s.weeks.find(w=>w.week===week)).filter(w=>w&&!w.paused);return {participants:active.length,active:active.filter(w=>w.strength+w.run+w.other>0).length,validated:active.filter(w=>w.valid).length};}
return {events,month,exercise,goal,cooperative};
});
