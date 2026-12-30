const assert=require('node:assert/strict'),C=require('../core'),M=require('../sync-merge'),G=require('../garmin-import'),N=require('../notifications'),S=require('../social'),V=require('../performance');
const day='2026-12-30',since='2026-12-30T06:00:00Z',now=Date.parse('2026-12-30T23:00:00Z'),fresh=()=>C.fresh(day);
const raw=(id=1,time='08:00:00')=>({activityId:id,startTimeGMT:'2026-12-30 07:00:00',startTimeLocal:'2026-12-30 '+time,activityType:{typeKey:'running'},distance:5000,duration:1800,averageHR:145,maxHR:169,elevationGain:74,averageRunningCadenceInStepsPerMinute:172});
const manual=(id='manual',startTime='07:59')=>({id,date:day,distance:5,duration:1800,rpe:3,note:'terrain',source:'manual',fitKey:'',startTime});
for(const t of ['07:59','07:45','08:15','']){
 let s=fresh();s.runs.push(manual('manual',t));const out=G.ingest(s,[raw()],since,day,now).journal;assert.equal(out.runs.length,1);assert.equal(C.calculate(out,day).xp,C.calculate(s,day).xp);assert.equal(out.runs[0].metrics.avgHr,145);assert.equal(out.runs[0].note,'terrain');N.collect(s,out,day);assert(!out.notifications.some(n=>n.kind==='xp'));assert.equal(G.ingest(out,[raw()],since,day,now).accepted,0);
}
let s=fresh();s.runs.push(manual('manual','07:44'));assert.equal(G.ingest(s,[raw()],since,day,now).journal.runs.length,2);
s=fresh();s.runs.push(manual('one'),manual('two','08:03'));assert.equal(G.ingest(s,[raw()],since,day,now).journal.runs.length,3);
s=fresh();s.runs.push(manual());assert.equal(G.ingest(s,[raw(1),raw(2,'08:01:00')],since,day,now).journal.runs.length,3);
const remote=G.ingest(fresh(),[raw()],since,day,now).journal;let local=fresh();local.runs.push(manual());const merged=C.cleanBackup(M.merge(fresh(),local,remote).journal,day);assert.equal(merged.runs.length,1);assert.equal(merged.runs[0].garminId,'1');
const deleted={...merged,runs:[]};assert.equal(G.ingest(deleted,[raw()],since,day,now).accepted,0);
s=fresh();s.workouts.push({id:'w',date:day,startTime:'08:00',plan:'A',exercises:{goblet:[{load:10,reps:12}]},note:''});const strength={...raw(2),activityType:{typeKey:'strength_training'}};
const w=G.ingest(s,[strength],since,day,now).journal;assert.equal(w.workouts[0].garminId,'2');assert.equal(w.activities.length,0);assert.equal(V.exercise(w,'goblet',day)[0].load,10);assert.equal(V.month(w,'2026-12',day).strength,1);
w.personalGoals.push({id:'g',label:'10 kg',created:day,due:'2027-01-30',type:'load',target:10,exercise:'goblet'});const clean=C.cleanBackup(w,day);assert(V.goal(clean,clean.personalGoals[0],day).done);assert(M.merge(w,w,clean).journal.personalGoals.length===1);
clean.profile.sharing=true;assert.deepEqual(S.summary(clean,day).feed,[]);clean.profile.feedSharing=true;const share=S.summary(clean,day);assert.deepEqual(share.feed,[{date:day,sport:'strength',count:1}]);assert(!JSON.stringify(share).includes('goblet'));assert(!JSON.stringify(share).includes('avgHr'));
const changed=JSON.parse(JSON.stringify(local));changed.runs[0].note='modifiée';const enriched=G.ingest(local,[raw()],since,day,now).journal;const combined=M.merge(local,changed,enriched);assert.equal(combined.conflicts.length,0);assert.equal(combined.journal.runs[0].note,'modifiée');assert.equal(combined.journal.runs[0].garminId,'1');
console.log('V3.6 : tolerance, ambiguities, conflict, private metrics/goals and social consent OK');
