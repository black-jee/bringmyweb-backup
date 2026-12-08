import {requestAffiliateProviderEvidence} from "./affiliate-provider-transport.js";
// Razorpay GET /v1/disputes/:id; status and amount_deducted are distinct
// from the amount originally disputed. Only a confirmed loss is a chargeback.
export async function readVerifiedAffiliateDispute({paymentId,disputeId,expectedAmountMinor,keyId,keySecret,fetchImpl=fetch}={}){
 const unknown={blocking:true,adjustment:null};
 if(typeof paymentId!=="string"||!/^pay_[A-Za-z0-9_-]{1,120}$/.test(paymentId)||typeof disputeId!=="string"||!/^disp_[A-Za-z0-9_-]{1,120}$/.test(disputeId)||!Number.isSafeInteger(expectedAmountMinor)||expectedAmountMinor<=0)return unknown;
 try{
 const result=await requestAffiliateProviderEvidence({path:"disputes/"+disputeId,mode:"live",keyId,keySecret,fetchImpl});
 const d=result.body;
 if(!result.ok||d?.entity!=="dispute"||d.id!==disputeId||d.payment_id!==paymentId||d.currency!=="INR"||!Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>expectedAmountMinor||!Number.isSafeInteger(d.amount_deducted)||d.amount_deducted<0||d.amount_deducted>d.amount||!Number.isSafeInteger(d.created_at)||d.created_at<=0||d.created_at>Math.floor(Date.now()/1000))return unknown;
 // Even a won or closed dispute is not proof that the payment has no other
 // disputes. Keep clearance blocked until a separate full reconciliation.
 if(d.status!=="lost"||d.amount_deducted<=0)return unknown;
 const evidence={paymentId,adjustmentId:disputeId,kind:"chargeback",amountMinor:d.amount_deducted,currency:"INR",mode:"live",occurredAt:new Date(d.created_at*1000).toISOString()};
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(evidence)));
 return {blocking:true,adjustment:{...evidence,eventId:"dispute:"+disputeId,digest:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("")}};
 }catch{return unknown;}
}
