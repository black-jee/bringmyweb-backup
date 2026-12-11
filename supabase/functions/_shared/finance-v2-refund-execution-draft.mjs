import {readBoundedProviderJSON} from "./test-reconciliation-transport.mjs";
import {discoverCommercialTestRefunds} from "./commercial-test-refund-discovery.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const payment=/^pay_[A-Za-z0-9_-]{1,120}$/;
const order=/^order_[A-Za-z0-9_-]{1,120}$/;
const refund=/^rfnd_[A-Za-z0-9_-]{1,120}$/;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000;
const valid=i=>i&&uuid.test(i.request_id||"")&&uuid.test(i.order_id||"")&&payment.test(i.provider_payment||"")&&order.test(i.provider_order||"")&&i.receipt==="fvr_"+i.request_id.replaceAll("-","").toLowerCase()&&money(i.amount_minor)&&i.amount_minor>=100&&money(i.captured_minor)&&money(i.baseline_refunded_minor)&&i.amount_minor+i.baseline_refunded_minor<=i.captured_minor;
const pending=()=>({status:"review_required",moneyConfirmed:false});
// Draft transport only. Do not expose as an Edge Function or enable until
// the database intent, payout holds, provider account and reconciliation gate pass.
export async function submitFinanceV2RefundDraft({intent:i,config,providerGet,claimSubmission,fetchImpl=fetch}){
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.executionFlag!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||typeof config.keySecret!=="string"||!config.keySecret||!valid(i)||typeof claimSubmission!=="function")return pending();
 try{
  const inventory=await discoverCommercialTestRefunds({payment:i.provider_payment,providerGet});
  // Only a first submission with exact unchanged provider and local balances.
  // Pending or completed attempts must be independently reconciled, not POSTed.
  if(!inventory.complete||inventory.providerOrder!==i.provider_order||inventory.capturedMinor!==i.captured_minor||inventory.processedMinor!==i.baseline_refunded_minor)return pending();
  // Claim only after the read-only inventory matches. This must be a committed
  // database RPC, never a locally constructed permit or a cached response.
  const claim=await claimSubmission(i.request_id);
  if(claim?.claimed!==true||!uuid.test(claim.permit_id||"")||claim.request_id!==i.request_id||!valid(claim.intent)||Object.keys(i).some(k=>i[k]!==claim.intent[k]))return pending();
  const response=await fetchImpl("https://api.razorpay.com/v1/payments/"+i.provider_payment+"/refund",{
   method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000),
   headers:{Authorization:"Basic "+btoa(config.keyId+":"+config.keySecret),"Content-Type":"application/json","X-Refund-Idempotency":i.receipt},
   body:JSON.stringify({amount:i.amount_minor,speed:"normal",receipt:i.receipt})
  });
  if(!response.ok)return pending();
  const r=await readBoundedProviderJSON(response);
  if(r.entity!=="refund"||!refund.test(r.id||"")||r.payment_id!==i.provider_payment||r.amount!==i.amount_minor||r.currency!=="INR"||r.receipt!==i.receipt||!["pending","processed","failed"].includes(r.status))return pending();
  // POST response is never proof of processed money; GET exact refund and
  // independently record existing verified ledger evidence before finalization.
  return {status:"provider_observed",providerRefund:r.id,providerState:r.status,moneyConfirmed:false};
 }catch{return pending();}
}
