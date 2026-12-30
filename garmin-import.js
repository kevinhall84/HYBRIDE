/* HYBRIDE Garmin mapping: summaries only, explicit UTC cutoff. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.HybridGarmin=factory(root.HybridCore);})(globalThis,C=>{
'use strict';
function timestamp(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(s))return NaN;const iso=s.replace(' ','T');return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(iso)?iso:iso+'Z');}
function normalize(a,since,today,now=Date.now()){
 const id=String(a.activityId??''),start=timestamp(a.startTimeGMT),cut=Date.parse(since);
 if(!/^\d{1,24}$/.test(id)||!Number.isFinite(cut)||!Number.isFinite(start)||start<cut||start>now)return null;
 const local=typeof a.startTimeLocal==='string'?a.startTimeLocal:'';
 const date=/^\d{4}-\d{2}-\d{2}[T ]/.test(local)?local.slice(0,10):new Date(start).toISOString().slice(0,10);
 if(!C.validDate(date,today))return null;
 const kind=String(a.activityType?.typeKey||'').toLowerCase(),duration=Math.round(Number(a.duration));
 if(!Number.isFinite(duration)||duration<1||duration>604800)return null;
 const metrics={duration};
 for(const [key,field,scale,min,max] of [['avgHr','averageHR',1,20,250],['maxHr','maxHR',1,20,250],['elevation','elevationGain',1,0,30000],['cadence','averageRunningCadenceInStepsPerMinute',1,1,300],['distance','distance',.001,0,2000]]){const v=a[field];if(typeof v==='number'&&Number.isFinite(v)&&v*scale>=min&&v*scale<=max)metrics[key]=Math.round(v*scale*1000)/1000;}
 const base={id:'garmin-'+id,garminId:id,date,metrics,...(local?{startTime:local.slice(11,16)}:{})};
 if(/running|treadmill|track_run/.test(kind)){
  const distance=Number(a.distance)/1000;if(!Number.isFinite(distance)||distance<.001||distance>1000)return null;
  return {kind:'runs',entry:{...base,distance:+distance.toFixed(3),duration,rpe:0,note:'',source:'garmin',fitKey:'',...(local?{startTime:local.slice(11,16)}:{})}};
 }
 const map=[[/strength_training|strength|weight_training|weightlifting/,'strength'],[/padel/,'padel'],[/tennis/,'tennis'],[/ski|snowboard/,'ski'],[/cycling|biking|bike/,'cycling'],[/swim/,'swimming'],[/hiking|mountaineer/,'hiking'],[/walking/,'walking'],[/yoga|mobility|pilates/,'yoga']];
 const sport=map.find(([r])=>r.test(kind))?.[1]||'other';
 return {kind:'activities',entry:{...base,sport,minutes:Math.max(1,Math.round(duration/60))}};
}
// Scan one bounded date range per invocation, with overlap for delayed uploads.
function scanWindow(since,cursor,today){
 const first=C.addDays(new Date(Date.parse(since)).toISOString().slice(0,10),-1);
 const from=typeof cursor==='string'&&C.validDate(cursor,today)&&cursor>=first?cursor:first;
 const end=C.addDays(from,29)<today?C.addDays(from,29):today;
 const next=end===today?(C.addDays(end,-7)>first?C.addDays(end,-7):first):C.addDays(end,-2);
 return {from,end,next};
}
async function scanPages(fetchPage,from,end){
 const all=[],seen=new Set();
 for(let offset=0;;offset+=100){
  const rows=await fetchPage(from,end,offset);
  if(!Array.isArray(rows))throw Error('activities_format');
  if(!rows.length)break;
  let fresh=0;for(const row of rows){const key=String(row.activityId??'');if(!seen.has(key)){seen.add(key);all.push(row);fresh++;}}
  if(!fresh)throw Error('activities_repeated_page');
  if(rows.length<100)break;
  // Bound requests, but never silently truncate a busy interval.
  if(offset>=4900)throw Error('activities_window_limit');
 }
 return all;
}
function ingest(journal,activities,since,today,now=Date.now()){
 const next=JSON.parse(JSON.stringify(journal)),seen=new Set(next.garminSeen||[]);let accepted=0;
 for(const raw of activities){const item=normalize(raw,since,today,now);if(!item||seen.has(item.entry.garminId))continue;next[item.kind].push(item.entry);seen.add(item.entry.garminId);accepted++;}
 next.garminSeen=[...seen];return {journal:C.cleanBackup(next,today),accepted};
}
return {normalize,ingest,scanWindow,scanPages};
});
