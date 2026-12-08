import {requestAffiliateProviderEvidence} from "./affiliate-provider-transport.js";
const paymentPattern=/^pay_[A-Za-z0-9_-]{1,120}$/;
const refundPattern=/^rfnd_[A-Za-z0-9_-]{1,120}$/;
// Only an authenticated provider GET can produce this normalized evidence.
// No customer request, webhook body alone, or absence of refunds proves clearance.
export async function readVerifiedAffiliateRefund({paymentId,refundId,expectedAmountMinor,keyId,keySecret,fetchImpl=fetch}={}){
 if(typeof paymentId!=="string"||!paymentPattern.test(paymentId)||typeof refundId!=="string"||!refundPattern.test(refundId)||!Number.isSafeInteger(expectedAmountMinor)||expectedAmountMinor<=0)return null;
 try{
  const result=await requestAffiliateProviderEvidence({path:"payments/"+paymentId+"/refunds/"+refundId,mode:"live",keyId,keySecret,fetchImpl});
  const r=result.body;
  if(!result.ok||r?.entity!=="refund"||r.id!==refundId||r.payment_id!==paymentId||r.currency!=="INR"||r.status!=="processed"||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>expectedAmountMinor||!Number.isSafeInteger(r.created_at)||r.created_at<=0||r.created_at>Math.floor(Date.now()/1000))return null;
  const evidence={paymentId,adjustmentId:refundId,kind:"refund",amountMinor:r.amount,currency:"INR",mode:"live",occurredAt:new Date(r.created_at*1000).toISOString()};
  // Stable normalized evidence: retry does not depend on mutable provider notes.
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(evidence)));
  return {...evidence,eventId:"refund:"+refundId,digest:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("")};
 }catch{return null;}
}
