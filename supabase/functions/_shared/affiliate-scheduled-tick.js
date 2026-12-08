import {runAffiliatePaymentBatch,runAffiliateAccrualBatch} from "./affiliate-worker-core.js";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export async function runScheduledAffiliateTick({db,worker,claim,finish}){
 const lease=await claim();
 if(lease===null)return {status:"idle"};
 if(!uuid(lease?.lease))throw Error("invalid_lease");
 try{
  const a=await runAffiliateAccrualBatch({db,after:lease.accrual,limit:1});
  const p=await runAffiliatePaymentBatch({db,worker,after:lease.payment,limit:1});
  if(await finish(lease.lease,a.nextCursor,p.nextCursor,true)!==true)throw Error("lease_lost");
  return {status:"completed",orders:a.processed,payments:p.results.length,cleared:p.results.filter(x=>x.clear).length};
 }catch{
  try{await finish(lease.lease,null,null,false);}catch{}
  return {status:"retry_required"};
 }
}
