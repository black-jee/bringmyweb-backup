// Review-only orchestration. Live activation remains independently gated.
import {recoverReservedR2} from './fence-integration.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ASSET=/^ast_r2_[A-Za-z0-9_-]{8,58}$/;
export async function recoverAbandonedReservations({enabled,backend,bucket}){
 if(enabled!==true)return {complete:false,processed:0,code:'recovery_not_released'};
 let processed=0;
 try{
  const rows=await backend.listAbandonedReservations();
  if(!Array.isArray(rows)||rows.length>8)return {complete:false,processed,code:'invalid_recovery_batch'};
  const seen=new Set();
  for(const row of rows){
   if(!row||typeof row.project_id!=='string'||typeof row.asset_id!=='string'||!UUID.test(row.project_id)||!ASSET.test(row.asset_id))return {complete:false,processed,code:'invalid_recovery_batch'};
   const key=row.project_id+'/'+row.asset_id;
   if(seen.has(key))return {complete:false,processed,code:'invalid_recovery_batch'};
   seen.add(key);
  }
  // Validate the entire batch before making any provider mutation.
  // A failed row must not prevent other independent rows in this batch.
  let pending=false;
  for(const row of rows){
   const ok=await recoverReservedR2({enabled:true,projectId:row.project_id,assetId:row.asset_id,bucket,backend:{
    claimFence:(p,a)=>backend.claimAbandonedReservation(p,a),
    finalizeFence:(p,a,c)=>backend.finalizeAbandonedReservation(p,a,c),
    reserveWrite:()=>backend.reserveWrite(),
    reserveRead:()=>backend.reserveRead()
   }});
   if(ok!==true){pending=true;continue;}
   processed++;
  }
  if(pending)return {complete:false,processed,code:'recovery_pending'};
  // A full batch may have more work remaining; never claim global completion.
  return {complete:rows.length<8,processed,code:rows.length<8?'batch_recovered':'more_batches_possible'};
 }catch{return {complete:false,processed,code:'recovery_pending'};}
}
