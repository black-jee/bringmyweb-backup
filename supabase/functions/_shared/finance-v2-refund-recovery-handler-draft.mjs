import {discoverCommercialTestRefunds} from "./commercial-test-refund-discovery.js";
import {reconcileCommercialTestRefund} from "./commercial-test-refund-reconciliation.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000;
const reply=(status,body)=>({status,body});
export async function runFinanceV2RefundRecovery({body,config,userClient,admin,providerGet}){
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||config.recoveryFlag!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return reply(503,{error:"refund_recovery_closed"});
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,requestId"||body.action!=="recover-refund"||!uuid.test(body.requestId||""))return reply(400,{error:"refund_recovery_invalid"});
 const pending=()=>reply(202,{requestId:body.requestId,status:"review_required",moneyConfirmed:false});
 try{
  const target=await userClient.rpc("finance_v2_refund_recovery_target",{p_request:body.requestId});
  if(target.error)return reply(403,{error:"refund_recovery_not_authorized"});
  const i=target.data;
  if(i?.request_id!==body.requestId||!uuid.test(i.order_id||"")||!/^pay_[A-Za-z0-9_-]{1,120}$/.test(i.provider_payment||"")||!/^order_[A-Za-z0-9_-]{1,120}$/.test(i.provider_order||"")||i.receipt!=="fvr_"+i.request_id.replaceAll("-","").toLowerCase()||!money(i.amount_minor)||i.amount_minor<100||!money(i.captured_minor)||!money(i.baseline_refunded_minor)||i.baseline_refunded_minor+i.amount_minor>i.captured_minor)return pending();
  const inventory=await discoverCommercialTestRefunds({payment:i.provider_payment,providerGet,includeReceiptEvidence:true});
  if(!inventory.complete||inventory.providerOrder!==i.provider_order||inventory.capturedMinor!==i.captured_minor||inventory.processedMinor!==i.baseline_refunded_minor+i.amount_minor)return pending();
  const matches=inventory.items.filter(r=>r.receipt===i.receipt);
  if(matches.length!==1||matches[0].status!=="processed"||matches[0].amountMinor!==i.amount_minor)return pending();
  const match=matches[0];
  const verified=await reconcileCommercialTestRefund({refund:match.id,providerGet:async path=>{
   const res=await providerGet(path);
   if(path==="refunds/"+match.id&&res?.body?.receipt!==i.receipt)throw Error("refund_receipt_mismatch");
   if(path==="payments/"+i.provider_payment&&res?.body?.amount_refunded!==inventory.processedMinor)throw Error("refund_inventory_changed");
   return res;
  },recordRefund:async args=>{
   if(args.p_refund!==match.id||args.p_payment!==i.provider_payment||args.p_provider_order!==i.provider_order||args.p_amount!==i.amount_minor||args.p_capture_amount!==i.captured_minor||args.p_currency!=="INR")throw Error("refund_scope_mismatch");
   // Use the same canonical evidence representation as existing Finance V2 ingestion.
   const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(args)));
   const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
   const r=await admin.rpc("finance_v2_record_refund_recovery",{p_request:i.request_id,p_refund:args.p_refund,p_payment:args.p_payment,p_provider_order:args.p_provider_order,p_amount:args.p_amount,p_capture_amount:args.p_capture_amount,p_currency:args.p_currency,p_receipt:i.receipt,p_created:args.p_created_at,p_hash:hash});
   if(r.error||r.data?.order_id!==i.order_id)throw Error("refund_ledger_unconfirmed");
   return r.data;
  }});
  if(verified.recorded!==true||verified.order_id!==i.order_id)return pending();
  return reply(200,{requestId:i.request_id,status:"reconciling",providerProcessed:true,moneyConfirmed:false});
 }catch{return pending();}
}
