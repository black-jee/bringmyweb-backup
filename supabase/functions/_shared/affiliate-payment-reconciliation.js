import {requestRazorpayApi} from "./razorpay-provider-core.js";
import {assessAffiliatePaymentClearance} from "./affiliate-payment-clearance-core.js";

// Internal candidate adapter only; no DB writes or public endpoint.
// The dispute reader must be independently authenticated and complete.
export async function reconcileAffiliatePayment({expected,keyId,keySecret,readDisputeClearance,fetchImpl=fetch}={}){
 if(expected?.mode!=="live"||typeof expected.paymentId!=="string"||!/^pay_[A-Za-z0-9_-]{1,120}$/.test(expected.paymentId))return {clear:false,reason:"invalid_expected_payment"};
 try{
  const result=await requestRazorpayApi({path:"payments/"+expected.paymentId,mode:"live",keyId,keySecret,fetchImpl});
  if(!result.ok)return {clear:false,reason:"provider_unavailable"};
  const candidate=assessAffiliatePaymentClearance({payment:result.body,expected});
  if(candidate.reason!=="dispute_clearance_missing")return candidate;
  if(typeof readDisputeClearance!=="function")return candidate;
  const disputeClearance=await readDisputeClearance(expected.paymentId);
  return assessAffiliatePaymentClearance({payment:result.body,expected,disputeClearance});
 }catch{return {clear:false,reason:"provider_verification_failed"};}
}
