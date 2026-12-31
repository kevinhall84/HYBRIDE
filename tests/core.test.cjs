const assert=require('node:assert/strict');
const C=require('../core.js'), F=require('../fit.js');
const mon='2026-12-28',sun='2027-01-03',next='2027-01-04';
assert.equal(C.weekOf(sun),mon);
assert.equal(C.weekOf(next),next);
assert.equal(C.weekOf('2027-01-01'),mon);
let state=C.fresh(mon);
function muscu(date,id){return {id,date,plan:'A',exercises:{goblet:[{reps:10,load:8}]},note:''};}
function run(date,id){return {id,date,distance:5,duration:1800,rpe:5,source:'manual',note:'',fitKey:''};}
function addValid(s,w,n){for(let i=0;i<n;i++){s.workouts.push(muscu(w,'m'+w+i));s.runs.push(run(w,'r'+w+i));}}
addValid(state,mon,4);
state.quests[mon]=C.questList(mon).map(q=>q.id);
let score=C.calculate(state,sun);
assert.equal(score.xp,790);assert.equal(score.validated,1);assert.equal(score.current.muscu,4);assert.equal(score.current.run,4);assert.equal(score.current.penalty,0);
score=C.calculate(state,'2027-01-11');assert.equal(score.xp,690);assert.equal(score.weeks[next].penalty,100);
state.pauses.push(next);assert.equal(C.calculate(state,'2027-01-11').xp,790);
assert.equal(C.calculate(state,'2027-01-10').xp,790);
for(let n=0;n<100;n++){let w=C.addDays(mon,n*7);let a=C.questList(w),b=C.questList(C.addDays(w,7));assert.equal(a.length,3);assert.equal(a.filter(q=>b.some(x=>x.id===q.id)).length,0);}
let s=C.fresh(mon);
for(let i=0;i<3;i++){let w=C.addDays(mon,i*7);addValid(s,w,3);s.quests[w]=C.questList(w).map(q=>q.id);}
score=C.calculate(s,'2027-01-17');assert.equal(score.xp,2370);assert.equal(score.rank.name,'C');assert.equal(score.validated,3);
s.rank=score.rank.name;score=C.calculate(s,'2028-01-03');assert.equal(score.rank.name,'C');assert.equal(score.xp,0);
s=C.fresh(mon);addValid(s,mon,1);assert.equal(C.calculate(s,sun).validated,0);assert.equal(C.calculate(s,sun).xp,200);
s.weights=[{id:'p0',date:mon,kg:60},{id:'p1',date:next,kg:60.5},{id:'p2',date:'2027-01-11',kg:60.7}];assert.equal(C.weightBonus(s.weights).xp,30);assert.equal(C.weightBonus(s.weights.slice(0,2)).xp,0);
s.weights.push({id:'p3',date:'2027-01-18',kg:61.1},{id:'p4',date:'2027-01-25',kg:61});assert.equal(C.weightBonus(s.weights).xp,60);
s=C.cleanBackup(s,'2027-01-25');assert.deepEqual(C.cleanBackup(s,'2027-01-25'),s);assert.throws(()=>C.cleanBackup({...s,version:99},'2027-01-25'));
assert.throws(()=>C.cleanBackup({...s,runs:[{...s.runs[0],distance:-1}]},'2027-01-25'));
assert.equal(C.fmtPace(1800,5),'6:00 /km');
assert(!C.validDate('2026-02-31',sun));
function buildFit({big=false,developer=false,compressed=false,sport=1}={}){
 const little=!big,fields=[[253,4,0x86],[2,4,0x86],[5,1,0],[7,4,0x86],[8,4,0x86],[9,4,0x86]];
 const global=Buffer.alloc(2);big?global.writeUInt16BE(18):global.writeUInt16LE(18);
 const def=Buffer.from([0x40+(developer?32:0),0,big?1:0,...global,fields.length,...fields.flat(),...(developer?[1,1,2,0]:[])]);
 const epoch=Date.UTC(1989,11,31);const start=Math.round((new Date('2026-12-28T10:00:00Z').getTime()-epoch)/1000);
 const vals=[start+1800,start,sport,1800000,1799000,500000];const chunks=[def];
 const row=Buffer.alloc(1+fields.reduce((n,f)=>n+f[1],0)+(developer?2:0));row[0]=0;let p=1;
 for(let i=0;i<fields.length;i++){if(fields[i][1]===1){row[p++]=vals[i];}else{big?row.writeUInt32BE(vals[i],p):row.writeUInt32LE(vals[i],p);p+=4;}}
 chunks.push(row);
 if(compressed){const c=Buffer.alloc(row.length-4);c[0]=0x80+((start+1810)%32);row.copy(c,1,5);chunks.push(c);}
 const data=Buffer.concat(chunks),header=Buffer.alloc(14);header[0]=14;header[1]=0x20;header.writeUInt32LE(data.length,4);header.write('.FIT',8);
 header.writeUInt16LE(F.crc(header.subarray(0,12)),12);const fit=Buffer.concat([header,data,Buffer.alloc(2)]);fit.writeUInt16LE(F.crc(fit.subarray(0,-2)),fit.length-2);return fit;
}
for(const options of [{},{big:true},{developer:true},{compressed:true},{big:true,developer:true,compressed:true}]){
 const b=buildFit(options),res=F.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));assert.equal(res[0].distance,5);assert.equal(res[0].duration,1799);assert.equal(res.length,options.compressed?2:1);
}
assert.throws(()=>{const b=buildFit({sport:2});F.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));});
assert.throws(()=>F.parse(new ArrayBuffer(3)));
const corrupt=buildFit({});corrupt[20]^=1;assert.throws(()=>F.parse(corrupt.buffer.slice(corrupt.byteOffset,corrupt.byteOffset+corrupt.byteLength)),/CRC/);
console.log('Tests core + FIT : OK');

const chain=(...parts)=>{const b=Buffer.concat(parts);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
assert.equal(F.parse(chain(buildFit(),buildFit())).length,2);
assert.equal(F.parse(chain(buildFit({sport:2}),buildFit())).length,1);
assert.throws(()=>F.parse(chain(buildFit(),corrupt)),/CRC/);
assert.throws(()=>F.parse(chain(buildFit(),Buffer.from([1]))));
