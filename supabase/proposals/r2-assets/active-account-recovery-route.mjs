// Review-only internal route. Do not register in the released Worker until
// candidate inventory, credential provisioning and hosted acceptance pass.
import {recoverAbandonedReservations} from './active-account-recovery.mjs';
const reply=(status,code,processed=0)=>Response.json({code,processed},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function handleActiveRecovery(request,env,backendFactory){
 if(new URL(request.url).pathname!=='/internal/v1/abandoned-upload-recovery')return null;
 if(env.R2_ACTIVE_RECOVERY_ENABLED!=='true'||env.R2_UNCERTAIN_FENCE_ENABLED!=='true')return reply(503,'recovery_not_released');
 if(request.method!=='POST'||request.headers.has('Origin')||request.body!==null)return reply(404,'not_found');
 const secret=env.R2_CLEANUP_TOKEN;
 const supplied=request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
 if(typeof secret!=='string'||! /^[0-9a-f]{64}$/.test(secret)||!supplied)return reply(401,'authentication_required');
 let difference=0;
 for(let i=0;i<64;i++)difference|=secret.charCodeAt(i)^supplied.charCodeAt(i);
 if(difference!==0)return reply(401,'authentication_required');
 try{
  const result=await recoverAbandonedReservations({enabled:true,backend:backendFactory(),bucket:env.ASSETS});
  return reply(result.complete?200:409,result.code,result.processed);
 }catch{return reply(503,'recovery_pending');}
}
