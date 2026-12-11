import {verifyLegacyFixedPayment} from "./finance-v2-legacy-verifier.mjs";
import {assessTestOrderAttempts} from "./test-reconciliation-transport.mjs";
import {razorpayPaymentEvidenceHash,verifyRazorpayCheckoutSignature,sha256Hex} from "./razorpay-webhook-core.js";
import {discoverCommercialTestRefunds} from "./commercial-test-refund-discovery.js";
import {reconcileCommercialTestRefund} from "./commercial-test-refund-reconciliation.js";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER=/^order_[A-Za-z0-9_-]{1,120}$/;
const PAYMENT=/^pay_[A-Za-z0-9_-]{1,120}$/;
const RECEIPT=/^fv2_[0-9a-f]{32}$/;
const reply=(status,body)=>({status,body});
const good=(r)=>r&&r.ok===true&&r.body&&typeof r.body==="object"&&!Array.isArray(r.body);
const validOrder=(o,id)=>o&&o.order_id===id&&o.payment_mode==="test"&&o.currency==="INR"&&Number.isSafeInteger(o.amount_minor)&&o.amount_minor>=1000&&o.amount_minor<=10000000&&RECEIPT.test(o.receipt||"")&&o.receipt==="fv2_"+id.replaceAll("-","").toLowerCase();
// A fully refunded payment can still be historical capture evidence. Normalize only for the immutable capture hash, never for fulfillment.
const fullyRefunded=p=>p?.status==="refunded"&&p.captured===true&&Number.isSafeInteger(p.amount)&&p.amount>0&&p.amount_refunded===p.amount&&p.refund_status==="full";
const pending=id=>reply(409,{error:"finance_v2_reconciliation_required",orderRecordId:id});
const unavailable=()=>reply(503,{error:"finance_v2_provider_unavailable"});
export function parseFinanceV2Request(body){
 if(!body||typeof body!=="object"||Array.isArray(body)||typeof body.orderRecordId!=="string"||!UUID.test(body.orderRecordId))throw Error("invalid_request");
 const keys=Object.keys(body).sort().join(",");
 if((["submit","check","resume"].includes(body.action))&&keys==="action,orderRecordId")return body;
 if(body.action==="verify"&&keys==="action,orderRecordId,paymentId,signature"&&typeof body.paymentId==="string"&&PAYMENT.test(body.paymentId)&&typeof body.signature==="string"&&/^[a-f0-9]{64}$/i.test(body.signature))return body;
 throw Error("invalid_request");
}
export async function runFinanceV2Provider({body,actor,config,userClient,admin,request,expectedWebhook=null}){
 if(config.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret||!UUID.test(actor||""))return unavailable();
 let input;try{input=parseFinanceV2Request(body);}catch{return reply(400,{error:"finance_v2_invalid_request"});}
 const id=input.orderRecordId;
 if(expectedWebhook!==null&&(input.action!=="check"||!ORDER.test(expectedWebhook.orderId||"")||!PAYMENT.test(expectedWebhook.paymentId||"")))return pending(id);
 // The database chooses whether this exact order carries historical validity.
 // Never accept historical identities or proof from the browser.
 const verifyHistorical=async(project)=>{
  try{
   const r=await admin.rpc("finance_v2_legacy_provider_anchor",{p_order:id,p_actor:actor});
   if(r.error||!r.data||typeof r.data.required!=="boolean")return false;
   if(r.data.required===false)return r.data.anchor===undefined;
   const anchor=r.data.anchor;
   if(anchor?.source_kind!=="fixed_purchase"||(project&&anchor.project_id!==project))return false;
   const proof=await verifyLegacyFixedPayment({anchor,actor,project:anchor.project_id,config,request});
   if(proof.status!=="capture_matched"||proof.sourceKind!=="fixed_purchase")return false;
   const observed=await admin.rpc("finance_v2_legacy_provider_observe",{p_order:id,p_actor:actor,p_source:proof.sourceOrderId,p_provider_order:proof.providerOrderId,p_provider_payment:proof.providerPaymentId,p_amount:proof.capturedMinor,p_currency:proof.currency,p_hash:proof.evidenceHash});
   return !observed.error&&UUID.test(observed.data||"");
  }catch{return false;}
 };
 try{
  if(input.action==="submit"){
   if(config.submitFlag!=="true")return reply(503,{error:"finance_v2_checkout_closed"});
   if(!await verifyHistorical())return pending(id);
   const r=await admin.rpc("finance_v2_claim_provider",{p_order:id,p_actor:actor});
   if(r.error){if(r.error.code==="42501")return reply(404,{error:"finance_v2_order_unavailable"});if(r.error.message==="finance_v2_provider_closed")return reply(503,{error:"finance_v2_checkout_closed"});return pending(id);}
   const o=r.data;
   if(!validOrder(o,id)||typeof o.claimed!=="boolean")return pending(id);
   const checkout=provider=>reply(200,{orderRecordId:id,orderId:provider,amount:o.amount_minor,currency:"INR",keyId:config.keyId,mode:"test"});
   // Existing provider references are returned only after explicit check;
   // never present an already captured order as a fresh Pay button.
   if(!o.claimed)return pending(id);
   if(o.status!=="requesting"||o.provider_order_id!==null)return pending(id);
   const uncertain=async()=>{try{await admin.rpc("finance_v2_provider_unknown",{p_order:id});}catch{}return pending(id);};
   try{
    const response=await request("orders","POST",{amount:o.amount_minor,currency:"INR",receipt:o.receipt,partial_payment:false});
    const p=response.body;
    if(!good(response)||!ORDER.test(p.id||"")||p.status!=="created"||p.receipt!==o.receipt||p.amount!==o.amount_minor||p.currency!=="INR")return await uncertain();
    const attached=await admin.rpc("finance_v2_attach_provider",{p_order:id,p_provider:p.id,p_receipt:p.receipt,p_amount:p.amount,p_currency:p.currency});
    if(attached.error||attached.data!==true)return await uncertain();
    return checkout(p.id);
   }catch{return await uncertain();}
  }
  const r=await userClient.rpc("finance_v2_payment_context",{p_order:id});
  if(r.error||!r.data)return reply(404,{error:"finance_v2_order_unavailable"});
  let o=r.data;
  if(!validOrder(o,id))return pending(id);
  if(input.action==="resume"&&(config.submitFlag!=="true"||o.resume_allowed!==true))return reply(503,{error:"finance_v2_checkout_closed"});
  // Unknown POST: search by deterministic receipt, accept exactly one match.
  // Absence, duplicates or mismatched amount never permit a second POST.
  if(["requesting","provider_unknown"].includes(o.status)&&o.provider_order_id===null&&input.action==="check"){
   const found=await request("orders?count=100&receipt="+o.receipt,"GET");
   if(!good(found)||!Array.isArray(found.body.items)||found.body.count!==1||found.body.items.length!==1)return pending(id);
   const match=found.body.items[0];
   if(!match||!ORDER.test(match.id||"")||match.receipt!==o.receipt||match.amount!==o.amount_minor||match.currency!=="INR"||!["created","attempted","paid"].includes(match.status))return pending(id);
   const confirmed=await request("orders/"+match.id,"GET");
   if(!good(confirmed)||confirmed.body.id!==match.id||confirmed.body.receipt!==o.receipt||confirmed.body.amount!==o.amount_minor||confirmed.body.currency!=="INR")return pending(id);
   if(expectedWebhook&&match.id!==expectedWebhook.orderId)return pending(id);
   const attached=await admin.rpc("finance_v2_attach_provider",{p_order:id,p_provider:match.id,p_receipt:o.receipt,p_amount:o.amount_minor,p_currency:"INR"});
   if(attached.error||attached.data!==true)return pending(id);
   o={...o,status:"created",provider_order_id:match.id};
  }
  if(!ORDER.test(o.provider_order_id||"")||!["created","captured"].includes(o.status))return pending(id);
  if(input.action==="verify"&&!await verifyRazorpayCheckoutSignature(o.provider_order_id,input.paymentId,input.signature,config.keySecret))return reply(401,{error:"finance_v2_invalid_signature"});
  if(expectedWebhook&&o.provider_order_id!==expectedWebhook.orderId)return pending(id);
  const orderResult=await request("orders/"+o.provider_order_id,"GET");
  const order=orderResult.body;
  if(!good(orderResult)||order.id!==o.provider_order_id||order.receipt!==o.receipt||order.amount!==o.amount_minor||order.currency!=="INR")return pending(id);
  const attempts=await request("orders/"+o.provider_order_id+"/payments","GET");
  if(!good(attempts))return pending(id);
  const collection=Array.isArray(attempts.body.items)?{...attempts.body,items:attempts.body.items.map(p=>fullyRefunded(p)?{...p,status:"captured"}:p)}:attempts.body;
  const assessment=assessTestOrderAttempts({orderId:o.provider_order_id,amountPaise:o.amount_minor,currency:"INR",status:order.status,amountPaid:order.amount_paid,amountDue:order.amount_due,attempts:order.attempts},collection);
  if(order.status!=="paid"){
   if(["check","resume"].includes(input.action)&&o.status==="created"&&["created","attempted"].includes(order.status)&&order.amount_paid===0&&order.amount_due===o.amount_minor&&["not_paid","pending"].includes(assessment.kind)&&attempts.body.items.every(p=>p.status==="failed"&&p.captured===false)){
    const canResume=o.resume_allowed===true&&config.submitFlag==="true"&&await verifyHistorical(o.project_id);
    if(input.action==="resume")return canResume?reply(200,{orderRecordId:id,orderId:o.provider_order_id,amount:o.amount_minor,currency:"INR",keyId:config.keyId,mode:"test"}):pending(id);
    return reply(200,{orderRecordId:id,status:"not_paid",sameOrder:true,resumeAllowed:canResume});
   }
   return pending(id);
  }
  if(assessment.kind!=="capture"||!assessment.capture)return pending(id);
  const selected=attempts.body.items.find(p=>p.id===assessment.capture.paymentId);
  if(!selected)return pending(id);
  if((input.action==="verify"&&selected.id!==input.paymentId)||(expectedWebhook&&selected.id!==expectedWebhook.paymentId))return pending(id);
  const result=await request("payments/"+selected.id,"GET");
  if(!good(result))return pending(id);
  const payment=result.body;
  if(!payment||payment.id!==selected.id||payment.order_id!==o.provider_order_id||payment.amount!==o.amount_minor||payment.currency!=="INR"||(payment.status!=="captured"&&!fullyRefunded(payment))||payment.captured!==true||payment.created_at!==selected.created_at||(selected.status==="refunded"&&!fullyRefunded(payment)))return pending(id);
  const hash=await razorpayPaymentEvidenceHash(fullyRefunded(payment)?{...payment,status:"captured"}:payment);
  const captured=await admin.rpc("finance_v2_record_capture",{p_order:id,p_provider:o.provider_order_id,p_payment:payment.id,p_amount:payment.amount,p_currency:payment.currency,p_created:new Date(payment.created_at*1000).toISOString(),p_hash:hash});
  if(captured.error||captured.data?.recorded!==true||captured.data?.publication_pending!==true)return pending(id);
  // The evidence RPC has already committed. Failure to fulfill must never
  // erase a capture or invite the customer to pay again.
  const capturedPending=()=>reply(202,{orderRecordId:id,status:"captured_publication_pending",evidenceRecorded:true});
  // Refunded or unconfirmed refund status requires reconciliation, not new access.
  if(!assessment.fulfillmentAllowed||payment.amount_refunded!==0||payment.refund_status!==null){
   // Keep the captured order on durable review even if a later read looks clean.
   // Hash only a small canonical observation, never raw provider/customer data.
   const amountRefunded=Number.isSafeInteger(payment.amount_refunded)?payment.amount_refunded:null;
   const reason=(amountRefunded>0||["partial","full"].includes(payment.refund_status))?"refund_reported":(amountRefunded!==0||payment.refund_status!==null)?"refund_status_unconfirmed":"competing_attempt";
   const evidence=await sha256Hex(new TextEncoder().encode(JSON.stringify({payment:payment.id,order:o.provider_order_id,reason,amountRefunded,refundStatus:typeof payment.refund_status==="string"?payment.refund_status.slice(0,40):null,attempts:order.attempts})));
   try{
    // A refund does not erase a competing authorized or otherwise unresolved attempt.
    if(reason==="refund_reported"&&attempts.body.items.some(p=>p.id!==payment.id&&(p.status!=="failed"||p.captured!==false))){
     const competingHash=await sha256Hex(new TextEncoder().encode(JSON.stringify({payment:payment.id,order:o.provider_order_id,reason:"competing_attempt",attempts:order.attempts})));
     const competing=await admin.rpc("finance_v2_record_provider_review",{p_order:id,p_payment:payment.id,p_reason:"competing_attempt",p_hash:competingHash});
     if(competing.error||competing.data!==true)return capturedPending();
    }
    const held=await admin.rpc("finance_v2_record_provider_review",{p_order:id,p_payment:payment.id,p_reason:reason,p_hash:evidence});
    if(held.error||held.data!==true)return capturedPending();
    if(reason==="refund_reported"){
     const providerGet=path=>request(path,"GET");
     const inventory=await discoverCommercialTestRefunds({payment:payment.id,providerGet,maxPages:3});
     if(inventory.providerOrder!==o.provider_order_id||inventory.capturedMinor!==o.amount_minor)return capturedPending();
     for(const refund of inventory.processedIds){
      await reconcileCommercialTestRefund({refund,providerGet,recordRefund:async args=>{
       if(args.p_payment!==payment.id||args.p_provider_order!==o.provider_order_id||args.p_capture_amount!==o.amount_minor)throw Error("refund scope");
       const p_hash=await sha256Hex(new TextEncoder().encode(JSON.stringify(args)));
       const recorded=await admin.rpc("finance_v2_ingest_processed_refund",{p_order:id,p_refund:args.p_refund,p_payment:args.p_payment,p_provider_order:args.p_provider_order,p_amount:args.p_amount,p_capture_amount:args.p_capture_amount,p_currency:args.p_currency,p_created:args.p_created_at,p_hash});
       if(recorded.error)throw Error("refund ledger");
       return recorded.data;
      }});
     }
    }
   }catch{/* Capture and any previously recorded hold/evidence survive. */}
   return capturedPending();
  }
  if(captured.data.affiliate_review_required===true)return capturedPending();
  try{
   if(!await verifyHistorical(o.project_id))return capturedPending();
   const fulfillment=await admin.rpc("finance_v2_fulfill",{p_order:id});
   const settled=fulfillment.data;
   if(fulfillment.error||!settled||settled.order_id!==id||settled.project_id!==o.project_id||typeof settled.applied!=="boolean"||typeof settled.expires_at!=="string"||!Number.isFinite(Date.parse(settled.expires_at)))return capturedPending();
   return reply(200,{orderRecordId:id,status:"fulfilled",evidenceRecorded:true,alreadyFinalized:!settled.applied,projectId:settled.project_id,expiresAt:settled.expires_at});
  }catch{return capturedPending();}
 }catch{return pending(id);}
}

