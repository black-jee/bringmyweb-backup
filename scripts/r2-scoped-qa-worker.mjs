// Review-only temporary QA gate. Never included in the normal application Worker.
// Narrow first upload/read stage: two fixture objects, one test project, one verified owner.
const HOST='https://bringmyweb-assets-preview.blackjee-learn.workers.dev';
const ORIGIN='https://bringmyweb-backup-2doqiccl8-black-jee.vercel.app';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_qa_[a-z0-9]{16,40}$/;
const TOKEN=/^Bearer ([-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+)$/;
const MAX_WINDOW=30*60*1000;
const CLOSED_FLAGS=['R2_UPLOAD_ENABLED','R2_OWNER_READ_ENABLED','R2_PUBLIC_READ_ENABLED','R2_CLEANUP_ENABLED','R2_UNCERTAIN_FENCE_ENABLED','R2_ACTIVE_RECOVERY_ENABLED','R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED','R2_STORED_ORPHAN_RECOVERY_ENABLED'];
const deny=(status=404)=>Response.json({code:'qa_scope_closed'},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function parseScope(env,now=Date.now()){
 if(env.QA_R2_ENABLED!=='true'||!CLOSED_FLAGS.every(k=>env[k]==='false')||env.R2_ALLOWED_ORIGINS!=='')return null;
 if(typeof env.QA_R2_START_MS!=='string'||!/^\d{13}$/.test(env.QA_R2_START_MS)||typeof env.QA_R2_END_MS!=='string'||!/^\d{13}$/.test(env.QA_R2_END_MS))return null;
 const start=Number(env.QA_R2_START_MS),end=Number(env.QA_R2_END_MS);
 if(!Number.isSafeInteger(now)||now<start||now>=end||end<=start||end-start>MAX_WINDOW)return null;
 if(typeof env.QA_R2_OWNER_ID!=='string'||!UUID.test(env.QA_R2_OWNER_ID)||typeof env.QA_R2_PROJECT_ID!=='string'||!UUID.test(env.QA_R2_PROJECT_ID))return null;
 const assets=[env.QA_R2_ASSET_A,env.QA_R2_ASSET_B];
 if(!assets.every(a=>typeof a==='string'&&ASSET.test(a))||assets[0]===assets[1])return null;
 return Object.freeze({owner:env.QA_R2_OWNER_ID,project:env.QA_R2_PROJECT_ID,assets:Object.freeze(assets),end});
}
export function createScopedQaWorker({application,createBackend,clock=Date.now}){
 return {
  async fetch(request,env){
   const scope=parseScope(env,clock());
   if(!scope)return deny(503);
   const url=new URL(request.url);
   if(url.origin!==HOST||url.search||url.hash||url.username||url.password)return deny();
   if(!scope.assets.some(a=>url.pathname==='/v1/assets/'+scope.project+'/'+a))return deny();
   const origin=request.headers.get('Origin');
   if(origin!==null&&origin!==ORIGIN)return deny(403);
   // Pass through only the reviewed CORS preflight, never an unauthenticated object read/write.
   const method=request.method;
   if(method==='OPTIONS'){
    if(origin!==ORIGIN||!['GET','PUT'].includes(request.headers.get('Access-Control-Request-Method')))return deny(403);
   }else{
    if(!['GET','PUT'].includes(method))return deny();
    const raw=request.headers.get('Authorization')??'';
    if(raw.length>8200||!TOKEN.test(raw))return deny(401);
    try{
     // Verify with Testing001 Auth before delegating. Unverified JWT claims do not select the owner.
     const backend=createBackend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY});
     const verified=await backend.verifyUploadSession(raw.match(TOKEN)[1]);
     if(!verified||verified.ownerId!==scope.owner)return deny(403);
    }catch{return deny(503);}
   }
   // Recheck the time after Auth network latency. The original Worker checks
   // live session/project, quota, receipt, object bytes and authorization again.
   if(clock()>=scope.end)return deny(503);
   // Explicit allowlist: never pass recovery flags or the cleanup token.
   return application.fetch(request,{
    R2_UPLOAD_ENABLED:'true',R2_OWNER_READ_ENABLED:'true',R2_PUBLIC_READ_ENABLED:'false',
    R2_CLEANUP_ENABLED:'false',R2_UNCERTAIN_FENCE_ENABLED:'false',
    R2_ACTIVE_RECOVERY_ENABLED:'false',R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED:'false',
    R2_STORED_ORPHAN_RECOVERY_ENABLED:'false',R2_ALLOWED_ORIGINS:ORIGIN,
    ...(method==='OPTIONS'?{}:{SUPABASE_PUBLIC_KEY:env.SUPABASE_PUBLIC_KEY,SUPABASE_SERVICE_KEY:env.SUPABASE_SERVICE_KEY,ASSETS:env.ASSETS})
   });
  }
  // Deliberately no scheduled handler or internal recovery route.
 };
}
