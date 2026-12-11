import {runFinanceV2Provider} from "./finance-v2-provider.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const provider=/^order_[A-Za-z0-9_-]{1,120}$/;
const payment=/^pay_[A-Za-z0-9_-]{1,120}$/;
const fail=()=>({status:503,body:{error:"finance_v2_webhook_reconciliation_required"}});
// Called ONLY after the existing webhook validates its HMAC and parses order.paid.
// null means a positively classified non-V2 order. Every uncertainty stops routing.
export async function routeFinanceV2PaidEvent({event,receipt,config,admin,request}){
 try{
  if(config.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true")return fail();
  if(!provider.test(event?.orderId||"")||!payment.test(event?.paymentId||"")||event.currency!=="INR"||!Number.isSafeInteger(event.amountPaise)||event.amountPaise<=0)return fail();
  const lookup=await admin.rpc("finance_v2_service_webhook_context",{p_provider:event.orderId,p_receipt:receipt??null});
  if(lookup.error||!lookup.data||typeof lookup.data.matched!=="boolean")return fail();
  const o=lookup.data;
  if(o.matched===false)return typeof receipt==="string"&&receipt.startsWith("fv2_")?fail():null;
  if(!uuid.test(o.actor||"")||!uuid.test(o.order_id||"")||o.amount_minor!==event.amountPaise||o.currency!=="INR"||o.payment_mode!=="test"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return fail();
  if(o.provider_order_id!==null&&o.provider_order_id!==event.orderId)return fail();
  // Private adapter exposes only the already service-verified order context.
  // It never impersonates the customer or creates a user token.
  const userClient={rpc:async(name,args)=>name==="finance_v2_payment_context"&&args.p_order===o.order_id?{data:o,error:null}:{data:null,error:{message:"invalid_webhook_scope"}}};
  const result=await runFinanceV2Provider({body:{action:"check",orderRecordId:o.order_id},actor:o.actor,config,userClient,admin,request,expectedWebhook:{orderId:event.orderId,paymentId:event.paymentId}});
  if(result.body?.orderRecordId!==o.order_id||result.body.evidenceRecorded!==true||!["fulfilled","captured_publication_pending"].includes(result.body.status))return fail();
  // Captured money is durable even if the user's latest draft needs confirmation.
  return {status:200,body:{ok:true,evidenceRecorded:true,fulfilled:result.body.status==="fulfilled"}};
 }catch{return fail();}
}
