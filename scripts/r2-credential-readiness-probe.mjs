// Temporary read-only diagnostic; never part of the application Worker.
const API='https://vctyqqzedytovfsayqae.supabase.co';
const HOST='https://bringmyweb-assets-preview.blackjee-learn.workers.dev';
const RPC=API+'/rest/v1/rpc/get_site_r2_asset_metadata';
const EDGE=API+'/functions/v1/r2-credential-readiness-probe';
const hex=/^[a-f0-9]{64}$/;
export const path='/internal/v1/credential-readiness-20261207';
const reply=(status,code)=>Response.json({code},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const valid=(env,now)=>Number.isSafeInteger(Number(env.PROBE_EXPIRES_AT))&&Number(env.PROBE_EXPIRES_AT)>now&&hex.test(env.R2_CLEANUP_TOKEN??'');
export async function proof(token,time,nonce){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('bmw-r2-readonly-probe:'+time+':'+nonce))),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function edgeProbe(req,env,now=Date.now()){
 const deny=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 if(!valid(env,now)||env.SUPABASE_URL!==API||env.R2_CLEANUP_ENDPOINT!==HOST||req.method!=='POST'||req.headers.has('origin')||req.body!==null)return deny();
 const time=req.headers.get('x-bmw-probe-time')??'',nonce=req.headers.get('x-bmw-probe-nonce')??'',actual=req.headers.get('x-bmw-probe-proof')??'';
 if(!/^\d{13}$/.test(time)||Math.abs(Number(time)-now)>60000||!hex.test(nonce)||!hex.test(actual))return deny();
 const expected=await proof(env.R2_CLEANUP_TOKEN,time,nonce);let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^actual.charCodeAt(i);
 return diff?deny():new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}
export async function workerProbe(req,env,request=fetch,now=Date.now()){
 const url=new URL(req.url);
 if(url.origin!==HOST||url.pathname!==path||url.search||req.method!=='GET'||req.headers.has('origin')||req.headers.has('authorization')||!valid(env,now))return reply(404,'not_found');
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.SUPABASE_PUBLIC_KEY??'')||!/^sb_secret_[A-Za-z0-9_-]+$/.test(env.SUPABASE_SERVICE_KEY??''))return reply(503,'binding_format_failed');
 try{
 const body=JSON.stringify({p_project_id:'00000000-0000-4000-8000-000000000001',p_asset_id:'ast_qa_readonly_probe_20261207'});
 const rpc=key=>request(RPC,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body,redirect:'error',signal:AbortSignal.timeout(8000)});
 const publicResult=await rpc(env.SUPABASE_PUBLIC_KEY);
 if(![401,403].includes(publicResult.status)||(await publicResult.json())?.code!=='42501')return reply(503,'public_permission_failed');
 const serviceResult=await rpc(env.SUPABASE_SERVICE_KEY);if(serviceResult.status!==200)return reply(503,'service_permission_failed');
 const rows=await serviceResult.json();if(!Array.isArray(rows)||rows.length!==0)return reply(503,'unexpected_probe_result');
 const time=String(now),nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 const response=await request(EDGE,{method:'POST',headers:{'x-bmw-probe-time':time,'x-bmw-probe-nonce':nonce,'x-bmw-probe-proof':await proof(env.R2_CLEANUP_TOKEN,time,nonce)},redirect:'error',signal:AbortSignal.timeout(8000)});
 return response.status===204?reply(200,'credential_readiness_passed'):reply(503,'edge_handshake_failed');
 }catch{return reply(503,'credential_probe_unavailable');}
}
export default {fetch(req,env){return workerProbe(req,env);}};
