const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../supabase/functions/garmin-connect-check/index.ts'),'utf8').replace(/:Request/g,'').replace(/:number/g,'').replace(/:string/g,'');
let handler,calls=[],env={SUPABASE_URL:'https://mock.supabase.invalid',SUPABASE_ANON_KEY:'test-public',GARMIN_OWNER_ID:'owner',GARMIN_PERSONAL_KEY:'test-secret'},identity='owner',member=true,garminStatus=200;
const context={Deno:{env:{get:k=>env[k]},serve:fn=>handler=fn},Response,Request,AbortSignal,encodeURIComponent,JSON,fetch:async(url,opt)=>{
 calls.push({url,opt});
 if(url.endsWith('/auth/v1/user'))return Response.json({id:identity});
 if(url.includes('/rest/v1/'))return Response.json(member?[{user_id:'owner'}]:[]);
 return new Response('mock-token',{status:garminStatus});
}};
vm.runInNewContext(src,context);
const req=(token='jwt',origin='https://kevinhall84.github.io')=>new Request('https://mock.invalid',{method:'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),Origin:origin}});
(async()=>{
 let r=await handler(req(''));assert.equal(r.status,401);assert.equal(calls.length,0);
 r=await handler(req('jwt','https://other.invalid'));assert.equal(r.status,403);assert.equal(calls.length,0);
 identity='peer';r=await handler(req());assert.equal(r.status,403);assert.equal(calls.length,1);
 identity='owner';member=false;calls=[];r=await handler(req());assert.equal(r.status,403);assert.equal(calls.length,2);
 member=true;calls=[];r=await handler(req());const result=await r.text();assert.equal(result,'{"code":"connected"}');assert(!result.includes('test-secret')&&!result.includes('mock-token'));assert.equal(calls.length,3);assert.equal(calls[2].opt.headers.Authorization,'ApiKey test-secret');
 garminStatus=401;r=await handler(req());assert.equal((await r.json()).code,'key_rejected');
 delete env.GARMIN_PERSONAL_KEY;calls=[];r=await handler(req());assert.equal((await r.json()).code,'not_configured');assert.equal(calls.length,2);
 console.log('Garmin : contrôle propriétaire, membre, origine, confidentialité et erreurs simulés OK');
})().catch(e=>{console.error(e);process.exit(1)});
