// Owner-only connectivity probe. No activity ingestion, token or key returned.
const origin = "https://kevinhall84.github.io";
const headers = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,code:string)=>new Response(JSON.stringify({code}),{status,headers});
Deno.serve(async (req:Request)=>{
 if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return reply(403,"forbidden");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply(405,"method");
 const auth=req.headers.get("authorization")||"";
 if(!auth.startsWith("Bearer "))return reply(401,"not_authenticated");
 try{
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),owner=Deno.env.get("GARMIN_OWNER_ID");
  if(!url||!anon||!owner)return reply(200,"not_configured");
  const authHeaders={Authorization:auth,apikey:anon};
  const verified=await fetch(url+"/auth/v1/user",{headers:authHeaders,signal:AbortSignal.timeout(8000)});
  if(!verified.ok)return reply(401,"not_authenticated");
  const user=await verified.json();
  if(user.id!==owner)return reply(403,"forbidden");
  const member=await fetch(url+"/rest/v1/hybride_members?select=user_id&user_id=eq."+encodeURIComponent(owner),{headers:authHeaders,signal:AbortSignal.timeout(8000)});
  if(!member.ok||!(await member.json()).length)return reply(403,"forbidden");
  const key=Deno.env.get("GARMIN_PERSONAL_KEY");
  if(!key)return reply(200,"not_configured");
  const token=await fetch("https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token",{method:"POST",headers:{Authorization:"ApiKey "+key},redirect:"error",signal:AbortSignal.timeout(12000)});
  // Never log, persist, parse or return the credential response.
  if(token.body)await token.body.cancel();
  if(token.ok)return reply(200,"connected");
  if(token.status===401||token.status===403)return reply(200,"key_rejected");
  if(token.status===429)return reply(200,"rate_limit");
  return reply(200,"garmin_unavailable");
 }catch{return reply(200,"unavailable");}
});
