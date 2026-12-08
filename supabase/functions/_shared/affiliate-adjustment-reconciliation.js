import {requestAffiliateProviderEvidence} from "./affiliate-provider-transport.js";
import {readVerifiedAffiliateRefund} from "./affiliate-refund-evidence.js";
import {readVerifiedAffiliateDispute} from "./affiliate-dispute-evidence.js";
const collection=v=>v?.entity==="collection"&&Array.isArray(v.items)&&Number.isSafeInteger(v.count)&&v.count===v.items.length&&v.count<=100;
const paymentPattern=/^pay_[A-Za-z0-9_-]{1,120}$/;
const refundPattern=/^rfnd_[A-Za-z0-9_-]{1,120}$/;
const disputePattern=/^disp_[A-Za-z0-9_-]{1,120}$/;
// Server-only orchestration. Database adapters must come from a trusted
// backend, not from an HTTP request. This never grants positive clearance.
export async function reconcileAffiliateAdjustments({expected,keyId,keySecret,blockClearance,recordAdjustment,fetchImpl=fetch}={}){
 if(expected?.mode!=="live"||typeof expected.paymentId!=="string"||!paymentPattern.test(expected.paymentId)||!Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<=0||typeof blockClearance!=="function"||typeof recordAdjustment!=="function")return {clear:false,recorded:0,reason:"invalid_context"};
 let recorded=0;
 try{
  if(await blockClearance(expected.paymentId)!==true)return {clear:false,recorded,reason:"clearance_block_failed"};
  const read=path=>requestAffiliateProviderEvidence({path,mode:"live",keyId,keySecret,fetchImpl});
  const results=await Promise.allSettled([read("payments/"+expected.paymentId+"/refunds?count=100"),read("disputes")]);
  const items=i=>results[i].status==="fulfilled"&&results[i].value.ok&&collection(results[i].value.body)?results[i].value.body.items:[];
  const refunds=[...new Set(items(0).filter(r=>r?.entity==="refund"&&r.payment_id===expected.paymentId&&typeof r.id==="string"&&refundPattern.test(r.id)).map(r=>r.id))];
  const disputes=[...new Set(items(1).filter(d=>d?.entity==="dispute"&&d.payment_id===expected.paymentId&&typeof d.id==="string"&&disputePattern.test(d.id)).map(d=>d.id))];
  const args={paymentId:expected.paymentId,expectedAmountMinor:expected.amountMinor,keyId,keySecret,fetchImpl};
  for(const refundId of refunds){const evidence=await readVerifiedAffiliateRefund({...args,refundId});if(evidence){if(!await recordAdjustment(evidence))return {clear:false,recorded,reason:"adjustment_record_failed"};recorded++;}}
  for(const disputeId of disputes){const evidence=await readVerifiedAffiliateDispute({...args,disputeId});if(evidence.adjustment){if(!await recordAdjustment(evidence.adjustment))return {clear:false,recorded,reason:"adjustment_record_failed"};recorded++;}}
  return {clear:false,recorded,reason:"complete_provider_coverage_unverified"};
 }catch{return {clear:false,recorded,reason:"reconciliation_failed"};}
}
