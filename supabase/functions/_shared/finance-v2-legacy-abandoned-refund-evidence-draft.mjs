import {TESTING001_URL,assessTestOrderAttempts} from "./test-reconciliation-transport.mjs";
import {discoverCommercialTestRefunds} from "./commercial-test-refund-discovery.js";
import {reconcileCommercialTestRefund} from "./commercial-test-refund-reconciliation.js";
import {sha256Hex} from "./razorpay-webhook-core.js";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER=/^order_[A-Za-z0-9_-]{1,120}$/;
const PAYMENT=/^pay_[A-Za-z0-9_-]{1,120}$/;
const receipt=/^[A-Za-z0-9_:-]{1,40}$/;
const ok=r=>r?.ok===true&&r.body&&typeof r.body==="object"&&!Array.isArray(r.body);
const review=()=>({status:"review_required",complete:false,holdReleaseAvailable:false});
// Source-only evidence collector. Caller must load exact immutable local scope
// after MFA. No database writes, money movement, or financial hold release.
export async function verifyLegacyAbandonedRefundEvidence({target,config,providerGet,now=()=>Date.now()}){
 if(config?.url!==TESTING001_URL||config.mode!=="test"||config.lane!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return review();
 if(!target||!UUID.test(target.order_id||"")||!UUID.test(target.project_id||"")||!UUID.test(target.account_id||"")||target.currency!=="INR"||![30000,70000,120000].includes(target.amount_minor)||!ORDER.test(target.provider_order_id||"")||!receipt.test(target.receipt||"")||!PAYMENT.test(target.provider_payment_id||""))return review();
 const readSnapshot=async()=>{
  const or=await providerGet("orders/"+target.provider_order_id);
  if(!ok(or))return null;
  const o=or.body;
  if(o.id!==target.provider_order_id||o.receipt!==target.receipt||o.amount!==target.amount_minor||o.currency!=="INR"||o.partial_payment!==false||o.status!=="paid"||o.amount_paid!==o.amount||o.amount_due!==0)return null;
  const ar=await providerGet("orders/"+o.id+"/payments");
  if(!ok(ar)||!Array.isArray(ar.body.items)||ar.body.items.length>=100)return null;
  const selected=ar.body.items.find(p=>p?.id===target.provider_payment_id);
  if(!selected||!["captured","refunded"].includes(selected.status)||selected.captured!==true||selected.amount_refunded!==o.amount||selected.refund_status!=="full")return null;
  if(ar.body.items.some(p=>p?.id!==selected.id&&(p?.status!=="failed"||p.captured!==false||p.amount_refunded!==0||p.refund_status!==null)))return null;
  const a=assessTestOrderAttempts({orderId:o.id,amountPaise:o.amount,currency:o.currency,status:o.status,amountPaid:o.amount_paid,amountDue:o.amount_due,attempts:o.attempts},{...ar.body,items:ar.body.items.map(p=>p.id===selected.id?{...p,status:"captured"}:p)});
  if(a.kind!=="capture"||a.capture?.paymentId!==selected.id)return null;
  return JSON.stringify({id:o.id,receipt:o.receipt,amount:o.amount,attempts:o.attempts,payment:selected.id,created:selected.created_at,failed:ar.body.items.filter(p=>p.id!==selected.id).map(p=>p.id).sort()});
 };
 try{
  const start=now(),first=await readSnapshot();
  if(first===null)return review();
  const inventory=()=>discoverCommercialTestRefunds({payment:target.provider_payment_id,providerGet,maxPages:3,includeReceiptEvidence:true});
  const full=i=>i.complete===true&&i.stableInventory===true&&i.providerOrder===target.provider_order_id&&i.capturedMinor===target.amount_minor&&i.processedMinor===target.amount_minor&&i.reportedRefundedMinor===target.amount_minor&&i.pendingCount===0;
  const initial=await inventory();
  if(!full(initial)||initial.processedIds.length===0||initial.processedIds.length>20)return review();
  const evidence=[];
  for(const refund of initial.processedIds){
   const result=await reconcileCommercialTestRefund({refund,providerGet,now:now(),recordRefund:async facts=>{
    const match=initial.items.find(r=>r.id===facts.p_refund&&r.status==="processed");
    if(!match||match.amountMinor!==facts.p_amount||facts.p_payment!==target.provider_payment_id||facts.p_provider_order!==target.provider_order_id||facts.p_capture_amount!==target.amount_minor)throw Error("legacy_refund_scope");
    evidence.push(facts);
    // This callback stages evidence in memory only; never writes to a ledger.
    return {recorded:true,duplicate:false,order_id:target.order_id};
   }});
   if(result.recorded!==true)return review();
  }
  const end=await inventory(),last=await readSnapshot();
  const fingerprint=i=>JSON.stringify(i.items.map(r=>[r.id,r.amountMinor,r.status,r.receipt]).sort((a,b)=>a[0].localeCompare(b[0])));
  if(!full(end)||fingerprint(initial)!==fingerprint(end)||first!==last||now()-start>60000||evidence.reduce((sum,r)=>sum+r.p_amount,0)!==target.amount_minor)return review();
  evidence.sort((a,b)=>a.p_refund.localeCompare(b.p_refund));
  const observedAt=new Date(start).toISOString();
  const evidenceHash=await sha256Hex(new TextEncoder().encode(JSON.stringify({target:{order:target.order_id,account:target.account_id,project:target.project_id},observedAt,snapshot:first,inventory:fingerprint(initial),evidence})));
  return {status:"full_refund_observed",complete:true,orderId:target.order_id,observedAt,evidenceHash,refundedMinor:target.amount_minor,refunds:evidence,holdReleaseAvailable:false};
 }catch{return review();}
}
