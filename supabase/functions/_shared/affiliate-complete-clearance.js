import {requestRazorpayApi} from "./razorpay-provider-core.js";
import {requestAffiliateProviderEvidence} from "./affiliate-provider-transport.js";
import {assessAffiliatePaymentClearance} from "./affiliate-payment-clearance-core.js";
const pay=/^pay_[A-Za-z0-9_-]{1,120}$/,order=/^order_[A-Za-z0-9_-]{1,120}$/;
async function scan(read,path,kind,paymentId){
 const ids=new Set(),matches=[];
 for(let skip=0;skip<500;skip+=100){
  const result=await read(path+"?count=100&skip="+skip),c=result.body;
  if(!result.ok||c?.entity!=="collection"||!Array.isArray(c.items)||c.count!==c.items.length||c.items.length>100)throw Error("invalid_collection");
  for(const item of c.items){
   const pattern=kind==="refund"?/^rfnd_[A-Za-z0-9_-]{1,120}$/:/^disp_[A-Za-z0-9_-]{1,120}$/;
   if(item?.entity!==kind||typeof item.id!=="string"||!pattern.test(item.id)||typeof item.payment_id!=="string"||!pay.test(item.payment_id)||ids.has(item.id)||(kind==="refund"&&item.payment_id!==paymentId))throw Error("inconsistent_collection");
   ids.add(item.id);if(item.payment_id===paymentId)matches.push(item.id);
  }
  if(c.items.length<100)return {ids:[...ids],matches};
 }
 throw Error("scan_budget_exhausted");
}
// Candidate only: the caller must establish that the merchant's actual Live
// account exposes complete dispute history before it can persist clearance.
// Two stable scans reduce pagination races; they do not replace provider
// webhook ingestion or live-account coverage acceptance.
export async function readCompleteAffiliateClearance({expected,keyId,keySecret,fetchImpl=fetch}={}){
 const blocked={clear:false,reason:"provider_coverage_unverified"};
 if(expected?.mode!=="live"||typeof expected.paymentId!=="string"||!pay.test(expected.paymentId)||typeof expected.orderId!=="string"||!order.test(expected.orderId)||!Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<=0)return blocked;
 const startedAt=Date.now();
 try{
 const payment=()=>requestRazorpayApi({path:"payments/"+expected.paymentId,mode:"live",keyId,keySecret,fetchImpl});
 const read=path=>requestAffiliateProviderEvidence({path,mode:"live",keyId,keySecret,fetchImpl});
 const before=await payment();
 const assess=p=>assessAffiliatePaymentClearance({payment:p,expected,disputeClearance:{paymentId:expected.paymentId,mode:"live",complete:true,hasDispute:false}});
 if(!before.ok||!assess(before.body).clear)return blocked;
 const results=[];
 for(let i=0;i<2;i++){
  const [refunds,disputes]=await Promise.all([scan(read,"payments/"+expected.paymentId+"/refunds","refund",expected.paymentId),scan(read,"disputes","dispute",expected.paymentId)]);
  if(refunds.matches.length||disputes.matches.length)return {clear:false,reason:"refund_or_dispute"};
  results.push(JSON.stringify({refunds:refunds.ids,disputes:disputes.ids}));
 }
 if(results[0]!==results[1])return blocked;
 const after=await payment();
 if(!after.ok||!assess(after.body).clear||Date.now()-startedAt>60000)return blocked;
 const evidence={paymentId:expected.paymentId,orderId:expected.orderId,amountMinor:expected.amountMinor,mode:"live",checkedAt:new Date(startedAt).toISOString(),scan:results[0]};
 const digest=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(evidence))))].map(n=>n.toString(16).padStart(2,"0")).join("");
 return {clear:true,reason:"candidate_complete_scan",paymentId:evidence.paymentId,orderId:evidence.orderId,amountMinor:evidence.amountMinor,checkedAt:evidence.checkedAt,digest};
 }catch{return blocked;}
}
