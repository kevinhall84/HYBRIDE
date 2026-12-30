const assert=require('node:assert/strict'),R=require('../garmin-retry');
async function run(statuses,deadline=65000){
 let t=0,calls=0,waits=[];
 const res=await R.request(async()=>{calls++;return new Response(null,{status:statuses.shift()});},deadline,{now:()=>t,sleep:async ms=>{waits.push(ms);t+=ms;},random:()=>0});
 return {status:res.status,calls,waits};
}
(async()=>{
 assert.deepEqual(await run([504,503,200]),{status:200,calls:3,waits:[2000,5000]});
 assert.deepEqual(await run([504,504,504]),{status:504,calls:3,waits:[2000,5000]});
 for(const status of [401,403,429,400,200])assert.deepEqual(await run([status]),{status,calls:1,waits:[]});
 assert.deepEqual(await run([504],2000),{status:504,calls:1,waits:[]});
 let t=0,calls=0;const res=await R.request(async()=>{if(++calls===1)throw new TypeError('network');return new Response(null,{status:200});},65000,{now:()=>t,sleep:async ms=>{t+=ms},random:()=>0});assert.equal(res.status,200);assert.equal(calls,2);
 assert.equal(R.cooldown('7200',0),'1970-01-01T02:00:00.000Z');assert.equal(R.cooldown(null,0),'1970-01-01T01:00:00.000Z');
 assert.equal(R.retryAfterMs('Thu, 01 Jan 1970 02:00:00 GMT',0),7200000);
 console.log('Garmin retries: 504 recovery, bounded attempts, deadline, auth/rate-limit and cooldown OK');
})().catch(e=>{console.error(e);process.exit(1)});
