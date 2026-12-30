/* HYBRIDE V3.8 – presentation of server-authorized collective aggregates. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core'),require('./wrapped'));else root.HybridCircle=factory(root.HybridCore,root.HybridWrapped);})(globalThis,(C,W)=>{
'use strict';
const emojis=['🔥','💪','👏','❤️'];
const sumKeys=['activities','shared_weeks','sport_xp','quests','bonus_xp','titles','reactions'];
function periods(data,today=C.isoDate()){
 if(!data?.enabled||data.members<2)return {months:[],years:[]};
 const months=(data.months||[]).filter(m=>/^\d{4}-\d{2}$/.test(m.key)&&m.key<today.slice(0,7)).map(m=>m.key).sort().reverse();
 const years=[...new Set(months.map(k=>k.slice(0,4)))].filter(y=>y<today.slice(0,4));
 return {months,years};
}
function report(data,key,today=C.isoDate()){
 const p=periods(data,today);if(![...p.months,...p.years].includes(key))return null;
 const annual=key.length===4,rows=data.months.filter(m=>annual?m.key.startsWith(key):m.key===key);
 const out={key,annual,partial:!data.since||data.since>(annual?key+'-01-01':key+'-01'),members:data.members,sports:{},bestMonth:null};
 for(const k of sumKeys)out[k]=rows.reduce((n,r)=>n+(Number(r[k])||0),0);
 for(const r of rows)for(const [sport,n] of Object.entries(r.sports||{}))if(Object.hasOwn(C.SPORTS,sport)||['strength','run'].includes(sport))out.sports[sport]=(out.sports[sport]||0)+Number(n||0);
 out.disciplines=Object.entries(out.sports).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 out.bestMonth=[...rows].sort((a,b)=>b.activities-a.activities||a.key.localeCompare(b.key))[0]?.key||null;
 return out;
}
function notificationEntries(state,data,today=C.isoDate(),at=new Date().toISOString()){
 const seen=new Set((state.notifications||[]).map(n=>n.id)),out=[];
 const put=(id,title,detail,time=at)=>{if(!seen.has(id)){seen.add(id);out.push({id,title,detail,at:time,kind:'info',read:false});}};
 if(!data?.enabled)return out;
 const p=periods(data,today);
 for(const k of [W.moveMonth(today.slice(0,7),-1),String(Number(today.slice(0,4))-1)])if([...p.months,...p.years].includes(k))put('circle-wrapped:'+k,'Wrapped collectif prêt !','Découvre le parcours du cercle · '+W.label(k));
 for(const r of data.received||[])if(emojis.includes(r.emoji))put('circle-reaction:'+r.sender+':'+r.event,'Une réaction à ton exploit '+r.emoji,'Un membre du cercle t’encourage.',r.created_at);
 return out;
}
return {emojis,periods,report,notificationEntries};
});
