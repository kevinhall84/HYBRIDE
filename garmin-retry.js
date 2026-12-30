/* Bounded Garmin HTTP retries. Never retry auth or rate-limit responses. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HybridGarminRetry=factory();})(globalThis,()=>{
'use strict';
const RETRYABLE=new Set([500,502,503,504]);
const delays=[2000,5000];
function retryAfterMs(value,now=Date.now()){
 if(!value)return 0;
 const raw=String(value).trim();const ms=/^\d+$/.test(raw)?Number(raw)*1000:Date.parse(raw)-now;
 return Number.isFinite(ms)&&ms>0?ms:0;
}
function cooldown(value,now=Date.now()){
 // A minimum 60-minute pause if Garmin rejects the polling frequency.
 return new Date(Math.min(8640000000000000,now+Math.max(3600000,retryAfterMs(value,now)))).toISOString();
}
async function request(fetcher,deadline,{now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),random=Math.random}={}){
 for(let attempt=0;attempt<3;attempt++){
  const remaining=deadline-now();if(remaining<=0)throw Error('retrieve_deadline');
  let response,error;
  try{response=await fetcher(Math.min(10000,remaining));}catch(e){error=e;}
  if(response&&!RETRYABLE.has(response.status))return response;
  if(error&&!['TypeError','TimeoutError','AbortError'].includes(error.name))throw error;
  if(attempt===2){if(response)return response;throw error;}
  const wait=Math.max(delays[attempt]+Math.floor(random()*500),response?retryAfterMs(response.headers?.get('Retry-After'),now()):0);
  // Never wait beyond the retrieval budget; no partial pagination is committed.
  if(now()+wait+1000>=deadline){if(response)return response;throw error;}
  if(response?.body)try{await response.body.cancel();}catch{}
  await sleep(wait);
 }
}
return {request,cooldown,retryAfterMs};
});
