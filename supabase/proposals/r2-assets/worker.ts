import {ORPHAN_CRON,runScheduledStoredOrphans,recoverStoredOrphans} from './stored-orphan-recovery.mjs';
import {runScheduledActiveRecovery} from './active-account-recovery-scheduled.mjs';
import {recoverAbandonedReservations} from './active-account-recovery.mjs';
import {handleActiveRecovery} from './active-account-recovery-route.mjs';
import {recoverReservedR2} from "./fence-integration.mjs";
import {cleanupAccountR2} from "./account-cleanup.mjs";
import {cleanupSiteImage} from "./cleanup-core.ts";
// Preview only. Each route stays independently disabled by default.
import {createTestingR2Backend} from "./supabase-adapter.ts";
import {createPrivateR2Adapter} from "./worker-adapter.js";
import {storeSiteImage,MAX_R2_IMAGE_BYTES} from "./upload-core.ts";
import {readSiteImage} from "./read-core.ts";
import {routeR2Request} from "./worker-routing.mjs";
type Env={R2_STORED_ORPHAN_RECOVERY_ENABLED?:string;R2_ACTIVE_RECOVERY_SCHEDULE_ENABLED?:string;R2_ACTIVE_RECOVERY_ENABLED?:string;R2_UNCERTAIN_FENCE_ENABLED?:string;R2_CLEANUP_ENABLED?:string;R2_CLEANUP_TOKEN?:string;R2_UPLOAD_ENABLED?:string;R2_OWNER_READ_ENABLED?:string;R2_PUBLIC_READ_ENABLED?:string;R2_ALLOWED_ORIGINS?:string;SUPABASE_PUBLIC_KEY:string;SUPABASE_SERVICE_KEY:string;ASSETS:Parameters<typeof createPrivateR2Adapter>[0]};
const response=(status:number,code:string)=>Response.json({code},{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
async function boundedBody(request:Request):Promise<Uint8Array|null>{
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_R2_IMAGE_BYTES||Number(length)<1))return null;
 if(!request.body)return null;
 const reader=request.body.getReader();
 const bytes=new Uint8Array(MAX_R2_IMAGE_BYTES);
 let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length){await reader.cancel();return null;}bytes.set(value,offset);offset+=value.length;}}
 finally{reader.releaseLock();}
 return offset>0&&(length===null||Number(length)===offset)?bytes.slice(0,offset):null;
}
export default {
 async scheduled(event:{cron:string;scheduledTime:number},env:Env):Promise<void>{
  if(event.cron===ORPHAN_CRON){
   const outcome=await runScheduledStoredOrphans(event,env,()=>recoverStoredOrphans({enabled:true,backend:createTestingR2Backend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY}),bucket:env.ASSETS}));
   if(outcome.retry)console.warn('r2_stored_orphan_recovery',outcome.code,outcome.processed,outcome.skipped);
   return;
  }
  const result=await runScheduledActiveRecovery(event,env,()=>recoverAbandonedReservations({enabled:true,backend:createTestingR2Backend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY}),bucket:env.ASSETS}));
  if(result.retry)console.warn('r2_scheduled_recovery',result.code,result.processed);
 },
 async fetch(request:Request,env:Env):Promise<Response>{
 const backendForRequest=()=>createTestingR2Backend({publicKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY});
 const recovery=await handleActiveRecovery(request,env,backendForRequest);
 if(recovery!==null)return recovery;
 // Internal route only. Dedicated random 256-bit secret, no browser origins.
 const cleanupRoute=new URL(request.url).pathname.match(/^\/internal\/v1\/account-cleanup\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/);
 if(cleanupRoute){
  if(env.R2_CLEANUP_ENABLED!=="true")return response(503,"r2_cleanup_not_released");
  if(request.method!=="POST"||request.headers.has("Origin")||request.body!==null)return response(404,"not_found");
  const secret=env.R2_CLEANUP_TOKEN;
  const supplied=request.headers.get("Authorization")?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  if(!secret||! /^[0-9a-f]{64}$/.test(secret)||!supplied)return response(401,"authentication_required");
  // Constant-work comparison over fixed-length random tokens.
  let difference=0;
  for(let i=0;i<64;i++)difference|=secret.charCodeAt(i)^supplied.charCodeAt(i);
  if(difference!==0)return response(401,"authentication_required");
  try{
   const backend=backendForRequest();
   const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
   const result=await cleanupAccountR2({
    ownerId:cleanupRoute[1],list:backend.listAccountCleanup,
    fence:env.R2_UNCERTAIN_FENCE_ENABLED==="true"?(projectId:string,assetId:string)=>recoverReservedR2({enabled:true,projectId,assetId,backend,bucket:env.ASSETS}):null,
    cleanup:(projectId:string,assetId:string,state:string)=>cleanupSiteImage(projectId,assetId,{
     enabled:true,claim:state==="quarantined"?backend.resume:backend.claim,
     deleteOnce:adapter.deleteOnce,reserveRead:backend.reserveRead,headOnce:adapter.headOnce,finalize:backend.finalize
    })
   });
   return response(result.complete?200:409,result.code);
  }catch{return response(503,"cleanup_pending");}
 }
 return routeR2Request(request,env,{
  async upload(req:Request,projectId:string,assetId:string,token:string){
   const backend=backendForRequest();
   const session=await backend.verifyUploadSession(token);
   if(!session)return response(401,"authentication_required");
   const bytes=await boundedBody(req);
   if(!bytes)return response(400,"invalid_image_size");
   const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
   const result=await storeSiteImage({projectId,assetId,mime:req.headers.get("content-type")??"",bytes},{enabled:true,verifiedOwner:async()=>session.ownerId,reserve:(input)=>backend.reserveSessionUpload(session,input),putOnce:adapter.putOnce,recordReceipt:backend.recordPutReceipt});
   return response(result.status,result.code);
  },
  async read(projectId:string,assetId:string,token:string|null){
   const backend=backendForRequest();
   const adapter=createPrivateR2Adapter(env.ASSETS,{enabled:true});
   return readSiteImage(projectId,assetId,{
    enabled:true,
    authorize:(p,a)=>token===null?backend.authorizePublicRead(p,a):backend.authorizeOwnerRead(token,p,a),
    lookup:backend.lookup,
    reserveRead:async(p)=>await backend.reserveDeliveryBudget(p) && await backend.reserveRead(),
    getOnce:adapter.getOnce
   });
  }
 });
}};
