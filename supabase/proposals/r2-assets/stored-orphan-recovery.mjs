// Preview-only stored-orphan recovery. No HTTP route and no default activation.
import {createPrivateR2Adapter} from './worker-adapter.js';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_[A-Za-z0-9_-]{8,58}$/;
const valid=(p,a)=>typeof p==='string'&&typeof a==='string'&&UUID.test(p)&&ASSET.test(a);
export const ORPHAN_CRON='5,20,35,50 * * * *';
const result=(code,processed=0,skipped=0,retry=false)=>({code,processed,skipped,retry});
export function createStoredOrphanAdapter(rpc){
 if(typeof rpc!=='function')throw Error('Trusted RPC required');
 return {
  listStoredOrphans:()=>rpc('list_site_r2_stored_orphans',{}),
  async claimStoredOrphan(p,a){
   if(!valid(p,a))return null;
   const claim=await rpc('claim_site_r2_stored_orphan',{p_project_id:p,p_asset_id:a});
   if(claim===null)return null;
   if(typeof claim!=='string'||!UUID.test(claim))throw Error('Invalid orphan claim response');
   return claim;
  },
  async finalizeStoredOrphan(p,a,c){
   if(!valid(p,a)||typeof c!=='string'||!UUID.test(c))return false;
   return await rpc('finalize_site_r2_stored_orphan',{p_project_id:p,p_asset_id:a,p_claim:c})===true;
  }
 };
}
export async function recoverStoredOrphans({enabled,backend,bucket}){
 if(enabled!==true)return result('orphan_not_released');
 let processed=0,skipped=0,pending=false;
 try{
  const rows=await backend.listStoredOrphans();
  if(!Array.isArray(rows)||rows.length>4)return result('invalid_orphan_batch',0,0,true);
  const seen=new Set();
  for(const row of rows){
   if(!row||!valid(row.project_id,row.asset_id))return result('invalid_orphan_batch',0,0,true);
   const key=row.project_id+'/'+row.asset_id;
   if(seen.has(key))return result('invalid_orphan_batch',0,0,true);
   seen.add(key);
  }
  const adapter=createPrivateR2Adapter(bucket,{enabled:true});
  for(const row of rows){
   try{
    const p=row.project_id,a=row.asset_id,key=p+'/'+a;
    const claim=await backend.claimStoredOrphan(p,a);
    // A protected/fresh/ineligible image is not a deletion authorization.
    if(claim===null){skipped++;continue;}
    if(typeof claim!=='string'||!UUID.test(claim)){pending=true;continue;}
    if(await backend.reserveWrite()!==true){pending=true;continue;}
    await adapter.deleteOnce(key);
    if(await backend.reserveRead()!==true){pending=true;continue;}
    if(await adapter.headOnce(key)!==null){pending=true;continue;}
    if(await backend.finalizeStoredOrphan(p,a,claim)!==true){pending=true;continue;}
    processed++;
   }catch{pending=true;}
  }
  return result(pending?'orphan_recovery_pending':rows.length===4?'more_orphan_batches_possible':'orphan_batch_checked',processed,skipped,pending||rows.length===4);
 }catch{return result('orphan_recovery_pending',processed,skipped,true);}
}
export async function runScheduledStoredOrphans(event,env,recover,now=Date.now()){
 if(env?.R2_STORED_ORPHAN_RECOVERY_ENABLED!=='true'||env.R2_CLEANUP_ENABLED!=='true')return result('orphan_schedule_not_released');
 const t=event?.scheduledTime;
 if(event?.cron!==ORPHAN_CRON||!Number.isSafeInteger(t)||!Number.isSafeInteger(now)||t<0||t%900000!==300000||t>now||now-t>300000)return result('invalid_orphan_schedule');
 try{
  const r=await recover();
  if(!r||!['orphan_batch_checked','more_orphan_batches_possible','orphan_recovery_pending','invalid_orphan_batch'].includes(r.code)
   ||!Number.isInteger(r.processed)||!Number.isInteger(r.skipped)||r.processed<0||r.skipped<0||r.processed+r.skipped>4||typeof r.retry!=='boolean')return result('orphan_recovery_pending',0,0,true);
  return r;
 }catch{return result('orphan_recovery_pending',0,0,true);}
}
