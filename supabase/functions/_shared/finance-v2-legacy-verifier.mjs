// Historical payment re-verification, not a checkout or entitlement API.
// Input must come from the internal SQL anchor, never the browser.
// A fixed_upgrade result verifies only the upgrade charge; the source
// purchase/credit chain and all dispute evidence still require reconciliation.
import {razorpayPaymentEvidenceHash} from "./razorpay-webhook-core.js";
const orderId=/^order_[A-Za-z0-9_-]{1,120}$/;
const paymentId=/^pay_[A-Za-z0-9_-]{1,120}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const matches=(re,v)=>typeof v==="string"&&re.test(v);
const body=r=>r?.ok===true&&r.body&&typeof r.body==="object"&&!Array.isArray(r.body)?r.body:null;
export async function verifyLegacyFixedPayment({anchor,actor,project,config,request}={}){
 const blocked=()=>({status:"review_required"});
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||!matches(/^rzp_test_[A-Za-z0-9]+$/,config.keyId)||!matches(uuid,actor)||!matches(uuid,project)||!anchor||anchor.account_id!==actor||anchor.project_id!==project||!matches(uuid,anchor.source_order_id)||!matches(uuid,anchor.first_purchase_order_id)||anchor.pricing_version!=="dimw-test-one-time-v1"||!["fixed_purchase","fixed_upgrade"].includes(anchor.source_kind)||anchor.currency!=="INR"||!positive(anchor.provider_amount_minor)||!positive(anchor.amount_minor)||!matches(orderId,anchor.provider_order_id)||!matches(paymentId,anchor.provider_payment_id)||typeof anchor.provider_receipt!=="string"||anchor.provider_receipt.length<1||anchor.provider_receipt.length>40||!["tpl_biostudio_v1","tpl_skillbridge_education_v1"].includes(anchor.package_id)||typeof request!=="function")return blocked();
 if(anchor.source_kind==="fixed_purchase"?anchor.provider_amount_minor!==anchor.amount_minor:anchor.provider_amount_minor>anchor.amount_minor)return blocked();
 const paid=Date.parse(anchor.source_paid_at),start=Date.parse(anchor.starts_at),end=Date.parse(anchor.expires_at);
 if(!Number.isFinite(paid)||!Number.isFinite(start)||!Number.isFinite(end)||paid>start||start>=end)return blocked();
 try{
  const order=body(await request("orders/"+anchor.provider_order_id,"GET"));
  if(!order||order.id!==anchor.provider_order_id||order.receipt!==anchor.provider_receipt||order.currency!=="INR"||order.amount!==anchor.provider_amount_minor||order.amount_paid!==anchor.provider_amount_minor||order.amount_due!==0||order.status!=="paid")return blocked();
  const payment=body(await request("payments/"+anchor.provider_payment_id,"GET"));
  if(!payment||payment.id!==anchor.provider_payment_id||payment.order_id!==order.id||payment.currency!=="INR"||payment.amount!==anchor.provider_amount_minor||payment.status!=="captured"||payment.captured!==true||payment.amount_refunded!==0||payment.refund_status!=null||!positive(payment.created_at)||payment.created_at>Math.floor(paid/1000))return blocked();
  const attempts=body(await request("orders/"+order.id+"/payments","GET"));
  if(!attempts||!Array.isArray(attempts.items)||attempts.count!==attempts.items.length||!positive(order.attempts)||order.attempts!==attempts.items.length)return blocked();
  const seen=new Set();
  for(const item of attempts.items){
   if(!item||!matches(paymentId,item.id)||seen.has(item.id)||item.order_id!==order.id)return blocked();
   seen.add(item.id);
   if(item.id===payment.id){
    if(item.status!=="captured"||item.captured!==true||item.amount!==payment.amount||item.currency!==payment.currency||item.created_at!==payment.created_at||item.amount_refunded!==0||item.refund_status!=null)return blocked();
   }else if(item.status!=="failed"||item.captured!==false)return blocked();
  }
  if(!seen.has(payment.id))return blocked();
  return {status:"capture_matched",sourceKind:anchor.source_kind,sourceOrderId:anchor.source_order_id,providerOrderId:order.id,providerPaymentId:payment.id,capturedMinor:payment.amount,currency:payment.currency,evidenceHash:await razorpayPaymentEvidenceHash(payment)};
 }catch{return blocked();}
}