/** Owner-only read-only check with the same installed Test Mode credentials as checkout. */
export async function checkFinanceV2LegacyReadiness({email,config,userClient,admin,request}){
 const base={target:"Testing001",readOnly:true};
 const fail=(status,reason)=>reply(status,{...base,status:reason});
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return fail(503,"provider_unavailable");
 if(typeof email!=="string"||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail(400,"invalid_email");
 try{
  const owner=await userClient.rpc("finance_v2_owner_offer_recipient",{p_email:email.trim().toLowerCase()});
  if(owner.error)return fail(403,"owner_verification_required");
  if(!owner.data||!UUID.test(owner.data.account_id||""))return fail(200,"account_unavailable");
  const local=await admin.rpc("finance_v2_legacy_readiness_anchor",{p_account:owner.data.account_id});
  if(local.error||!local.data)return fail(503,"diagnostic_unavailable");
  const status=local.data.status;
  if(status!=="local_match")return fail(200,["account_unavailable","financial_review","existing_order_review","ambiguous_site","historical_review"].includes(status)?status:"diagnostic_unavailable");
  const a=local.data.anchor;
  const plans=local.data.enabled_plans;
  if(a?.source_kind!=="fixed_purchase"||a.account_id!==owner.data.account_id||!UUID.test(a.project_id||"")||!["tpl_biostudio_v1","tpl_skillbridge_education_v1"].includes(a.package_id)||!Number.isSafeInteger(plans)||plans<0||!Number.isFinite(Date.parse(a.expires_at)))return fail(503,"diagnostic_unavailable");
  const proof=await verifyLegacyFixedPayment({anchor:a,actor:owner.data.account_id,project:a.project_id,config,request});
  return reply(200,{...base,status:proof.status==="capture_matched"?"verified":"provider_review_required",template:a.package_id,enabledPlans:plans,expiresAt:a.expires_at,checkoutSwitch:config.submitFlag==="true"});
 }catch{return fail(503,"diagnostic_unavailable");}
}

/** Start only a previously staged global Test Mode release, with fresh provider proof. */
export async function enableFinanceV2GlobalCheckout({actor,revision,reason,config,userClient,admin,request}){
 const deny=(status,error)=>reply(status,{error});
 if(!Number.isSafeInteger(revision)||revision<0||typeof reason!=="string"||reason.trim().length<8||reason.trim().length>500||!UUID.test(actor||""))return deny(400,"finance_v2_switch_invalid");
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||config.submitFlag!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return deny(503,"finance_v2_provider_closed");
 try{
  const r=await userClient.rpc("finance_v2_owner_release_status");
  if(r.error)return deny(403,"finance_v2_owner_mfa_required");
  const s=r.data;
  if(!s||s.target!=="Testing001"||s.release_revision!==revision||s.global_customer_checkout!==true||s.provider_ready!==true||s.fulfillment_ready!==true||s.cutover_ready!==true||s.legacy_new_orders_retired!==true||s.pilot_selected!==false)return deny(409,"finance_v2_global_release_not_ready");
  const probe=await request("orders?count=1","GET");
  if(!good(probe)||!Array.isArray(probe.body.items)||probe.body.items.length>1||probe.body.count!==probe.body.items.length)return deny(503,"finance_v2_provider_unavailable");
  const saved=await admin.rpc("finance_v2_service_enable_global_checkout",{p_actor:actor,p_expected_revision:revision,p_reason:reason.trim()});
  if(saved.error||saved.data?.target!=="Testing001"||saved.data.enabled!==true||saved.data.global_customer_checkout!==true||![revision,revision+1].includes(saved.data.revision))return deny(409,"finance_v2_switch_not_confirmed");
  return reply(200,saved.data);
 }catch{return deny(503,"finance_v2_switch_not_confirmed");}
}
