const assert=require('node:assert/strict'),C=require('../core'),G=require('../garmin-import'),N=require('../notifications');
const first='2027-01-04',today='2027-03-01';
const s=C.fresh(first);
for(let i=0;i<3;i++){const date=C.addDays(first,i*7);for(let n=0;n<3;n++){s.workouts.push({id:'m'+i+n,date,plan:'A',exercises:{goblet:[{reps:10,load:8}]},note:''});s.runs.push({id:'r'+i+n,date,distance:5,duration:1800,rpe:5,source:'manual',note:'',fitKey:''});}}
assert.equal(C.calculate(s,'2028-01-03').rank.name,'C');
s.rank='C';s.runs=s.runs.filter(r=>!r.id.startsWith('r2'));
const fixed=C.cleanBackup(s,today);assert.equal(fixed.rank,'D+');assert.equal(C.calculate(fixed,today).validated,2);
const workout={id:'w',date:first,plan:'A',exercises:{goblet:[{reps:10,load:8}]},note:''};
const activity={id:'garmin-123',garminId:'123',date:first,sport:'strength',minutes:30,startTime:'08:01'};
for(const [time,remaining] of [[undefined,1],['17:00',1],['07:59',0]]){
 const j=C.cleanBackup({...C.fresh(first),workouts:[{...workout,startTime:time}],activities:[activity]},today);assert.equal(j.activities.length,remaining);
}
(async()=>{
 const w=G.scanWindow('2027-01-04T10:00:00Z',null,today);assert.deepEqual(w,{from:'2027-01-03',end:'2027-02-01',next:'2027-01-30'});
 const w2=G.scanWindow('2027-01-04T10:00:00Z',w.next,today);assert.equal(w2.end,'2027-02-28');
 const all=Array.from({length:1234},(_,i)=>({activityId:i+1}));assert.equal((await G.scanPages(async(a,b,start)=>all.slice(start,start+100),w.from,w.end)).length,1234);
 await assert.rejects(G.scanPages(async()=>all.slice(0,100),w.from,w.end),/repeated_page/);
 console.log('V3.8.1 historical ranks, strength matching, Garmin 1234 entries and pagination errors OK');
})().catch(e=>{console.error(e);process.exit(1)});
