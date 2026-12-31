// Service worker: verified user or scheduler credential, no secret/data in responses.
import "./rules-version.js";
import "./core.js";
import "./progression.js";
import "./social.js";
import "./notifications.js";
import "./garmin-import.js";
import "./garmin-retry.js";
const C=(globalThis as any).HybridCore,N=(globalThis as any).HybridNotifications,G=(globalThis as any).HybridGarmin,S=(globalThis as any).HybridSocial,R=(globalThis as any).HybridGarminRetry;
const rules=(globalThis as any).HybridRules;
const origin="https://kevinhall84.github.io",base="https://personal.connectapi.garmin.com";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,data:object)=>new Response(JSON.stringify(data),{status,headers});
const url=Deno.env.get("SUPABASE_URL")!,secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const admin={Authorization:"Bearer "+secret,apikey:secret,"Content-Type":"application/json"};
const table="/rest/v1/hybride_garmin_connections";
const query=(id:string)=>"?user_id=eq."+encodeURIComponent(id);
async function rest(path:string,method="GET",body?:unknown,prefer?:string){
 const res=await fetch(url+path,{method,headers:{...admin,...(prefer?{Prefer:prefer}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("database");const text=await res.text();return text?JSON.parse(text):null;
}
function keyFor(id:string){return id===Deno.env.get("GARMIN_OWNER_ID")?Deno.env.get("GARMIN_PERSONAL_KEY"):Deno.env.get("GARMIN_KEY_"+id.replaceAll("-","").toUpperCase());}
function localDate(){return C.isoDate();}
async function compatible(){
 try{const r=await fetch(origin+"/HYBRIDE/rules-version.json?check="+Date.now(),{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});return r.ok&&(await r.json()).rules===rules;}catch{return false;}
}
async function retrieve(key:string,from:string,end:string){
 const deadline=Date.now()+65000;
 const request=(endpoint:string,init:RequestInit)=>R.request((ms:number)=>fetch(base+endpoint,{...init,signal:AbortSignal.timeout(ms)}),deadline);
 const limited=(r:Response)=>Object.assign(Error("rate_limit"),{retryAt:R.cooldown(r.headers.get("Retry-After"))});
 const token=await request("/personalapitoken-service/personal-api/personal-api-key/token",{method:"POST",headers:{Authorization:"ApiKey "+key},redirect:"error"});
 if(token.status===401||token.status===403)throw Error("key_rejected");if(token.status===429)throw limited(token);if(!token.ok)throw Error("token_http_"+token.status);
 const raw=(await token.text()).trim();let access=raw;
 if(raw.startsWith("{")){const obj=JSON.parse(raw);access=obj.access_token||obj.accessToken||obj.token||"";}else if(raw.startsWith('"'))access=JSON.parse(raw);
 if(typeof access!=="string"||!access||/\s/.test(access))throw Error("token_format");
 return await G.scanPages(async(from:string,end:string,start:number)=>{
  const search=new URLSearchParams({startDate:from,endDate:end,start:String(start),limit:"100"});
  const res=await request("/activitylist-service/activities/search/activities?"+search,{headers:{Authorization:"Bearer "+access,Accept:"*/*"},redirect:"error"});
  if(res.status===429)throw limited(res);if(res.status===204)return [];if(!res.ok)throw Error("activities_http_"+res.status);
  const content=await res.json();const rows=Array.isArray(content)?content:Array.isArray(content?.activities)?content.activities:content===null?[]:null;
  if(!rows)throw Error("activities_format");return rows;
 },from,end);
}
async function syncOne(id:string,connection:any){
 if(!connection?.enabled)return {code:"not_enabled"};
 const key=keyFor(id);if(!key)return {code:"not_configured",since:connection.since};
 const now=new Date().toISOString(),cooldown=new Date(Date.now()-60000).toISOString(),lease=new Date(Date.now()+4*60000).toISOString();
 const claimed=await rest(table+query(id)+"&enabled=eq.true&and=(or(lease_until.is.null,lease_until.lt."+encodeURIComponent(now)+"),or(retry_at.is.null,retry_at.lte."+encodeURIComponent(now)+"),or(last_check.is.null,last_check.lte."+encodeURIComponent(cooldown)+"))","PATCH",{lease_until:lease},"return=representation");
 if(!claimed?.length){const current=(await rest(table+query(id)+"&select=retry_at,last_check,status"))?.[0];return current?.retry_at&&Date.parse(current.retry_at)>Date.now()?{code:"rate_limit",retry_at:current.retry_at}:current?.last_check&&Date.now()-Date.parse(current.last_check)<60000?{code:"cooldown",last_check:current.last_check}:{code:"busy"};}
 let code="ok",imported=0,phase="retrieve",diagnostic="",cursor:string|null=null,retryAt:string|null=null;
 try{
  const c=claimed[0],today=localDate(),win=G.scanWindow(c.since,c.scan_from,today),rows=await retrieve(key,win.from,win.end);
  phase="journal";if(!(await compatible())){code="rules_mismatch";return {code};}for(let tries=0;tries<3;tries++){
   const jr=await rest("/rest/v1/hybride_journal"+query(id)+"&select=journal,revision");
   if(!jr?.length){code="not_enabled";break;}
   phase="validate";const prior=N.reconcile(C.cleanBackup(jr[0].journal,today),today),out=G.ingest(prior,rows,c.since,today);
   if(!out.accepted&&(jr[0].journal.notifications||[]).length===prior.notifications.length&&jr[0].journal.version===C.VERSION&&jr[0].journal.runs.length===prior.runs.length&&jr[0].journal.activities.length===prior.activities.length){phase="summary";await rest("/rest/v1/rpc/hybride_garmin_publish_summary","POST",{owner_id:id,expected_revision:jr[0].revision,payload:S.summary(prior,today)});cursor=win.next;code="ok";break;}
   const next=out.journal;N.collect(prior,next,today);next.rank=C.calculate(next,today).rank.name;
   // Optimistic journal write, same revision guard as the browser.
   phase="save";const saved=await rest("/rest/v1/hybride_journal"+query(id)+"&revision=eq."+jr[0].revision,"PATCH",{journal:next},"return=representation");
   if(saved?.length){imported=next.runs.length+next.activities.length-prior.runs.length-prior.activities.length;phase="summary";await rest("/rest/v1/rpc/hybride_garmin_publish_summary","POST",{owner_id:id,expected_revision:saved[0].revision,payload:S.summary(C.cleanBackup(saved[0].journal,today),today)});cursor=win.next;break;}
   if(tries===2)code="busy";
  }
 }catch(e){const msg=(e as Error).message;retryAt=msg==="rate_limit"?((e as any).retryAt||R.cooldown(null)):null;code=["key_rejected","rate_limit"].includes(msg)?msg:"api_error";diagnostic=phase+":"+(/^(token_http_|activities_http_)\d{3}$/.test(msg)||["token_format","activities_format","activities_repeated_page","activities_window_limit","database","retrieve_deadline","rate_limit"].includes(msg)?msg:(e as Error).name);console.warn("HYBRIDE Garmin diagnostic:",diagnostic);}
 finally{await rest(table+query(id)+"&lease_until=eq."+encodeURIComponent(lease),"PATCH",{lease_until:null,last_check:new Date().toISOString(),status:code,retry_at:retryAt,last_imported:Math.max(0,imported),diagnostic,...(cursor?{scan_from:cursor}:{})});}
 return {code,imported:Math.max(0,imported),since:connection.since,last_check:new Date().toISOString(),diagnostic,retry_at:retryAt};
}
Deno.serve(async(req:Request)=>{
 if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return reply(403,{code:"forbidden"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply(405,{code:"method"});
 try{
  const scheduler=req.headers.get("x-hybride-cron");
  if(scheduler){
   if(scheduler.length>100||!(await rest("/rest/v1/rpc/hybride_garmin_verify_cron","POST",{candidate:scheduler})))return reply(403,{code:"forbidden"});
   if(!(await compatible()))return reply(503,{code:"rules_mismatch"});
   const now=new Date().toISOString(),old=new Date(Date.now()-6*3600000).toISOString();
   const connections=await rest(table+"?enabled=eq.true&and=(or(retry_at.is.null,retry_at.lte."+encodeURIComponent(now)+"),or(status.neq.key_rejected,last_check.is.null,last_check.lte."+encodeURIComponent(old)+"))&select=user_id,since,enabled,status,last_check,retry_at&order=last_check.asc.nullsfirst,user_id.asc&limit=10");
   const outcomes=await Promise.all(connections.map((c:any)=>{if(c.retry_at&&Date.parse(c.retry_at)>Date.now())return {code:"rate_limit"};if(c.status==="key_rejected"&&Date.now()-Date.parse(c.last_check)<6*3600000)return {code:"key_rejected"};return syncOne(c.user_id,c).catch(()=>({code:"api_error"}));}));
   return reply(200,{code:"scheduled",results:outcomes.map((o:any)=>({code:o.code,imported:o.imported||0,diagnostic:o.diagnostic||""}))});
  }
  const auth=req.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))return reply(401,{code:"not_authenticated"});
  const userRes=await fetch(url+"/auth/v1/user",{headers:{Authorization:auth,apikey:anon},signal:AbortSignal.timeout(8000)});
  if(!userRes.ok)return reply(401,{code:"not_authenticated"});const id=(await userRes.json()).id;
  if(!id||!(await rest("/rest/v1/hybride_members"+query(id)+"&select=user_id"))?.length)return reply(403,{code:"forbidden"});
  const {action,rules:clientRules}=await req.json();
  if(action==="compatibility")return reply(200,{code:clientRules===rules&&await compatible()?"compatible":"rules_mismatch",rules});
  if(["sync","enable"].includes(action)&&(clientRules!==rules||!(await compatible())))return reply(200,{code:"rules_mismatch",rules});
  let c=(await rest(table+query(id)))?.[0];
  if(action==="status")return reply(200,{code:c?.enabled?c.status:"not_enabled",since:c?.since,last_check:c?.last_check,retry_at:c?.retry_at,imported:c?.last_imported||0,diagnostic:c?.diagnostic||""});
  if(action==="disable"){if(c)await rest(table+query(id),"PATCH",{enabled:false,status:"disabled"});return reply(200,{code:"disabled"});}
  if(!keyFor(id))return reply(200,{code:"not_configured"});
  if(action==="enable"){
   if(!c){const created=await rest(table,"POST",{user_id:id},"return=representation");c=created[0];}
   else if(!c.enabled){await rest(table+query(id),"PATCH",{enabled:true,since:new Date().toISOString(),scan_from:null,status:"enabled"});}
   return reply(200,{code:"enabled",since:c.enabled?c.since:new Date().toISOString()});
  }
  if(action==="sync")return reply(200,await syncOne(id,c));
  return reply(400,{code:"invalid"});
 }catch{return reply(200,{code:"api_error"});}
});
